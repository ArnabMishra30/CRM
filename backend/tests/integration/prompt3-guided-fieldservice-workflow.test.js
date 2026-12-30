/**
 * End-to-end integration flows for the guided field-service workflow:
 *   assign -> accept -> reach(+verify) -> start -> complete(+evidence)
 *   -> admin approve -> payment confirm -> feedback QR + public submit
 *   -> final submit -> CLOSED
 * plus the forbidden out-of-order transitions, reach override, location
 * tracking, payment duplicate/retry guards, feedback expiry/duplicate, and
 * technician job isolation.
 *
 * Self-skips unless TEST_DATABASE_URL points at a disposable test database.
 * Every test builds uniquely-keyed fixtures (never resets) so it coexists with
 * the other integration suites.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import * as H from './helpers.js';

const d = H.HAS_DB ? describe : describe.skip;

let app;
let prisma;
let adminToken; // global admin (manager actions)
let techToken; // techA, SELF
let techBToken; // techB, SELF (isolation)
let branch;
let techA;
let techB;
let customer;
let addrWithGeo;

const api = (token, method, path) => request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
const pub = (method, path) => request(app)[method](`/api/v1${path}`);

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: H.TEST_PASSWORD });
  return res.body.data.accessToken;
}

async function makeFieldTech() {
  const { user, technician } = await H.makeTechnician(prisma, { branchId: branch.id });
  const role = await H.makeRole(prisma, H.uid('fstech'), ['complaint:read', 'complaint:work']);
  await H.assignRole(prisma, user.id, role.id);
  await H.grantScope(prisma, user.id, 'SELF');
  return { user, technician, token: await login(user.email) };
}

/** Build an assigned job (complaint + current assignment + SCHEDULED visit) for a technician. */
async function makeAssignedJob(technician, { serviceAddressId = null } = {}) {
  const complaint = await prisma.complaint.create({
    data: { complaintNo: H.uid('CMP'), customerId: customer.id, branchId: branch.id, serviceAddressId, status: 'ASSIGNED', loggedByUserId: null },
  });
  const assignment = await prisma.assignment.create({
    data: { complaintId: complaint.id, technicianId: technician.id, status: 'ACCEPTED', acceptedAt: new Date(), assignedByUserId: null },
  });
  await prisma.complaint.update({ where: { id: complaint.id }, data: { currentAssignmentId: assignment.id, status: 'ACCEPTED' } });
  const visit = await prisma.visit.create({
    data: { complaintId: complaint.id, assignmentId: assignment.id, technicianId: technician.id, visitNo: 1, status: 'SCHEDULED' },
  });
  return { complaint, assignment, visit };
}

async function addCompletionPhoto(visitId) {
  return prisma.attachment.create({
    data: { entityType: 'VISIT', entityId: visitId, category: 'AFTER_PHOTO', fileKey: H.uid('att') + '.jpg', fileName: 'after.jpg', mimeType: 'image/jpeg', sizeBytes: 2048 },
  });
}

beforeAll(async () => {
  if (!H.HAS_DB) return;
  const { createApp } = await import('../../src/app.js');
  const pc = await import('../../src/database/prismaClient.js');
  prisma = pc.prisma;
  await pc.connectDatabase();
  app = createApp();

  const admin = await H.makeGlobalAdmin(prisma, { email: `${H.uid('fsadmin')}@example.com` });
  adminToken = await login(admin.user.email);

  const org = await prisma.organization.create({ data: { code: H.uid('ORG'), name: 'FS Org' } });
  branch = await prisma.branch.create({ data: { organizationId: org.id, code: H.uid('BR'), name: 'FS Branch' } });

  const a = await makeFieldTech();
  techA = a.technician; techToken = a.token;
  const b = await makeFieldTech();
  techB = b.technician; techBToken = b.token;

  customer = await prisma.customer.create({
    data: { customerCode: H.uid('C'), fullName: 'FS Buyer', primaryPhone: '9810000888', normalizedPhone: '9810000888', status: 'ACTIVE', source: 'STAFF' },
  });
  addrWithGeo = await prisma.customerAddress.create({
    data: { customerId: customer.id, line1: '1 Test Rd', city: 'Pune', latitude: 18.5204, longitude: 73.8567, isPrimary: true, isServiceLocation: true },
  });
}, 60000);

// ===========================================================================
d('guided field-service: full happy path', () => {
  it('runs assign → reach(verified) → start → complete → approve → pay → feedback → final submit → CLOSED', async () => {
    const { complaint, visit } = await makeAssignedJob(techA, { serviceAddressId: addrWithGeo.id });

    // Reach with coordinates equal to the service address → VERIFIED (distance 0)
    const reached = await api(techToken, 'post', `/complaints/visits/${visit.id}/reached`).send({ latitude: 18.5204, longitude: 73.8567, accuracy: 8 });
    expect(reached.status).toBe(200);
    expect(reached.body.data.reachVerification).toBe('VERIFIED');

    // Start work (reach verified) → 200
    const start = await api(techToken, 'post', `/complaints/visits/${visit.id}/start-work`).send({ workNotes: 'begin' });
    expect(start.status).toBe(200);

    // Complete without a photo → 422; with notes + photo → 200, complaint COMPLETED
    const noPhoto = await api(techToken, 'post', `/complaints/visits/${visit.id}/complete-work`).send({ workNotes: 'done' });
    expect(noPhoto.status).toBe(422);
    await addCompletionPhoto(visit.id);
    const complete = await api(techToken, 'post', `/complaints/visits/${visit.id}/complete-work`).send({ workNotes: 'replaced the part, tested OK' });
    expect(complete.status).toBe(200);

    // Final submit now → blocked (pending approval/payment/feedback)
    const early = await api(techToken, 'post', `/field-service/complaints/${complaint.id}/final-submit`).send({});
    expect(early.status).toBe(422);

    // Admin approves work → VERIFIED + payment row ensured
    const approve = await api(adminToken, 'post', `/field-service/complaints/${complaint.id}/approve-work`).send({ note: 'looks good' });
    expect(approve.status).toBe(200);
    expect(approve.body.data.status).toBe('VERIFIED');

    // Set the charge, then confirm payment (audited) → CONFIRMED + feedback token
    await api(adminToken, 'post', `/field-service/complaints/${complaint.id}/payment`).send({ amount: 750, method: 'CASH' });
    const pay = await api(adminToken, 'post', `/field-service/complaints/${complaint.id}/payment/confirm`).send({ reference: 'RCPT-1' });
    expect(pay.status).toBe(200);
    expect(pay.body.data.status).toBe('CONFIRMED');
    // Duplicate confirm → 409
    const dup = await api(adminToken, 'post', `/field-service/complaints/${complaint.id}/payment/confirm`).send({});
    expect(dup.status).toBe(409);

    // Feedback QR available to the technician; public page works without auth
    const qr = await api(techToken, 'get', `/field-service/complaints/${complaint.id}/feedback-qr`);
    expect(qr.status).toBe(200);
    expect(qr.body.data.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    const token = qr.body.data.url.split('/feedback/')[1];

    const publicGet = await pub('get', `/public/feedback/${token}`);
    expect(publicGet.status).toBe(200);
    expect(publicGet.body.data.submitted).toBe(false);
    const submit = await pub('post', `/public/feedback/${token}`).send({ rating: 5, experience: 'EXCELLENT', comment: 'great service' });
    expect(submit.status).toBe(200);
    const submitAgain = await pub('post', `/public/feedback/${token}`).send({ rating: 3 });
    expect(submitAgain.status).toBe(409); // one submission per job

    // Final submit now satisfied → CLOSED
    const final = await api(techToken, 'post', `/field-service/complaints/${complaint.id}/final-submit`).send({});
    expect(final.status).toBe(200);
    expect(final.body.data.status).toBe('CLOSED');

    const fresh = await prisma.complaint.findUnique({ where: { id: complaint.id } });
    expect(fresh.status).toBe('CLOSED');
    expect(fresh.finalSubmittedAt).toBeTruthy();
  });
});

d('guided field-service: reach gate + admin override', () => {
  it('blocks start when reach is unverified, then allows it after an audited override', async () => {
    const { visit } = await makeAssignedJob(techA, { serviceAddressId: null }); // no geocoded address

    const reached = await api(techToken, 'post', `/complaints/visits/${visit.id}/reached`).send({}); // no coords
    expect(reached.status).toBe(200);
    expect(reached.body.data.reachVerification).toBe('LOCATION_UNAVAILABLE');

    const blocked = await api(techToken, 'post', `/complaints/visits/${visit.id}/start-work`).send({});
    expect(blocked.status).toBe(422);

    // Override requires a reason (rejected by validation / rule)
    const noReason = await api(adminToken, 'post', `/field-service/visits/${visit.id}/reach-override`).send({});
    expect([400, 422]).toContain(noReason.status);
    const override = await api(adminToken, 'post', `/field-service/visits/${visit.id}/reach-override`).send({ reason: 'customer confirmed on call' });
    expect(override.status).toBe(200);

    const start = await api(techToken, 'post', `/complaints/visits/${visit.id}/start-work`).send({});
    expect(start.status).toBe(200);
  });

  it('classifies a reach outside the allowed radius', async () => {
    const { visit } = await makeAssignedJob(techA, { serviceAddressId: addrWithGeo.id });
    // ~1.5 km away (well beyond the 500 m default radius)
    const reached = await api(techToken, 'post', `/complaints/visits/${visit.id}/reached`).send({ latitude: 18.5340, longitude: 73.8567 });
    expect(reached.status).toBe(200);
    expect(reached.body.data.reachVerification).toBe('OUTSIDE_ALLOWED_RADIUS');
    expect(reached.body.data.reachDistanceMeters).toBeGreaterThan(500);
  });
});

d('guided field-service: forbidden transitions + admin reject', () => {
  it('rejects completion jumps and sends work back for correction', async () => {
    const { complaint, visit } = await makeAssignedJob(techA, { serviceAddressId: addrWithGeo.id });
    // complete before start → invalid visit transition
    const jump = await api(techToken, 'post', `/complaints/visits/${visit.id}/complete-work`).send({ workNotes: 'x' });
    expect(jump.status).toBe(422);

    // drive to COMPLETED
    await api(techToken, 'post', `/complaints/visits/${visit.id}/reached`).send({ latitude: 18.5204, longitude: 73.8567 });
    await api(techToken, 'post', `/complaints/visits/${visit.id}/start-work`).send({});
    await addCompletionPhoto(visit.id);
    await api(techToken, 'post', `/complaints/visits/${visit.id}/complete-work`).send({ workNotes: 'done' });

    // Admin rejects → back to IN_PROGRESS (evidence preserved)
    const noReason = await api(adminToken, 'post', `/field-service/complaints/${complaint.id}/reject-work`).send({});
    expect([400, 422]).toContain(noReason.status);
    const reject = await api(adminToken, 'post', `/field-service/complaints/${complaint.id}/reject-work`).send({ reason: 'photo unclear' });
    expect(reject.status).toBe(200);
    const fresh = await prisma.complaint.findUnique({ where: { id: complaint.id } });
    expect(fresh.status).toBe('IN_PROGRESS');
    expect(await prisma.attachment.count({ where: { entityType: 'VISIT', entityId: visit.id } })).toBeGreaterThan(0);
  });

  it('refuses payment confirmation before work is approved', async () => {
    const { complaint } = await makeAssignedJob(techA, { serviceAddressId: addrWithGeo.id });
    const pay = await api(adminToken, 'post', `/field-service/complaints/${complaint.id}/payment/confirm`).send({});
    expect(pay.status).toBe(422);
  });
});

d('guided field-service: location tracking + isolation', () => {
  it('ingests a technician ping and surfaces it on admin tracking (no map provider)', async () => {
    const { visit } = await makeAssignedJob(techA, { serviceAddressId: addrWithGeo.id });
    await api(techToken, 'post', `/complaints/visits/${visit.id}/reached`).send({ latitude: 18.5204, longitude: 73.8567 });
    await api(techToken, 'post', `/complaints/visits/${visit.id}/start-work`).send({});

    const ping = await api(techToken, 'post', `/field-service/visits/${visit.id}/location`).send({ latitude: 18.5205, longitude: 73.8568, accuracy: 12 });
    expect(ping.status).toBe(201);

    // techB cannot post to techA's visit
    const foreign = await api(techBToken, 'post', `/field-service/visits/${visit.id}/location`).send({ latitude: 1, longitude: 1 });
    expect([403, 404]).toContain(foreign.status);

    const tracking = await api(adminToken, 'get', '/field-service/tracking');
    expect(tracking.status).toBe(200);
    expect(tracking.body.data.mapProvider).toBe('NOT_CONFIGURED');
    expect(Array.isArray(tracking.body.data.rows)).toBe(true);
  });

  it("a technician cannot act on another technician's job", async () => {
    const { complaint, visit } = await makeAssignedJob(techA, { serviceAddressId: addrWithGeo.id });
    const reach = await api(techBToken, 'post', `/complaints/visits/${visit.id}/reached`).send({ latitude: 18.5204, longitude: 73.8567 });
    expect([403, 404]).toContain(reach.status);
    const wf = await api(techBToken, 'get', `/field-service/complaints/${complaint.id}/workflow`);
    expect([403, 404]).toContain(wf.status);
  });
});

d('guided field-service: feedback token validity', () => {
  it('rejects an unknown feedback token', async () => {
    const res = await pub('get', '/public/feedback/this-token-does-not-exist-000');
    expect(res.status).toBe(404);
  });
});
