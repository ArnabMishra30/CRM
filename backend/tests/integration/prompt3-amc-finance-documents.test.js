/**
 * Prompt-3 database-backed integration flows: AMC eligibility/expiry/certificate,
 * claims + SSI + invoice + payment (duplicate-prevention, settlement, snapshot
 * immutability), PDF document generation (+ RBAC/scope), integration status and
 * outbox retry.
 *
 * Self-skips unless TEST_DATABASE_URL points at a DISPOSABLE test database. Like
 * the prompt-2 suite it NEVER truncates — every test builds uniquely-keyed
 * fixtures, so it runs as the restricted app role (soms_app) without owner reset.
 *
 *   TEST_DATABASE_URL=postgresql://soms_app:***@localhost:5432/soms_test \
 *     npx vitest run tests/integration/prompt3-amc-finance-documents.test.js
 */
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import * as H from './helpers.js';
import { signAccessToken } from '../../src/lib/jwt.js';

const d = H.HAS_DB ? describe : describe.skip;

let app;
let prisma;
let adminToken;
let branch;
let adminUser;

// The access token proves identity only (authority is loaded fresh per request),
// and the authenticate middleware requires no live session — so minting a token
// directly is equivalent to logging in, without the round trip.
const tokenFor = (userId) => signAccessToken({ sub: userId, sid: `test-${userId}`, principalType: 'INTERNAL' });
const bearer = (tok) => (req) => req.set('Authorization', `Bearer ${tok}`);
const api = (method, path, tok = adminToken) => bearer(tok)(request(app)[method](`/api/v1${path}`));

async function makeCustomer(extra = {}) {
  const phone = `9${Math.floor(100000000 + Math.random() * 899999999)}`;
  return prisma.customer.create({
    data: { customerCode: H.uid('CUST'), fullName: 'Test Customer', primaryPhone: phone, normalizedPhone: phone, status: 'ACTIVE', source: 'STAFF', ...extra },
  });
}

async function makeVerifiedComplaint({ customerId, warrantyStatus = 'IN', complaintTypeId = null, branchId = branch.id }) {
  return prisma.complaint.create({
    data: { complaintNo: H.uid('CMP'), customerId, branchId, status: 'VERIFIED', warrantyStatus, priority: 'HIGH', source: 'STAFF', complaintTypeId },
  });
}

beforeAll(async () => {
  if (!H.HAS_DB) return;
  const { createApp } = await import('../../src/app.js');
  const pc = await import('../../src/database/prismaClient.js');
  prisma = pc.prisma;
  await pc.connectDatabase();
  app = createApp();

  const admin = await H.makeGlobalAdmin(prisma, { email: `${H.uid('p3admin')}@example.com` });
  adminUser = admin.user;
  adminToken = tokenFor(adminUser.id);
  const org = await prisma.organization.create({ data: { code: H.uid('ORG'), name: 'P3 Org' } });
  branch = await prisma.branch.create({ data: { organizationId: org.id, code: H.uid('BR'), name: 'P3 Branch' } });
});

d('AMC eligibility, expiry & certificate', () => {
  it('reports active coverage and excludes expired contracts', async () => {
    const customer = await makeCustomer();
    const plan = await H.makeAmcPlan(prisma, { durationMonths: 12 });
    await prisma.amcStockBalance.create({ data: { branchId: branch.id, amcPlanId: plan.id, availableQty: 5 } });

    const sell = await api('post', '/amc/contracts').send({ customerId: customer.id, amcPlanId: plan.id, branchId: branch.id });
    expect(sell.status).toBe(201);
    const contractId = sell.body.data.id;

    const elig = await api('get', `/amc/eligibility`).query({ customerId: customer.id });
    expect(elig.status).toBe(200);
    expect(elig.body.data.eligible).toBe(true);
    expect(elig.body.data.contracts.some((c) => c.id === contractId)).toBe(true);

    // A different customer with only an EXPIRED contract is not eligible.
    const c2 = await makeCustomer();
    await prisma.amcContract.create({
      data: { contractNo: H.uid('AMC'), customerId: c2.id, amcPlanId: plan.id, branchId: branch.id, status: 'ACTIVE', startDate: new Date(Date.now() - 400 * 86400000), endDate: new Date(Date.now() - 10 * 86400000), price: '1000.00', paymentStatus: 'COMPLETED' },
    });
    const elig2 = await api('get', `/amc/eligibility`).query({ customerId: c2.id });
    expect(elig2.body.data.eligible).toBe(false);
  });

  it('lists upcoming expiries within a window', async () => {
    const customer = await makeCustomer();
    const plan = await H.makeAmcPlan(prisma);
    await prisma.amcContract.create({
      data: { contractNo: H.uid('AMC'), customerId: customer.id, amcPlanId: plan.id, branchId: branch.id, status: 'ACTIVE', startDate: new Date(Date.now() - 300 * 86400000), endDate: new Date(Date.now() + 20 * 86400000), price: '1000.00', paymentStatus: 'COMPLETED' },
    });
    const res = await api('get', '/amc/contracts/expiring').query({ days: 30 });
    expect(res.status).toBe(200);
    expect(res.body.data.some((c) => c.customerId === customer.id)).toBe(true);
  });

  it('generates an AMC certificate PDF for an active contract and refuses an inactive one', async () => {
    const customer = await makeCustomer();
    const plan = await H.makeAmcPlan(prisma);
    await prisma.amcStockBalance.create({ data: { branchId: branch.id, amcPlanId: plan.id, availableQty: 5 } });
    const sell = await api('post', '/amc/contracts').send({ customerId: customer.id, amcPlanId: plan.id, branchId: branch.id });
    expect(sell.status).toBe(201);
    const contractId = sell.body.data.id;

    const pdf = await api('get', `/documents/amc-certificate/${contractId}`).buffer(true).parse((res, cb) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.body.subarray(0, 5).toString('latin1')).toBe('%PDF-');

    // Cancel it, then a certificate must be refused (never certify inactive).
    await prisma.amcContract.update({ where: { id: contractId }, data: { status: 'CANCELLED' } });
    const refused = await api('get', `/documents/amc-certificate/${contractId}`);
    expect([409, 422]).toContain(refused.status);
  });
});

d('Claims, SSI, invoice, payment', () => {
  let ctx;
  beforeAll(async () => {
    if (!H.HAS_DB) return;
    // Determinism under the no-truncate model: ensure exactly one ACTIVE matrix
    // (the one this block creates) drives claim resolution. The branch is unique
    // per run, so proforma aggregation over branch+period stays isolated.
    await prisma.payoutMatrix.updateMany({ where: { status: 'ACTIVE' }, data: { status: 'ARCHIVED' } });
    const { model, category } = await H.makeProductModel(prisma);
    const matrix = await H.makePayoutMatrix(prisma, [{ payoutAmount: '500.00', warrantyStatus: 'IN', productCategoryId: category.id }], { name: H.uid('M') });
    const gst = await H.makeGstConfig(prisma, { hsnCode: '9987' });
    const entity = await H.makeBillingEntity(prisma, { name: 'P3 Billing (DEMO)', gstin: 'NOT-A-REAL-GSTIN' });
    const customer = await makeCustomer();
    const product = await H.makeCustomerProduct(prisma, { customerId: customer.id, productModelId: model.id });
    const complaint = await prisma.complaint.create({
      data: { complaintNo: H.uid('CMP'), customerId: customer.id, branchId: branch.id, status: 'VERIFIED', warrantyStatus: 'IN', priority: 'HIGH', source: 'STAFF', customerProductId: product.id },
    });
    ctx = { model, category, matrix, gst, entity, customer, complaint };
  });

  it('runs claim -> submit -> approve -> proforma -> invoice -> payment, with snapshot + duplicate-prevention', async () => {
    // Eligible claim snapshots the active-matrix amount.
    const create = await api('post', '/claims').send({ complaintId: ctx.complaint.id });
    expect(create.status).toBe(201);
    const claimId = create.body.data.id;
    expect(String(create.body.data.appliedPayoutAmount)).toContain('500');

    expect((await api('post', `/claims/${claimId}/submit`)).status).toBe(200);
    expect((await api('post', `/claims/${claimId}/ssi-approve`)).status).toBe(200);

    // Changing the matrix afterwards must NOT alter the snapshotted claim amount.
    const m2 = await api('post', '/finance-config/matrices').send({ name: ctx.matrix.name, effectiveFrom: new Date(Date.now() - 3600000).toISOString() });
    if (m2.status === 201) {
      await api('post', `/finance-config/matrices/${m2.body.data.id}/rules`).send({ warrantyStatus: 'IN', productCategoryId: ctx.category.id, payoutAmount: '999.00' });
      await api('post', `/finance-config/matrices/${m2.body.data.id}/activate`);
    }
    const after = await api('get', `/claims/${claimId}`);
    expect(String(after.body.data.appliedPayoutAmount)).toContain('500');

    // Proforma for the claim's period, then a tax invoice.
    const year = ctx.complaint.createdAt ? new Date().getUTCFullYear() : new Date().getUTCFullYear();
    const month = new Date().getUTCMonth() + 1;
    const claimRow = await prisma.claimLine.findUnique({ where: { id: claimId } });
    const pf = await api('post', '/claims/proformas').send({ branchId: branch.id, year: claimRow.claimPeriodYear, month: claimRow.claimPeriodMonth });
    expect(pf.status).toBe(201);
    const proformaId = pf.body.data.id;

    const inv = await api('post', `/claims/proformas/${proformaId}/invoice`).send({ billingEntityId: ctx.entity.id, gstTaxConfigId: ctx.gst.id, placeOfSupply: 'Maharashtra' });
    expect(inv.status).toBe(201);
    const invoiceId = inv.body.data.id;
    // 500 subtotal + 18% = 590 total.
    expect(Number(inv.body.data.totalAmount)).toBeCloseTo(590, 2);

    // Payment, then a duplicate with the SAME reference is rejected.
    const pay = await api('post', `/claims/invoices/${invoiceId}/payments`).send({ amount: 590, reference: 'UTR-P3-1', mode: 'NEFT' });
    expect(pay.status).toBe(201);
    const dup = await api('post', `/claims/invoices/${invoiceId}/payments`).send({ amount: 590, reference: 'UTR-P3-1', mode: 'NEFT' });
    expect(dup.status).toBe(409);

    // Settlement reconciles to zero outstanding.
    const detail = await api('get', `/claims/invoices/${invoiceId}`);
    expect(detail.body.data.settlement.status).toBe('SETTLED');
    expect(Number(detail.body.data.settlement.outstandingAmount)).toBeCloseTo(0, 2);

    // Finance documents render as real PDFs.
    for (const path of [`/documents/tax-invoice/${invoiceId}`, `/documents/proforma-invoice/${proformaId}`, `/documents/claim-summary/${claimId}`]) {
      const pdf = await api('get', path).buffer(true).parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
      expect(pdf.status, path).toBe(200);
      expect(pdf.body.subarray(0, 5).toString('latin1'), path).toBe('%PDF-');
    }
  });
});

d('Document RBAC & scope', () => {
  it('denies document generation to a user lacking the permission', async () => {
    const customer = await makeCustomer();
    const complaint = await makeVerifiedComplaint({ customerId: customer.id });
    // A user with only inventory:read must not read a complaint acknowledgement.
    const role = await H.makeRole(prisma, H.uid('invonly'), ['inventory:read']);
    const u = await H.makeUser(prisma);
    await H.assignRole(prisma, u.id, role.id);
    await H.grantScope(prisma, u.id, 'GLOBAL', {});
    const tok = tokenFor(u.id);
    const res = await api('get', `/documents/complaint-acknowledgement/${complaint.id}`, tok);
    expect(res.status).toBe(403);
  });

  it('denies a branch-scoped user a document outside their branch', async () => {
    const customer = await makeCustomer();
    const complaint = await makeVerifiedComplaint({ customerId: customer.id });
    const role = await H.makeRole(prisma, H.uid('cread'), ['complaint:read']);
    const u = await H.makeUser(prisma);
    await H.assignRole(prisma, u.id, role.id);
    // Scope the user to a DIFFERENT branch.
    const org = await prisma.organization.create({ data: { code: H.uid('ORG'), name: 'Other' } });
    const other = await prisma.branch.create({ data: { organizationId: org.id, code: H.uid('BR'), name: 'Other' } });
    await H.grantScope(prisma, u.id, 'BRANCH', { branchId: other.id });
    const tok = tokenFor(u.id);
    const res = await api('get', `/documents/complaint-acknowledgement/${complaint.id}`, tok);
    expect([403, 404]).toContain(res.status);
  });
});

d('Integration status & outbox retry', () => {
  it('reports honest provider status (none connected) to an admin', async () => {
    const res = await api('get', '/integrations');
    expect(res.status).toBe(200);
    expect(res.body.data.summary.connected).toBe(0);
    expect(res.body.data.providers.every((p) => p.status !== 'CONNECTED')).toBe(true);
    expect(res.body.data.providers.some((p) => p.key === 'sap')).toBe(true);
  });

  it('re-queues a FAILED outbox event and denies non-admins', async () => {
    const ev = await prisma.outboxEvent.create({
      data: { eventType: 'notification.sms', aggregateType: 'Test', aggregateId: H.uid('agg'), payload: {}, status: 'FAILED', attempts: 10, maxAttempts: 10, availableAt: new Date() },
    });
    const retry = await api('post', `/integrations/outbox/${ev.id}/retry`);
    expect(retry.status).toBe(200);
    expect(retry.body.data.status).toBe('PENDING');

    // A non-admin (no rbac:manage) is forbidden.
    const role = await H.makeRole(prisma, H.uid('noadm'), ['complaint:read']);
    const u = await H.makeUser(prisma);
    await H.assignRole(prisma, u.id, role.id);
    await H.grantScope(prisma, u.id, 'GLOBAL', {});
    const tok = tokenFor(u.id);
    const forbidden = await api('get', '/integrations', tok);
    expect(forbidden.status).toBe(403);
  });
});
