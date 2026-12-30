/**
 * Prompt-2 database-backed integration flows: inward/outward stock, Fresh/Faulty,
 * RGP/NRGP gate passes, purchase orders + goods receipt, parts master/BOM/
 * alternate/discontinued/catalogue, and the eight reference reports (incl. CSV).
 *
 * Self-skips unless TEST_DATABASE_URL points at a DISPOSABLE test database.
 * Unlike flows.test.js this file NEVER truncates: each test builds uniquely-keyed
 * fixtures, so it runs even where the app role cannot reset ledger tables.
 *
 *   TEST_DATABASE_URL=postgresql://soms_app:***@localhost:5432/soms_test \
 *     npx vitest run tests/integration/prompt2-inventory-parts-reports.test.js
 */
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import * as H from './helpers.js';

const d = H.HAS_DB ? describe : describe.skip;

let app;
let prisma;
let token;
let branch;
let store;
let van;
let adminUser;

const auth = (req) => req.set('Authorization', `Bearer ${token}`);
const api = (method, path) => auth(request(app)[method](`/api/v1${path}`));

async function freshPart(overrides = {}) {
  return H.makeSparePart(prisma, overrides);
}
async function balanceFor(locationId, sparePartId, condition = 'FRESH') {
  const res = await api('get', `/inventory/balances`).query({ locationId });
  const rows = res.body.data?.balances ?? res.body.data ?? [];
  const row = rows.find((b) => b.sparePartId === sparePartId && b.condition === condition);
  return row ? row.quantity : 0;
}

beforeAll(async () => {
  if (!H.HAS_DB) return;
  const { createApp } = await import('../../src/app.js');
  const pc = await import('../../src/database/prismaClient.js');
  prisma = pc.prisma;
  await pc.connectDatabase();
  app = createApp();

  const admin = await H.makeGlobalAdmin(prisma, { email: `${H.uid('p2admin')}@example.com` });
  adminUser = admin.user;
  const org = await prisma.organization.create({ data: { code: H.uid('ORG'), name: 'P2 Org' } });
  branch = await prisma.branch.create({ data: { organizationId: org.id, code: H.uid('BR'), name: 'P2 Branch' } });
  store = await prisma.inventoryLocation.create({ data: { code: H.uid('ST'), name: 'P2 Store', type: 'BRANCH_STORE', branchId: branch.id } });
  // An ENGINEER van location tied to a technician.
  const techUser = await H.makeUser(prisma, { principalType: 'TECHNICIAN' });
  const tech = await prisma.technician.create({ data: { userId: techUser.id, branchId: branch.id, code: H.uid('TECH') } });
  van = await prisma.inventoryLocation.create({ data: { code: H.uid('VAN'), name: 'P2 Van', type: 'ENGINEER', technicianId: tech.id, branchId: branch.id } });

  const res = await request(app).post('/api/v1/auth/login').send({ email: adminUser.email, password: H.TEST_PASSWORD });
  token = res.body.data.accessToken;
}, 40000);

// ===========================================================================
d('inward stock (Fresh/Faulty)', () => {
  it('receives FRESH stock and raises the balance', async () => {
    const part = await freshPart();
    const before = await balanceFor(store.id, part.id, 'FRESH');
    const res = await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 25, condition: 'FRESH' });
    expect(res.status).toBe(201);
    expect(await balanceFor(store.id, part.id, 'FRESH')).toBe(before + 25);
  });

  it('keeps FAULTY stock separate from FRESH', async () => {
    const part = await freshPart();
    await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 10, condition: 'FRESH' });
    await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 4, condition: 'FAULTY' });
    expect(await balanceFor(store.id, part.id, 'FRESH')).toBe(10);
    expect(await balanceFor(store.id, part.id, 'FAULTY')).toBe(4);
  });
});

d('outward stock + technician issue/return', () => {
  it('issues stock to a technician van and returns it', async () => {
    const part = await freshPart();
    await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 12, condition: 'FRESH' });
    const issue = await api('post', '/inventory/issue-to-technician').send({ fromLocationId: store.id, toLocationId: van.id, sparePartId: part.id, quantity: 5, condition: 'FRESH' });
    expect(issue.status).toBe(201);
    expect(await balanceFor(store.id, part.id)).toBe(7);
    expect(await balanceFor(van.id, part.id)).toBe(5);

    const ret = await api('post', '/inventory/return-from-technician').send({ fromLocationId: van.id, toLocationId: store.id, sparePartId: part.id, quantity: 2, condition: 'FRESH' });
    expect(ret.status).toBe(201);
    expect(await balanceFor(van.id, part.id)).toBe(3);
    expect(await balanceFor(store.id, part.id)).toBe(9);
  });

  it('rejects issuing more than available (no negative stock)', async () => {
    const part = await freshPart();
    await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 3, condition: 'FRESH' });
    const res = await api('post', '/inventory/issue-to-technician').send({ fromLocationId: store.id, toLocationId: van.id, sparePartId: part.id, quantity: 9, condition: 'FRESH' });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.body.success).toBe(false);
    expect(await balanceFor(store.id, part.id)).toBe(3);
  });

  it('does not oversell under concurrent issues', async () => {
    const part = await freshPart();
    await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 10, condition: 'FRESH' });
    // Two concurrent issues of 7 each: only one can succeed (10 on hand).
    const [a, b] = await Promise.allSettled([
      api('post', '/inventory/issue-to-technician').send({ fromLocationId: store.id, toLocationId: van.id, sparePartId: part.id, quantity: 7, condition: 'FRESH' }),
      api('post', '/inventory/issue-to-technician').send({ fromLocationId: store.id, toLocationId: van.id, sparePartId: part.id, quantity: 7, condition: 'FRESH' }),
    ]);
    const ok = [a, b].filter((r) => r.status === 'fulfilled' && r.value.status === 201).length;
    expect(ok).toBe(1);
    expect(await balanceFor(store.id, part.id)).toBe(3);
  });

  it('changes stock condition (FRESH→FAULTY) only via an authorized audited action', async () => {
    const part = await freshPart();
    await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 6, condition: 'FRESH' });
    const res = await api('post', '/inventory/change-condition').send({ locationId: store.id, sparePartId: part.id, quantity: 2, fromCondition: 'FRESH', toCondition: 'FAULTY', note: 'damaged in handling' });
    expect(res.status).toBe(201);
    expect(await balanceFor(store.id, part.id, 'FRESH')).toBe(4);
    expect(await balanceFor(store.id, part.id, 'FAULTY')).toBe(2);
  });
});

d('RGP / NRGP gate passes', () => {
  it('runs an RGP through create → dispatch → receive', async () => {
    const part = await freshPart();
    await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 8, condition: 'FRESH' });
    const create = await api('post', '/challans').send({ type: 'ISSUE', mode: 'RGP', fromLocationId: store.id, toLocationId: van.id, lines: [{ sparePartId: part.id, quantity: 3, condition: 'FRESH' }] });
    expect(create.status).toBe(201);
    const id = create.body.data.id;
    expect(create.body.data.status).toBe('DRAFT');

    const disp = await api('post', `/challans/${id}/dispatch`).send({});
    expect(disp.status).toBe(200);
    expect(disp.body.data.status).toBe('DISPATCHED');
    expect(await balanceFor(store.id, part.id)).toBe(5);

    const outstanding = await api('get', '/challans/outstanding-rgp');
    expect(outstanding.body.data.challans.some((c) => c.id === id)).toBe(true);

    const recv = await api('post', `/challans/${id}/receive`).send({});
    expect(recv.status).toBe(200);
    expect(recv.body.data.status).toBe('RECEIVED');
  });

  it('settles an NRGP directly from dispatched and rejects receive', async () => {
    const part = await freshPart();
    await api('post', '/inventory/inward').send({ toLocationId: store.id, sparePartId: part.id, quantity: 5, condition: 'FAULTY' });
    const create = await api('post', '/challans').send({ type: 'DEFECTIVE_OUT', mode: 'NRGP', fromLocationId: store.id, toLocationId: van.id, lines: [{ sparePartId: part.id, quantity: 1, condition: 'FAULTY' }] });
    expect(create.status).toBe(201);
    const id = create.body.data.id;
    await api('post', `/challans/${id}/dispatch`).send({});
    const recv = await api('post', `/challans/${id}/receive`).send({});
    expect(recv.status).toBeGreaterThanOrEqual(400); // NRGP is non-returnable
    const settle = await api('post', `/challans/${id}/settle`).send({});
    expect(settle.status).toBe(200);
    expect(settle.body.data.status).toBe('SETTLED');
  });
});

d('purchase orders + goods receipt', () => {
  it('runs a PO create → submit → approve → receive and rejects excess receipt', async () => {
    const part = await freshPart();
    const create = await api('post', '/purchase-orders').send({ type: 'MANUAL', locationId: store.id, lines: [{ sparePartId: part.id, quantity: 10 }] });
    expect(create.status).toBe(201);
    const id = create.body.data.id;
    expect((await api('post', `/purchase-orders/${id}/submit`).send({})).body.data.status).toBe('SUBMITTED');
    expect((await api('post', `/purchase-orders/${id}/approve`).send({})).body.data.status).toBe('APPROVED');

    // Excess receipt (11 > 10 ordered) must be rejected.
    const excess = await api('post', `/purchase-orders/${id}/receive`).send({ lines: [{ sparePartId: part.id, quantity: 11 }] });
    expect(excess.status).toBeGreaterThanOrEqual(400);

    // Partial then full receipt.
    const partial = await api('post', `/purchase-orders/${id}/receive`).send({ lines: [{ sparePartId: part.id, quantity: 4 }] });
    expect(partial.status).toBe(200);
    const full = await api('post', `/purchase-orders/${id}/receive`).send({ lines: [{ sparePartId: part.id, quantity: 6 }] });
    expect(full.status).toBe(200);
    expect(full.body.data.status).toBe('RECEIVED');
    // Goods receipt created INWARD stock for the full 10.
    expect(await balanceFor(store.id, part.id)).toBe(10);
  });
});

d('parts master / BOM / alternate / discontinued / catalogue', () => {
  it('creates a model, attaches a BOM part and an alternate, and discontinues a part', async () => {
    const cat = await prisma.productCategory.create({ data: { code: H.uid('PC'), name: 'P2 Cat' } });
    const model = await api('post', '/parts/models').send({ code: H.uid('PM'), name: 'P2 Model', categoryId: cat.id });
    expect(model.status).toBe(201);
    const modelId = model.body.data.id;

    const main = await freshPart();
    const alt = await freshPart();
    const bom = await api('post', `/parts/models/${modelId}/bom`).send({ sparePartId: main.id, quantity: 2 });
    expect(bom.status).toBe(201);
    const bomList = await api('get', `/parts/models/${modelId}/bom`);
    expect(bomList.body.data.bom.length).toBe(1);

    const addAlt = await api('post', `/parts/${main.id}/alternates`).send({ alternatePartId: alt.id, note: 'substitute' });
    expect(addAlt.status).toBe(201);
    // self-alternate is rejected
    const selfAlt = await api('post', `/parts/${main.id}/alternates`).send({ alternatePartId: main.id });
    expect(selfAlt.status).toBeGreaterThanOrEqual(400);

    const disc = await api('post', `/parts/${alt.id}/discontinue`).send({ note: 'EOL' });
    expect(disc.status).toBe(200);
    expect(disc.body.data.isDiscontinued).toBe(true);
  });

  it('searches the catalogue', async () => {
    const res = await api('get', '/parts/catalogue').query({ pageSize: 5 });
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta?.pagination).toBeTruthy();
  });
});

d('the eight reference reports', () => {
  const keys = ['complaint-list', 'parts-used', 'engineer-attendance', 'engineer-issue', 'inward', 'msl-requests', 'part-pending'];
  it('returns JSON rows + pagination for each list report', async () => {
    for (const k of keys) {
      const res = await api('get', `/reports/${k}`).query({ pageSize: 5 });
      expect(res.status, k).toBe(200);
      expect(Array.isArray(res.body.data), k).toBe(true);
      expect(res.body.meta?.pagination, k).toBeTruthy();
    }
  });

  it('requires a location for the transaction report and then returns rows', async () => {
    const missing = await api('get', '/reports/transactions').query({ pageSize: 5 });
    expect(missing.status).toBeGreaterThanOrEqual(400);
    const ok = await api('get', '/reports/transactions').query({ locationId: store.id, pageSize: 5 });
    expect(ok.status).toBe(200);
    expect(Array.isArray(ok.body.data)).toBe(true);
  });

  it('exports a report as CSV', async () => {
    const res = await api('get', '/reports/inward').query({ format: 'csv' });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text.split('\n')[0]).toContain('Part');
  });
});

d('RBAC', () => {
  it('forbids a read-only user from moving stock', async () => {
    const u = await H.makeUser(prisma, { email: `${H.uid('ro')}@example.com` });
    const role = await H.makeRole(prisma, `ro_${H.uid('r')}`, ['inventory:read']);
    await H.assignRole(prisma, u.id, role.id);
    await H.grantScope(prisma, u.id, 'GLOBAL');
    const login = await request(app).post('/api/v1/auth/login').send({ email: u.email, password: H.TEST_PASSWORD });
    const roToken = login.body.data.accessToken;
    const part = await freshPart();
    const res = await request(app).post('/api/v1/inventory/inward').set('Authorization', `Bearer ${roToken}`).send({ toLocationId: store.id, sparePartId: part.id, quantity: 1, condition: 'FRESH' });
    expect(res.status).toBe(403);
  });
});
