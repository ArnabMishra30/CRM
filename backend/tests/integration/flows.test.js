/**
 * Database-backed integration flows (Prompt 5).
 *
 * These self-skip unless TEST_DATABASE_URL points at a DISPOSABLE test database.
 * The suite TRUNCATEs all tables once at start (owner role) and then asserts the
 * headline invariants end to end against the real PostgreSQL instance, exercising
 * the actual services, middleware and DB constraints.
 *
 *   TEST_DATABASE_URL=postgresql://soms_app:***@localhost:5432/soms_test \
 *   TEST_OWNER_DATABASE_URL=postgresql://postgres:***@localhost:5432/soms_test \
 *     npx vitest run tests/integration/flows.test.js
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import * as H from './helpers.js';

const d = H.HAS_DB ? describe : describe.skip;

let app;
let prisma;
let createApp;

beforeAll(async () => {
  if (!H.HAS_DB) return;
  ({ createApp } = await import('../../src/app.js'));
  const pc = await import('../../src/database/prismaClient.js');
  prisma = pc.prisma;
  await pc.connectDatabase();
  app = createApp();
  await H.resetDatabase();
}, 30000);

afterAll(async () => {
  await H.disposeOwner();
});

async function login(email, password = H.TEST_PASSWORD) {
  return request(app).post('/api/v1/auth/login').send({ email, password });
}

// ===========================================================================
d('auth', () => {
  it('logs in with valid credentials and returns tokens + standard envelope', async () => {
    const user = await H.makeUser(prisma, { email: `${H.uid('auth')}@example.com` });
    const res = await login(user.email);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.requestId).toBeTruthy();
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(res.body.data.user.email).toBe(user.email);
    // never leaks the hash
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
  });

  it('rejects wrong password and an unknown email identically (no enumeration)', async () => {
    const user = await H.makeUser(prisma);
    const wrong = await login(user.email, 'totally-wrong-password');
    const unknown = await login(`${H.uid('nobody')}@example.com`, 'whatever12345');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it('rotates refresh tokens and detects reuse of a revoked token (theft)', async () => {
    const user = await H.makeUser(prisma);
    const first = await login(user.email);
    const rt1 = first.body.data.refreshToken;

    const rotated = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rt1 });
    expect(rotated.status).toBe(200);
    const rt2 = rotated.body.data.refreshToken;
    expect(rt2).toBeTruthy();
    expect(rt2).not.toBe(rt1);

    // Reusing the old (now revoked) token is rejected...
    const reuse = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rt1 });
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('TOKEN_INVALID');

    // ...and the theft response revokes the whole family, so rt2 is dead too.
    const after = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rt2 });
    expect(after.status).toBe(401);
  });

  it('logout revokes the session server-side', async () => {
    const user = await H.makeUser(prisma);
    const res = await login(user.email);
    const rt = res.body.data.refreshToken;
    const out = await request(app).post('/api/v1/auth/logout').send({ refreshToken: rt });
    expect(out.status).toBe(204);
    const refresh = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rt });
    expect(refresh.status).toBe(401);
  });

  it('password reset activates a PENDING user and lets them log in', async () => {
    const user = await H.makeUser(prisma, { status: 'PENDING' });
    // PENDING cannot log in yet
    const blocked = await login(user.email);
    expect(blocked.status).toBe(401);

    const forgot = await request(app).post('/api/v1/auth/forgot-password').send({ email: user.email });
    expect(forgot.status).toBe(200);
    const token = forgot.body.data.token; // returned only outside production
    expect(token).toBeTruthy();

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token, newPassword: 'Brand#New#Pass9' });
    expect(reset.status).toBe(200);

    const ok = await login(user.email, 'Brand#New#Pass9');
    expect(ok.status).toBe(200);
  });

  it('forgot-password does not reveal whether an email exists', async () => {
    const res = await request(app).post('/api/v1/auth/forgot-password').send({ email: `${H.uid('ghost')}@example.com` });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeUndefined();
  });

  it('locks the account after too many failed logins', async () => {
    const user = await H.makeUser(prisma);
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      const r = await login(user.email, 'wrong-password-here');
      expect(r.status).toBe(401);
    }
    // Next attempt is blocked by lockout even with the CORRECT password.
    const locked = await login(user.email);
    expect(locked.status).toBe(401);
    expect(locked.body.error.code).toBe('ACCOUNT_LOCKED');
  });
});

// ===========================================================================
d('rbac + scopes', () => {
  it('unions permissions and scopes across multiple roles/grants', async () => {
    const { branch } = await H.makeOrgBranch(prisma);
    const user = await H.makeUser(prisma);
    const r1 = await H.makeRole(prisma, `roleA_${H.uid()}`, ['customer:read']);
    const r2 = await H.makeRole(prisma, `roleB_${H.uid()}`, ['complaint:read']);
    await H.assignRole(prisma, user.id, r1.id);
    await H.assignRole(prisma, user.id, r2.id);
    await H.grantScope(prisma, user.id, 'BRANCH', { branchId: branch.id });
    await H.grantScope(prisma, user.id, 'SELF');

    const ctx = await H.authContext(user.id);
    expect(ctx.permissions.has('customer:read')).toBe(true);
    expect(ctx.permissions.has('complaint:read')).toBe(true);
    expect(ctx.scopes.branchIds.has(branch.id)).toBe(true);
    expect(ctx.scopes.self).toBe(true);
    expect(ctx.scopes.global).toBe(false);
  });

  it('enforces BRANCH scope on record access (out-of-branch complaint is OUT_OF_SCOPE)', async () => {
    const { complaintService } = await import('../../src/modules/complaint/complaint.service.js');
    const { customerService } = await import('../../src/modules/customer/customer.service.js');
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch: branchA } = await H.makeOrgBranch(prisma);
    const { branch: branchB } = await H.makeOrgBranch(prisma);

    const { customer } = await customerService.create(H.actorFor(admin.user), { fullName: 'C', primaryPhone: '9990001111' }, admin.ctx);
    const complaint = await complaintService.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: branchA.id });

    // A user scoped only to branch B cannot read a branch-A complaint.
    const bUser = await H.makeUser(prisma);
    const role = await H.makeRole(prisma, `br_${H.uid()}`, ['complaint:read']);
    await H.assignRole(prisma, bUser.id, role.id);
    await H.grantScope(prisma, bUser.id, 'BRANCH', { branchId: branchB.id });
    const bCtx = await H.authContext(bUser.id);

    await expect(complaintService.getById(bCtx, complaint.id)).rejects.toMatchObject({ code: 'OUT_OF_SCOPE' });

    // The same user scoped to branch A can read it.
    await H.grantScope(prisma, bUser.id, 'BRANCH', { branchId: branchA.id });
    const bCtx2 = await H.authContext(bUser.id);
    const seen = await complaintService.getById(bCtx2, complaint.id);
    expect(seen.id).toBe(complaint.id);
  });

  it('enforces DEALER scope on customers', async () => {
    const { customerService } = await import('../../src/modules/customer/customer.service.js');
    const admin = await H.makeGlobalAdmin(prisma);
    const dealerA = await H.makeDealer(prisma);
    const dealerB = await H.makeDealer(prisma);
    const { customer } = await customerService.create(
      H.actorFor(admin.user),
      { fullName: 'D', primaryPhone: '8880002222', dealerId: dealerA.id },
      admin.ctx,
    );

    const user = await H.makeUser(prisma);
    const role = await H.makeRole(prisma, `dl_${H.uid()}`, ['customer:read']);
    await H.assignRole(prisma, user.id, role.id);
    await H.grantScope(prisma, user.id, 'DEALER', { dealerId: dealerB.id });
    const ctx = await H.authContext(user.id);
    await expect(customerService.getById(ctx, customer.id)).rejects.toMatchObject({ code: 'OUT_OF_SCOPE' });
  });

  it('permission change takes effect on the next request with the same token', async () => {
    const user = await H.makeUser(prisma);
    const res = await login(user.email);
    const token = res.body.data.accessToken;

    // No customer:read yet -> 403 FORBIDDEN.
    const denied = await request(app).get('/api/v1/customers').set('Authorization', `Bearer ${token}`);
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');

    // Grant the permission + a scope; authority is loaded fresh per request.
    const role = await H.makeRole(prisma, `grant_${H.uid()}`, ['customer:read']);
    await H.assignRole(prisma, user.id, role.id);
    await H.grantScope(prisma, user.id, 'GLOBAL');

    const allowed = await request(app).get('/api/v1/customers').set('Authorization', `Bearer ${token}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.success).toBe(true);
  });

  it('rejects an unauthenticated request to a protected route', async () => {
    const res = await request(app).get('/api/v1/customers');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});

// ===========================================================================
d('customers', () => {
  it('detects duplicates by normalized phone on create', async () => {
    const { customerService } = await import('../../src/modules/customer/customer.service.js');
    const admin = await H.makeGlobalAdmin(prisma);
    // Same digits, different formatting -> same normalized phone -> a duplicate.
    await customerService.create(H.actorFor(admin.user), { fullName: 'First', primaryPhone: '9000012345' }, admin.ctx);
    const second = await customerService.create(H.actorFor(admin.user), { fullName: 'Second', primaryPhone: '90000-12345' }, admin.ctx);
    expect(second.possibleDuplicates.length).toBeGreaterThanOrEqual(1);
  });

  it('performs an authoritative merge and refuses to merge twice', async () => {
    const { customerService } = await import('../../src/modules/customer/customer.service.js');
    const admin = await H.makeGlobalAdmin(prisma);
    const a = await customerService.create(H.actorFor(admin.user), { fullName: 'Survivor', primaryPhone: '7770001111' }, admin.ctx);
    const b = await customerService.create(H.actorFor(admin.user), { fullName: 'Duplicate', primaryPhone: '7770002222' }, admin.ctx);

    const merge = await customerService.merge(H.actorFor(admin.user), admin.ctx, {
      survivingCustomerId: a.customer.id,
      mergedCustomerId: b.customer.id,
    });
    expect(merge.survivingCustomerId).toBe(a.customer.id);

    const mergedRow = await prisma.customer.findUnique({ where: { id: b.customer.id } });
    expect(mergedRow.status).toBe('MERGED');

    // resolveSurvivor follows the merge to the survivor.
    const survivorId = await customerService.resolveSurvivor(b.customer.id);
    expect(survivorId).toBe(a.customer.id);

    // Merging the same record again is a conflict.
    await expect(
      customerService.merge(H.actorFor(admin.user), admin.ctx, { survivingCustomerId: a.customer.id, mergedCustomerId: b.customer.id }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('refuses a merge the actor is not scoped for', async () => {
    const { customerService } = await import('../../src/modules/customer/customer.service.js');
    const admin = await H.makeGlobalAdmin(prisma);
    const dealerA = await H.makeDealer(prisma);
    const dealerB = await H.makeDealer(prisma);
    const a = await customerService.create(H.actorFor(admin.user), { fullName: 'A', primaryPhone: '6660001111', dealerId: dealerA.id }, admin.ctx);
    const b = await customerService.create(H.actorFor(admin.user), { fullName: 'B', primaryPhone: '6660002222', dealerId: dealerA.id }, admin.ctx);

    const weak = await H.makeUser(prisma);
    const role = await H.makeRole(prisma, `mrg_${H.uid()}`, ['customer:merge']);
    await H.assignRole(prisma, weak.id, role.id);
    await H.grantScope(prisma, weak.id, 'DEALER', { dealerId: dealerB.id });
    const ctx = await H.authContext(weak.id);
    await expect(
      customerService.merge(H.actorFor(weak), ctx, { survivingCustomerId: a.customer.id, mergedCustomerId: b.customer.id }),
    ).rejects.toMatchObject({ code: 'OUT_OF_SCOPE' });
  });
});

// ===========================================================================
const digits10 = () => String(Math.floor(1e9 + Math.random() * 8.9e9));

async function svc() {
  return {
    customer: (await import('../../src/modules/customer/customer.service.js')).customerService,
    complaint: (await import('../../src/modules/complaint/complaint.service.js')).complaintService,
    assignment: (await import('../../src/modules/complaint/assignment.service.js')).assignmentService,
    visit: (await import('../../src/modules/complaint/visit.service.js')).visitService,
    jobReport: (await import('../../src/modules/complaint/jobReport.service.js')).jobReportService,
  };
}

/** Build a complaint assigned + accepted + checked-in, ready for OTP/visit work. */
async function setupCheckedInVisit() {
  const s = await svc();
  const admin = await H.makeGlobalAdmin(prisma);
  const { branch } = await H.makeOrgBranch(prisma);
  await H.makeSlaPolicy(prisma);
  const { user: techUser, technician } = await H.makeTechnician(prisma, { branchId: branch.id });
  await H.grantScope(prisma, techUser.id, 'SELF');

  const { customer } = await s.customer.create(H.actorFor(admin.user), { fullName: 'Cust', primaryPhone: digits10() }, admin.ctx);
  const complaint = await s.complaint.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: branch.id });
  await s.complaint.validate(H.actorFor(admin.user), admin.ctx, complaint.id, {});
  await s.assignment.assign(H.actorFor(admin.user), admin.ctx, complaint.id, { technicianId: technician.id });

  const techCtx = await H.authContext(techUser.id);
  await s.assignment.respond(H.actorFor(techUser), techCtx, complaint.id, 'ACCEPT');
  const visit = await s.visit.schedule(H.actorFor(admin.user), admin.ctx, complaint.id, { technicianId: technician.id });
  await s.visit.checkIn(H.actorFor(techUser), techCtx, visit.id, { latitude: 12.9, longitude: 77.6, accuracy: 10 });

  return { s, admin, branch, techUser, technician, techCtx, customer, complaint, visit };
}

d('complaints + technicians + visits', () => {
  it('snapshots the SLA policy + deadlines at validation', async () => {
    const s = await svc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const policy = await H.makeSlaPolicy(prisma, { responseMinutes: 60, resolutionHours: 24 });
    const { customer } = await s.customer.create(H.actorFor(admin.user), { fullName: 'C', primaryPhone: digits10() }, admin.ctx);
    const complaint = await s.complaint.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: branch.id });
    const validated = await s.complaint.validate(H.actorFor(admin.user), admin.ctx, complaint.id, {});
    expect(validated.slaPolicyId).toBe(policy.id);
    expect(validated.slaResolutionDueAt).toBeTruthy();
    expect(validated.slaResponseDueAt).toBeTruthy();
  });

  it('keeps exactly one current assignment across a reassignment', async () => {
    const s = await svc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const { technician: t1 } = await H.makeTechnician(prisma, { branchId: branch.id });
    const { technician: t2 } = await H.makeTechnician(prisma, { branchId: branch.id });
    const { customer } = await s.customer.create(H.actorFor(admin.user), { fullName: 'C', primaryPhone: digits10() }, admin.ctx);
    const complaint = await s.complaint.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: branch.id });
    await s.complaint.validate(H.actorFor(admin.user), admin.ctx, complaint.id, {});
    const a1 = await s.assignment.assign(H.actorFor(admin.user), admin.ctx, complaint.id, { technicianId: t1.id });
    const a2 = await s.assignment.reassign(H.actorFor(admin.user), admin.ctx, complaint.id, { technicianId: t2.id });

    const fresh = await prisma.complaint.findUnique({ where: { id: complaint.id } });
    expect(fresh.currentAssignmentId).toBe(a2.id);
    const old = await prisma.assignment.findUnique({ where: { id: a1.id } });
    expect(old.status).toBe('REASSIGNED');
    expect(old.supersededById).toBe(a2.id);
  });

  it('lets only the assigned technician accept the assignment', async () => {
    const s = await svc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const { technician: t1 } = await H.makeTechnician(prisma, { branchId: branch.id });
    const { user: other } = await H.makeTechnician(prisma, { branchId: branch.id });
    await H.grantScope(prisma, other.id, 'GLOBAL'); // can read, but is not the assignee
    const otherCtx = await H.authContext(other.id);
    const { customer } = await s.customer.create(H.actorFor(admin.user), { fullName: 'C', primaryPhone: digits10() }, admin.ctx);
    const complaint = await s.complaint.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: branch.id });
    await s.complaint.validate(H.actorFor(admin.user), admin.ctx, complaint.id, {});
    await s.assignment.assign(H.actorFor(admin.user), admin.ctx, complaint.id, { technicianId: t1.id });
    await expect(s.assignment.respond(H.actorFor(other), otherCtx, complaint.id, 'ACCEPT')).rejects.toMatchObject({ code: 'OUT_OF_SCOPE' });
  });

  it('stores GPS as supporting proof only, never primary', async () => {
    const { visit } = await setupCheckedInVisit();
    const proofs = await prisma.visitProof.findMany({ where: { visitId: visit.id } });
    const gps = proofs.find((p) => p.proofType === 'GPS');
    expect(gps).toBeTruthy();
    expect(gps.isPrimary).toBe(false);
    expect(proofs.some((p) => p.isPrimary)).toBe(false);
  });

  it('refuses completion without a primary proof (GPS alone is not enough), then allows it after OTP', async () => {
    const { s, admin, techUser, techCtx, complaint, visit } = await setupCheckedInVisit();
    // Draft a report and try to submit with only GPS -> refused.
    const draft = await s.jobReport.draft(H.actorFor(techUser), techCtx, complaint.id, { visitId: visit.id });
    await expect(s.jobReport.submit(H.actorFor(techUser), techCtx, draft.id)).rejects.toMatchObject({ code: 'RULE_VIOLATION' });

    // Add a primary proof via a verified OTP, then submit succeeds.
    const otp = await s.visit.generateOtp(H.actorFor(techUser), techCtx, visit.id, { purpose: 'VISIT_CONFIRM', phone: digits10() });
    await s.visit.verifyOtp(H.actorFor(techUser), techCtx, visit.id, { purpose: 'VISIT_CONFIRM', code: otp.code });
    const submitted = await s.jobReport.submit(H.actorFor(techUser), techCtx, draft.id);
    expect(submitted.status).toBe('SUBMITTED');

    const completed = await prisma.complaint.findUnique({ where: { id: complaint.id } });
    expect(completed.status).toBe('COMPLETED');

    // Completed -> Verified -> Closed (verify then close by the manager).
    await s.jobReport.verify(H.actorFor(admin.user), admin.ctx, draft.id, {});
    const verified = await prisma.complaint.findUnique({ where: { id: complaint.id } });
    expect(verified.status).toBe('VERIFIED');
    await s.complaint.close(H.actorFor(admin.user), admin.ctx, complaint.id, {});
    const closed = await prisma.complaint.findUnique({ where: { id: complaint.id } });
    expect(closed.status).toBe('CLOSED');
  });

  it('refuses an illegal lifecycle transition (close before verify)', async () => {
    const s = await svc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const { customer } = await s.customer.create(H.actorFor(admin.user), { fullName: 'C', primaryPhone: digits10() }, admin.ctx);
    const complaint = await s.complaint.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: branch.id });
    await expect(s.complaint.close(H.actorFor(admin.user), admin.ctx, complaint.id, {})).rejects.toMatchObject({ code: 'INVALID_STATE_TRANSITION' });
  });
});

d('OTP', () => {
  it('fails after too many wrong attempts and blocks further verification', async () => {
    const { s, techUser, techCtx, visit } = await setupCheckedInVisit();
    await s.visit.generateOtp(H.actorFor(techUser), techCtx, visit.id, { phone: digits10() });
    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await expect(s.visit.verifyOtp(H.actorFor(techUser), techCtx, visit.id, { code: '000000' })).rejects.toMatchObject({ code: 'RULE_VIOLATION' });
    }
    // OTP is now FAILED; it is no longer pending, so there is nothing to verify.
    await expect(s.visit.verifyOtp(H.actorFor(techUser), techCtx, visit.id, { code: '000000' })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('is single-use: a verified OTP cannot be replayed', async () => {
    const { s, techUser, techCtx, visit } = await setupCheckedInVisit();
    const otp = await s.visit.generateOtp(H.actorFor(techUser), techCtx, visit.id, { phone: digits10() });
    const ok = await s.visit.verifyOtp(H.actorFor(techUser), techCtx, visit.id, { code: otp.code });
    expect(ok.verified).toBe(true);
    await expect(s.visit.verifyOtp(H.actorFor(techUser), techCtx, visit.id, { code: otp.code })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('throttles resend within the cooldown window', async () => {
    const { s, techUser, techCtx, visit } = await setupCheckedInVisit();
    await s.visit.generateOtp(H.actorFor(techUser), techCtx, visit.id, { phone: digits10() });
    await expect(s.visit.resendOtp(H.actorFor(techUser), techCtx, visit.id, { phone: digits10() })).rejects.toMatchObject({ code: 'RULE_VIOLATION' });
  });

  it('rejects an expired OTP', async () => {
    const { s, techUser, techCtx, visit } = await setupCheckedInVisit();
    const otp = await s.visit.generateOtp(H.actorFor(techUser), techCtx, visit.id, { phone: digits10() });
    await prisma.otpVerification.update({ where: { id: otp.otpId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await expect(s.visit.verifyOtp(H.actorFor(techUser), techCtx, visit.id, { code: otp.code })).rejects.toMatchObject({ code: 'RULE_VIOLATION' });
  });
});

// ===========================================================================
d('inventory', () => {
  async function inv() {
    return (await import('../../src/modules/inventory/inventory.service.js')).inventoryService;
  }

  it('applies inward then consume and keeps the derived balance correct', async () => {
    const service = await inv();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const loc = await H.makeLocation(prisma, { branchId: branch.id });
    const part = await H.makeSparePart(prisma);

    await service.recordInward(H.actorFor(admin.user), admin.ctx, { toLocationId: loc.id, sparePartId: part.id, quantity: 10, condition: 'FRESH' });
    let balances = await service.balances(admin.ctx, { locationId: loc.id, sparePartId: part.id });
    expect(balances[0].quantity).toBe(10);

    await service.adjust(H.actorFor(admin.user), admin.ctx, { locationId: loc.id, sparePartId: part.id, quantity: 3, direction: 'DECREASE', condition: 'FRESH' });
    balances = await service.balances(admin.ctx, { locationId: loc.id, sparePartId: part.id });
    expect(balances[0].quantity).toBe(7);
  });

  it('refuses to drive a balance negative', async () => {
    const service = await inv();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const loc = await H.makeLocation(prisma, { branchId: branch.id });
    const part = await H.makeSparePart(prisma);
    await service.recordInward(H.actorFor(admin.user), admin.ctx, { toLocationId: loc.id, sparePartId: part.id, quantity: 2, condition: 'FRESH' });
    await expect(
      service.adjust(H.actorFor(admin.user), admin.ctx, { locationId: loc.id, sparePartId: part.id, quantity: 5, direction: 'DECREASE', condition: 'FRESH' }),
    ).rejects.toMatchObject({ code: 'RULE_VIOLATION' });
  });

  it('serializes concurrent deductions via optimistic concurrency (no oversell)', async () => {
    const service = await inv();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const loc = await H.makeLocation(prisma, { branchId: branch.id });
    const part = await H.makeSparePart(prisma);
    await service.recordInward(H.actorFor(admin.user), admin.ctx, { toLocationId: loc.id, sparePartId: part.id, quantity: 1, condition: 'FRESH' });

    const dec = () => service.adjust(H.actorFor(admin.user), admin.ctx, { locationId: loc.id, sparePartId: part.id, quantity: 1, direction: 'DECREASE', condition: 'FRESH' });
    const results = await Promise.allSettled([dec(), dec()]);
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    expect(ok).toBe(1); // exactly one deduction succeeds
    const balances = await service.balances(admin.ctx, { locationId: loc.id, sparePartId: part.id });
    expect(balances[0].quantity).toBe(0); // never negative
  });

  it('enforces ledger immutability at the DB (app role cannot UPDATE a movement)', async () => {
    const service = await inv();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const loc = await H.makeLocation(prisma, { branchId: branch.id });
    const part = await H.makeSparePart(prisma);
    const movement = await service.recordInward(H.actorFor(admin.user), admin.ctx, { toLocationId: loc.id, sparePartId: part.id, quantity: 1, condition: 'FRESH' });
    // soms_app has no UPDATE on stock_movements -> the DB rejects it.
    await expect(prisma.stockMovement.update({ where: { id: movement.id }, data: { note: 'tamper' } })).rejects.toBeTruthy();
  });

  it('reconciles a counted variance by posting a forward ADJUSTMENT', async () => {
    const service = await inv();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const loc = await H.makeLocation(prisma, { branchId: branch.id });
    const part = await H.makeSparePart(prisma);
    await service.recordInward(H.actorFor(admin.user), admin.ctx, { toLocationId: loc.id, sparePartId: part.id, quantity: 5, condition: 'FRESH' });

    const recon = await service.openReconciliation(H.actorFor(admin.user), admin.ctx, { locationId: loc.id });
    await service.addReconciliationCount(H.actorFor(admin.user), admin.ctx, recon.id, { sparePartId: part.id, condition: 'FRESH', countedQty: 8 });
    await service.closeReconciliation(H.actorFor(admin.user), admin.ctx, recon.id);

    const balances = await service.balances(admin.ctx, { locationId: loc.id, sparePartId: part.id });
    expect(balances[0].quantity).toBe(8); // corrected forward to the counted qty
  });
});

// ===========================================================================
d('amc', () => {
  async function amc() {
    return (await import('../../src/modules/amc/amc.service.js')).amcService;
  }
  async function cust(admin) {
    const customerService = (await import('../../src/modules/customer/customer.service.js')).customerService;
    const { customer } = await customerService.create(H.actorFor(admin.user), { fullName: 'AMC Cust', primaryPhone: digits10() }, admin.ctx);
    return customer;
  }

  it('moves order status and payment status independently, and fulfilment adds slab stock', async () => {
    const service = await amc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const plan = await H.makeAmcPlan(prisma);
    const order = await service.createOrder(H.actorFor(admin.user), admin.ctx, {
      branchId: branch.id,
      lines: [{ amcPlanId: plan.id, quantity: 3, unitPrice: '500.00' }],
    });
    expect(order.status).toBe('DRAFT');
    expect(order.paymentStatus).toBe('PENDING');

    await service.transitionOrder(H.actorFor(admin.user), admin.ctx, order.id, 'PLACED');
    await service.transitionOrder(H.actorFor(admin.user), admin.ctx, order.id, 'CONFIRMED');
    await service.transitionOrder(H.actorFor(admin.user), admin.ctx, order.id, 'FULFILLED');
    // Payment advances on its own track.
    await service.setOrderPayment(H.actorFor(admin.user), admin.ctx, order.id, { paymentStatus: 'COMPLETED' });

    const fresh = await prisma.amcOrder.findUnique({ where: { id: order.id } });
    expect(fresh.status).toBe('FULFILLED');
    expect(fresh.paymentStatus).toBe('COMPLETED');
    const slab = await prisma.amcStockBalance.findFirst({ where: { branchId: branch.id, amcPlanId: plan.id } });
    expect(slab.availableQty).toBe(3);
  });

  it('decrements slab stock atomically and refuses to oversell', async () => {
    const service = await amc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const plan = await H.makeAmcPlan(prisma);
    const customer = await cust(admin);
    const order = await service.createOrder(H.actorFor(admin.user), admin.ctx, { branchId: branch.id, lines: [{ amcPlanId: plan.id, quantity: 1, unitPrice: '500.00' }] });
    await service.transitionOrder(H.actorFor(admin.user), admin.ctx, order.id, 'PLACED');
    await service.transitionOrder(H.actorFor(admin.user), admin.ctx, order.id, 'CONFIRMED');
    await service.transitionOrder(H.actorFor(admin.user), admin.ctx, order.id, 'FULFILLED');

    const sold = await service.sellContract(H.actorFor(admin.user), admin.ctx, { amcPlanId: plan.id, customerId: customer.id, branchId: branch.id });
    expect(sold.status).toBe('ACTIVE');
    // Only one slab unit existed -> the second sale is refused.
    await expect(
      service.sellContract(H.actorFor(admin.user), admin.ctx, { amcPlanId: plan.id, customerId: customer.id, branchId: branch.id }),
    ).rejects.toMatchObject({ code: 'RULE_VIOLATION' });
  });

  it('renews a contract, chaining the renewal to the original', async () => {
    const service = await amc();
    const admin = await H.makeGlobalAdmin(prisma);
    const plan = await H.makeAmcPlan(prisma);
    const customer = await cust(admin);
    // Sell without a branch -> no slab consumption needed.
    const contract = await service.sellContract(H.actorFor(admin.user), admin.ctx, { amcPlanId: plan.id, customerId: customer.id });
    const renewal = await service.renewContract(H.actorFor(admin.user), admin.ctx, contract.id, {});
    expect(renewal.renewedFromId).toBe(contract.id);
    const old = await prisma.amcContract.findUnique({ where: { id: contract.id } });
    expect(old.status).toBe('RENEWED');
  });
});

// ===========================================================================
async function claimSvc() {
  return {
    claim: (await import('../../src/modules/claim/claim.service.js')).claimService,
    invoice: (await import('../../src/modules/claim/invoice.service.js')).invoiceService,
  };
}

async function makeVerifiedComplaint(admin, branch, { warrantyStatus = 'IN', withCategory = false, withType = false } = {}) {
  const customerService = (await import('../../src/modules/customer/customer.service.js')).customerService;
  const complaintService = (await import('../../src/modules/complaint/complaint.service.js')).complaintService;
  const { customer } = await customerService.create(H.actorFor(admin.user), { fullName: 'C', primaryPhone: digits10() }, admin.ctx);
  let customerProductId = null;
  let categoryId = null;
  let complaintTypeId = null;
  if (withCategory) {
    const { category, model } = await H.makeProductModel(prisma);
    categoryId = category.id;
    const cp = await H.makeCustomerProduct(prisma, { customerId: customer.id, productModelId: model.id, warrantyEnd: new Date(Date.now() + 365 * 86_400_000) });
    customerProductId = cp.id;
  }
  if (withType) {
    const ct = await H.makeComplaintType(prisma);
    complaintTypeId = ct.id;
  }
  const complaint = await complaintService.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: branch.id, customerProductId, complaintTypeId });
  await prisma.complaint.update({ where: { id: complaint.id }, data: { status: 'VERIFIED', warrantyStatus } });
  return { complaint, customer, categoryId, complaintTypeId };
}

d('claims + finance', () => {
  it('requires a VERIFIED complaint before a claim is eligible', async () => {
    const { claim } = await claimSvc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    await H.makePayoutMatrix(prisma, [{ payoutAmount: '100.00', warrantyStatus: 'IN' }]);
    const customerService = (await import('../../src/modules/customer/customer.service.js')).customerService;
    const complaintService = (await import('../../src/modules/complaint/complaint.service.js')).complaintService;
    const { customer } = await customerService.create(H.actorFor(admin.user), { fullName: 'C', primaryPhone: digits10() }, admin.ctx);
    const complaint = await complaintService.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: branch.id });
    await expect(claim.createEligible(H.actorFor(admin.user), admin.ctx, complaint.id)).rejects.toMatchObject({ code: 'RULE_VIOLATION' });
  });

  it('allows exactly one payout per complaint (second is a conflict)', async () => {
    const { claim } = await claimSvc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    await H.makePayoutMatrix(prisma, [{ payoutAmount: '100.00', warrantyStatus: 'IN' }]);
    const { complaint } = await makeVerifiedComplaint(admin, branch);
    const first = await claim.createEligible(H.actorFor(admin.user), admin.ctx, complaint.id);
    expect(first.status).toBe('ELIGIBLE');
    await expect(claim.createEligible(H.actorFor(admin.user), admin.ctx, complaint.id)).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('resolves the most specific payout rule', async () => {
    const { claim } = await claimSvc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    const { complaint, categoryId } = await makeVerifiedComplaint(admin, branch, { withCategory: true });
    await H.makePayoutMatrix(prisma, [
      { payoutAmount: '100.00', warrantyStatus: 'IN' }, // wildcard
      { payoutAmount: '500.00', warrantyStatus: 'IN', productCategoryId: categoryId }, // specific
    ]);
    const c = await claim.createEligible(H.actorFor(admin.user), admin.ctx, complaint.id);
    expect(Number(c.appliedPayoutAmount)).toBe(500);
  });

  it('refuses an ambiguous payout-rule overlap rather than guessing', async () => {
    const { claim } = await claimSvc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    // Two DIFFERENT single-dimension rules that both match at the same
    // specificity (score 1). They have distinct dimension tuples, so the
    // payout_rule_dims_uq index allows both to exist — the app must refuse the
    // ambiguity at resolution time rather than guess.
    const { complaint, complaintTypeId, categoryId } = await makeVerifiedComplaint(admin, branch, { withType: true, withCategory: true });
    await H.makePayoutMatrix(prisma, [
      { payoutAmount: '300.00', warrantyStatus: 'IN', complaintTypeId },
      { payoutAmount: '400.00', warrantyStatus: 'IN', productCategoryId: categoryId },
    ]);
    await expect(claim.createEligible(H.actorFor(admin.user), admin.ctx, complaint.id)).rejects.toMatchObject({ code: 'RULE_VIOLATION' });
  });

  it('preserves the full submit/reject/resubmit history on one claim row', async () => {
    const { claim } = await claimSvc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    await H.makePayoutMatrix(prisma, [{ payoutAmount: '100.00', warrantyStatus: 'IN' }]);
    const { complaint } = await makeVerifiedComplaint(admin, branch);
    const c = await claim.createEligible(H.actorFor(admin.user), admin.ctx, complaint.id);
    await claim.submit(H.actorFor(admin.user), admin.ctx, c.id);
    await claim.ssiReject(H.actorFor(admin.user), admin.ctx, c.id, { note: 'fix docs' });
    await claim.resubmit(H.actorFor(admin.user), admin.ctx, c.id, { note: 'redone' });
    const history = await prisma.claimStatusHistory.findMany({ where: { claimLineId: c.id }, orderBy: { changedAt: 'asc' } });
    const statuses = history.map((h) => h.toStatus);
    expect(statuses).toEqual(['ELIGIBLE', 'SUBMITTED', 'SSI_REJECTED', 'RESUBMITTED']);
    // still a single live claim row
    const rows = await prisma.claimLine.count({ where: { complaintId: complaint.id } });
    expect(rows).toBe(1);
  });

  it('generates a proforma, issues a tax invoice, and keeps exactly one active invoice across a revision', async () => {
    const { claim, invoice } = await claimSvc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    await H.makePayoutMatrix(prisma, [{ payoutAmount: '100.00', warrantyStatus: 'IN' }]);
    const gst = await H.makeGstConfig(prisma);
    const billing = await H.makeBillingEntity(prisma);
    const { complaint } = await makeVerifiedComplaint(admin, branch);
    const c = await claim.createEligible(H.actorFor(admin.user), admin.ctx, complaint.id);
    await claim.submit(H.actorFor(admin.user), admin.ctx, c.id);
    await claim.ssiApprove(H.actorFor(admin.user), admin.ctx, c.id);

    const now = new Date();
    const proforma = await invoice.generateProforma(H.actorFor(admin.user), admin.ctx, { branchId: branch.id, year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 });
    expect(proforma.callCount).toBe(1);

    const inv1 = await invoice.issueTaxInvoice(H.actorFor(admin.user), admin.ctx, proforma.id, { billingEntityId: billing.id, gstTaxConfigId: gst.id });
    expect(inv1.status).toBe('ISSUED');
    // Cannot issue a second active invoice for the same proforma.
    await expect(invoice.issueTaxInvoice(H.actorFor(admin.user), admin.ctx, proforma.id, { billingEntityId: billing.id, gstTaxConfigId: gst.id })).rejects.toMatchObject({ code: 'CONFLICT' });

    const inv2 = await invoice.reviseTaxInvoice(H.actorFor(admin.user), admin.ctx, inv1.id, { gstTaxConfigId: gst.id });
    expect(inv2.status).toBe('ISSUED');
    expect(inv2.revisedFromId).toBe(inv1.id);
    const active = await prisma.taxInvoice.count({ where: { proformaInvoiceId: proforma.id, status: 'ISSUED' } });
    expect(active).toBe(1); // exactly one active invoice at all times
    const old = await prisma.taxInvoice.findUnique({ where: { id: inv1.id } });
    expect(old.status).toBe('REVISED');
  });

  it('refuses a credit note larger than the invoice and records a payment', async () => {
    const { claim, invoice } = await claimSvc();
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch } = await H.makeOrgBranch(prisma);
    await H.makePayoutMatrix(prisma, [{ payoutAmount: '100.00', warrantyStatus: 'IN' }]);
    const gst = await H.makeGstConfig(prisma);
    const billing = await H.makeBillingEntity(prisma);
    const { complaint } = await makeVerifiedComplaint(admin, branch);
    const c = await claim.createEligible(H.actorFor(admin.user), admin.ctx, complaint.id);
    await claim.submit(H.actorFor(admin.user), admin.ctx, c.id);
    await claim.ssiApprove(H.actorFor(admin.user), admin.ctx, c.id);
    const now = new Date();
    const proforma = await invoice.generateProforma(H.actorFor(admin.user), admin.ctx, { branchId: branch.id, year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 });
    const inv = await invoice.issueTaxInvoice(H.actorFor(admin.user), admin.ctx, proforma.id, { billingEntityId: billing.id, gstTaxConfigId: gst.id });

    await expect(invoice.issueCreditNote(H.actorFor(admin.user), admin.ctx, inv.id, { amount: '1000000.00' })).rejects.toMatchObject({ code: 'RULE_VIOLATION' });
    const payment = await invoice.recordPayment(H.actorFor(admin.user), admin.ctx, inv.id, { amount: '50.00' });
    expect(payment.id).toBeTruthy();
  });
});

// ===========================================================================
d('reports', () => {
  it('scope-filters a report so it never reveals out-of-scope rows', async () => {
    const reportService = (await import('../../src/modules/report/report.service.js')).reportService;
    const complaintService = (await import('../../src/modules/complaint/complaint.service.js')).complaintService;
    const customerService = (await import('../../src/modules/customer/customer.service.js')).customerService;
    const admin = await H.makeGlobalAdmin(prisma);
    const { branch: a } = await H.makeOrgBranch(prisma);
    const { branch: b } = await H.makeOrgBranch(prisma);
    const { customer } = await customerService.create(H.actorFor(admin.user), { fullName: 'C', primaryPhone: digits10() }, admin.ctx);
    await complaintService.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: a.id });
    await complaintService.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: a.id });
    await complaintService.create(H.actorFor(admin.user), admin.ctx, { customerId: customer.id, branchId: b.id });

    const user = await H.makeUser(prisma);
    await H.grantScope(prisma, user.id, 'BRANCH', { branchId: a.id });
    const ctx = await H.authContext(user.id);
    const summary = await reportService.complaintSummary(ctx, {});
    expect(summary.total).toBe(2); // only branch A, never branch B
  });
});

// ===========================================================================
d('hr (sensitive data gate)', () => {
  it('gates salary/payslip endpoints behind the sensitive permission', async () => {
    const user = await H.makeUser(prisma);
    const role = await H.makeRole(prisma, `hr_${H.uid()}`, ['hr:read']);
    await H.assignRole(prisma, user.id, role.id);
    await H.grantScope(prisma, user.id, 'GLOBAL');
    const res = await login(user.email);
    const token = res.body.data.accessToken;

    const denied = await request(app).get('/api/v1/hr/payslips?year=2026&month=1').set('Authorization', `Bearer ${token}`);
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');

    const salaryRole = await H.makeRole(prisma, `hrsal_${H.uid()}`, ['hr:salary:read']);
    await H.assignRole(prisma, user.id, salaryRole.id);
    const allowed = await request(app).get('/api/v1/hr/payslips?year=2026&month=1').set('Authorization', `Bearer ${token}`);
    expect(allowed.status).not.toBe(403); // the sensitive gate opened
  });
});

// ===========================================================================
d('audit + outbox', () => {
  it('writes a linked, tamper-evident audit hash chain (one genesis, every prevHash resolvable)', async () => {
    const rows = await prisma.auditLog.findMany({ orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: { rowHash: true, prevHash: true } });
    expect(rows.length).toBeGreaterThan(1);
    const hashes = new Set(rows.map((r) => r.rowHash));
    const genesis = rows.filter((r) => r.prevHash === null);
    expect(genesis.length).toBe(1); // exactly one chain start after the truncate
    for (const r of rows) {
      expect(r.rowHash).toBeTruthy();
      if (r.prevHash !== null) expect(hashes.has(r.prevHash)).toBe(true);
    }
  });

  it('does not leave an audit row when its transaction rolls back', async () => {
    const { writeAudit } = await import('../../src/lib/audit.js');
    const action = `test.rollback.${H.uid()}`;
    await expect(
      prisma.$transaction(async (tx) => {
        await writeAudit(tx, { action, module: 'test', entityType: 'Test', entityId: 'x' });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    const found = await prisma.auditLog.findFirst({ where: { action } });
    expect(found).toBeNull();
  });

  it('deduplicates outbox events by dedupeKey', async () => {
    const { enqueue } = await import('../../src/events/outbox.js');
    const key = `dk_${H.uid()}`;
    const payload = { userId: 'u', title: 't' };
    const first = await enqueue(null, { eventType: 'notification.inapp', aggregateType: 'Test', aggregateId: 'a', payload, dedupeKey: key });
    const second = await enqueue(null, { eventType: 'notification.inapp', aggregateType: 'Test', aggregateId: 'a', payload, dedupeKey: key });
    expect(first).toBeTruthy();
    expect(second).toBeNull(); // duplicate swallowed
    const count = await prisma.outboxEvent.count({ where: { dedupeKey: key } });
    expect(count).toBe(1);
  });

  it('leaves a stubbed-dependency event PENDING for retry (never fabricated as dispatched)', async () => {
    const { enqueue, drainOutbox } = await import('../../src/events/outbox.js');
    // Isolate: clear other pending events so the drain batch definitely includes ours.
    await prisma.outboxEvent.deleteMany({ where: { status: 'PENDING' } });
    const ev = await enqueue(null, { eventType: 'notification.sms', aggregateType: 'Test', aggregateId: 'x', payload: { to: '****1234' }, dedupeKey: `sms_${H.uid()}` });
    // Make it unambiguously due (avoid any client/server clock skew on availableAt).
    await prisma.outboxEvent.update({ where: { id: ev.id }, data: { availableAt: new Date(Date.now() - 60_000) } });
    await drainOutbox({ batchSize: 100 });
    const after = await prisma.outboxEvent.findUnique({ where: { id: ev.id } });
    expect(after.status).toBe('PENDING'); // stub threw DEPENDENCY_UNAVAILABLE -> retriable
    expect(after.attempts).toBe(1);
  });
});
