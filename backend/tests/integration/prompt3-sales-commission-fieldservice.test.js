/**
 * Database-backed integration flows for the ADDITIONAL MANDATORY SCOPE:
 * Product Master, technician-led quotations & sales, commission, and the
 * field-service status workflow.
 *
 * Self-skips unless TEST_DATABASE_URL points at a DISPOSABLE test database.
 * Like the other prompt-N suites this file NEVER truncates: every test builds
 * uniquely-keyed fixtures, so it coexists with the other integration files and
 * runs even where the app role cannot reset ledger tables.
 *
 *   TEST_DATABASE_URL=postgresql://soms_app:***@localhost:5432/soms_test \
 *     npx vitest run tests/integration/prompt3-sales-commission-fieldservice.test.js
 */
import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import * as H from './helpers.js';

const d = H.HAS_DB ? describe : describe.skip;

let app;
let prisma;
let adminToken;
let techToken; // techA, SELF-scoped
let techBToken; // techB, SELF-scoped
let branch;
let techA;
let vanA;
let techB;
let customer;
let gst;
let productId;

const api = (token, method, path) => request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`);
const num = (v) => Number(v);

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: H.TEST_PASSWORD });
  return res.body.data.accessToken;
}

async function makeSalesTech() {
  const { user, technician } = await H.makeTechnician(prisma, { branchId: branch.id });
  const role = await H.makeRole(prisma, H.uid('salestech'), [
    'sales:read', 'sales:write', 'commission:read', 'product:read', 'complaint:read', 'complaint:work',
  ]);
  await H.assignRole(prisma, user.id, role.id);
  await H.grantScope(prisma, user.id, 'SELF');
  const van = await prisma.inventoryLocation.create({
    data: { code: H.uid('VAN'), name: 'Van', type: 'ENGINEER', technicianId: technician.id, branchId: branch.id },
  });
  const token = await login(user.email);
  return { user, technician, van, token };
}

async function inward(toLocationId, sparePartId, quantity) {
  const res = await api(adminToken, 'post', '/inventory/inward').send({ toLocationId, sparePartId, quantity, condition: 'FRESH' });
  expect(res.status).toBe(201);
}

async function vanBalance(locationId, sparePartId) {
  const res = await api(adminToken, 'get', `/inventory/balances`).query({ locationId });
  const rows = res.body.data?.balances ?? res.body.data ?? [];
  const row = rows.find((b) => b.sparePartId === sparePartId && b.condition === 'FRESH');
  return row ? row.quantity : 0;
}

/** Create → present → (real attachment) → accept a quotation; returns its id. */
async function acceptedQuotation(technicianId, lines) {
  const create = await api(adminToken, 'post', '/sales/quotations').send({ customerId: customer.id, technicianId, lines });
  expect(create.status).toBe(201);
  const q = create.body.data;
  const present = await api(adminToken, 'post', `/sales/quotations/${q.id}/present`).send({});
  expect(present.status).toBe(200);
  const att = await prisma.attachment.create({
    data: { entityType: 'QUOTATION', entityId: q.id, category: 'SIGNATURE', fileKey: H.uid('att') + '.png', fileName: 'sig.png', mimeType: 'image/png', sizeBytes: 100 },
  });
  const accept = await api(adminToken, 'post', `/sales/quotations/${q.id}/accept`).send({ acceptanceMethod: 'SIGNATURE', acceptanceRef: att.id });
  expect(accept.status).toBe(200);
  return q.id;
}

beforeAll(async () => {
  if (!H.HAS_DB) return;
  const { createApp } = await import('../../src/app.js');
  const pc = await import('../../src/database/prismaClient.js');
  prisma = pc.prisma;
  await pc.connectDatabase();
  app = createApp();

  const admin = await H.makeGlobalAdmin(prisma, { email: `${H.uid('p3admin')}@example.com` });
  adminToken = await login(admin.user.email);

  const org = await prisma.organization.create({ data: { code: H.uid('ORG'), name: 'P3 Org' } });
  branch = await prisma.branch.create({ data: { organizationId: org.id, code: H.uid('BR'), name: 'P3 Branch' } });

  const a = await makeSalesTech();
  techA = a; vanA = a.van; techToken = a.token;
  const b = await makeSalesTech();
  techB = b; techBToken = b.token;

  customer = await prisma.customer.create({
    data: { customerCode: H.uid('C'), fullName: 'Test Buyer', primaryPhone: '9810000777', normalizedPhone: '9810000777', status: 'ACTIVE', source: 'STAFF' },
  });
  gst = await H.makeGstConfig(prisma, { hsnCode: '8509' });

  // A sellable product via the real endpoint.
  const prod = await api(adminToken, 'post', '/products').send({
    code: H.uid('PROD'), name: 'Demo Chimney', sellable: true,
    mrp: 12000, listPrice: 10000, minSellingPrice: 8000, maxDiscountPct: 15, gstTaxConfigId: gst.id,
  });
  expect(prod.status).toBe(201);
  productId = prod.body.data.id;

  // Two active commission rules (one per item kind) — fictional test rates.
  const r1 = await api(adminToken, 'post', '/commission/rules').send({ name: H.uid('rule-prod'), basis: 'PERCENT_OF_NET', rate: 5, itemKind: 'PRODUCT' });
  expect(r1.status).toBe(201);
  await api(adminToken, 'post', `/commission/rules/${r1.body.data.id}/activate`).send({});
  const r2 = await api(adminToken, 'post', '/commission/rules').send({ name: H.uid('rule-part'), basis: 'FIXED_PER_ITEM', rate: 50, itemKind: 'SPARE_PART' });
  expect(r2.status).toBe(201);
  await api(adminToken, 'post', `/commission/rules/${r2.body.data.id}/activate`).send({});
}, 60000);

// ===========================================================================
d('product master', () => {
  it('creates a sellable product and lists it under sellableOnly', async () => {
    const list = await api(adminToken, 'get', '/products').query({ sellableOnly: 'true' });
    expect(list.status).toBe(200);
    expect(list.body.data.some((p) => p.id === productId)).toBe(true);
  });

  it('updates pricing and links/unlinks a compatible part', async () => {
    const patch = await api(adminToken, 'patch', `/products/${productId}`).send({ maxDiscountPct: 20 });
    expect(patch.status).toBe(200);
    expect(num(patch.body.data.maxDiscountPct)).toBe(20);
    // restore the 15% guard-rail the discount tests rely on
    await api(adminToken, 'patch', `/products/${productId}`).send({ maxDiscountPct: 15 });

    const part = await H.makeSparePart(prisma, { salePrice: 500 });
    const link = await api(adminToken, 'post', `/products/${productId}/parts`).send({ sparePartId: part.id, quantity: 2 });
    expect(link.status).toBe(201);
    const bomId = link.body.data.id;
    const unlink = await api(adminToken, 'delete', `/products/${productId}/parts/${bomId}`);
    expect([200, 204]).toContain(unlink.status);
  });

  it('forbids a technician (product:read only) from creating a product', async () => {
    const res = await api(techToken, 'post', '/products').send({ code: H.uid('X'), name: 'Nope', sellable: true });
    expect(res.status).toBe(403);
  });
});

d('quotation pricing + discount guard-rails', () => {
  it('prices a product line from the master with the frozen snapshot', async () => {
    const res = await api(adminToken, 'post', '/sales/quotations').send({
      customerId: customer.id, technicianId: techA.technician.id,
      lines: [{ itemKind: 'PRODUCT', productModelId: productId, quantity: 1, discountType: 'PERCENT', discountValue: 10 }],
    });
    expect(res.status).toBe(201);
    const line = res.body.data.lines[0];
    expect(num(line.unitListPrice)).toBe(10000);
    expect(num(line.unitOfferPrice)).toBe(9000);
    expect(num(line.taxAmount)).toBe(1620); // 18% of 9000
    expect(num(res.body.data.grandTotal)).toBe(10620);
  });

  it('rejects a technician discount beyond the max, but allows an authorized override', async () => {
    const body = (pct) => ({
      customerId: customer.id,
      lines: [{ itemKind: 'PRODUCT', productModelId: productId, quantity: 1, discountType: 'PERCENT', discountValue: pct }],
    });
    // technician has no sales:discount:override → 20% > 15% max → refused
    const denied = await api(techToken, 'post', '/sales/quotations').send(body(20));
    expect(denied.status).toBe(422);
    // admin has '*' (incl. override) → same 20% is allowed
    const allowed = await api(adminToken, 'post', '/sales/quotations').send({ ...body(20), technicianId: techA.technician.id });
    expect(allowed.status).toBe(201);
    expect(num(allowed.body.data.lines[0].unitOfferPrice)).toBe(8000);
  });

  it('refuses OTP acceptance (no SMS provider) and a bogus acceptance ref', async () => {
    const create = await api(adminToken, 'post', '/sales/quotations').send({
      customerId: customer.id, technicianId: techA.technician.id,
      lines: [{ itemKind: 'PRODUCT', productModelId: productId, quantity: 1 }],
    });
    const id = create.body.data.id;
    await api(adminToken, 'post', `/sales/quotations/${id}/present`).send({});
    const otp = await api(adminToken, 'post', `/sales/quotations/${id}/accept`).send({ acceptanceMethod: 'OTP', acceptanceRef: 'x' });
    expect(otp.status).toBe(503);
    const bogus = await api(adminToken, 'post', `/sales/quotations/${id}/accept`).send({ acceptanceMethod: 'SIGNATURE', acceptanceRef: 'does-not-exist' });
    expect(bogus.status).toBe(422);
  });
});

d('sale confirm: stock deduction + commission snapshot', () => {
  it('deducts spare-part stock and computes commission for each line', async () => {
    const part = await H.makeSparePart(prisma, { salePrice: 1000, minSellingPrice: 800, maxDiscountPct: 20, gstTaxConfigId: gst.id, hsnCode: '8509' });
    await inward(vanA.id, part.id, 5);
    const before = await vanBalance(vanA.id, part.id);

    const qid = await acceptedQuotation(techA.technician.id, [
      { itemKind: 'PRODUCT', productModelId: productId, quantity: 1, discountType: 'PERCENT', discountValue: 10 },
      { itemKind: 'SPARE_PART', sparePartId: part.id, quantity: 2 },
    ]);
    const sale = await api(adminToken, 'post', '/sales').send({ quotationId: qid });
    expect(sale.status).toBe(201);
    const saleId = sale.body.data.id;

    const confirm = await api(adminToken, 'post', `/sales/${saleId}/confirm`).send({});
    expect(confirm.status).toBe(200);
    expect(confirm.body.data.sale.status).toBe('CONFIRMED');

    // spare-part stock dropped by 2; product lines are not stock-tracked
    expect(await vanBalance(vanA.id, part.id)).toBe(before - 2);

    const entries = await api(adminToken, 'get', '/commission/entries').query({ saleId });
    const rows = entries.body.data;
    const total = rows.reduce((s, e) => s + num(e.amount), 0);
    // product: 5% of net 9000 = 450 ; part: 50 x 2 = 100
    expect(total).toBe(550);
    expect(rows.every((e) => e.status === 'PENDING')).toBe(true);
  });

  it('prices a warranty (no-charge) part at zero and still deducts its stock on confirm', async () => {
    const part = await H.makeSparePart(prisma, { salePrice: 600, minSellingPrice: 480, maxDiscountPct: 15, gstTaxConfigId: gst.id, hsnCode: '8509' });
    await inward(vanA.id, part.id, 5);
    const before = await vanBalance(vanA.id, part.id);

    // A direct field bill: 2 charged + 1 free-under-warranty of the same part.
    const created = await api(techToken, 'post', '/sales').send({
      customerId: customer.id,
      technicianId: techA.technician.id,
      lines: [
        { itemKind: 'SPARE_PART', sparePartId: part.id, quantity: 2 },
        { itemKind: 'SPARE_PART', sparePartId: part.id, quantity: 1, noCharge: true },
      ],
    });
    expect(created.status).toBe(201);
    const sale = created.body.data;
    const warranty = sale.lines.find((l) => num(l.lineTotal) === 0);
    const charged = sale.lines.find((l) => num(l.lineTotal) > 0);
    expect(warranty).toBeTruthy();
    expect(num(warranty.unitOfferPrice)).toBe(0);
    expect(charged).toBeTruthy();
    // The warranty line adds nothing to the bill: grand total == the charged line.
    expect(num(sale.grandTotal)).toBe(num(charged.lineTotal));

    // Capture consent, confirm → BOTH lines deduct van stock (2 charged + 1 warranty = 3).
    const att = await prisma.attachment.create({
      data: { entityType: 'SALE', entityId: sale.id, category: 'SIGNATURE', fileKey: H.uid('att') + '.png', fileName: 'sig.png', mimeType: 'image/png', sizeBytes: 100 },
    });
    const confirm = await api(adminToken, 'post', `/sales/${sale.id}/confirm`).send({ acceptanceRef: att.id });
    expect(confirm.status).toBe(200);
    expect(confirm.body.data.sale.status).toBe('CONFIRMED');
    expect(await vanBalance(vanA.id, part.id)).toBe(before - 3);
  });

  it('edits a draft bill like a cart: add and remove lines recompute, emptying cancels', async () => {
    const part = await H.makeSparePart(prisma, { salePrice: 500, minSellingPrice: 400, maxDiscountPct: 10, gstTaxConfigId: gst.id, hsnCode: '8509' });

    // Start the cart with one product line.
    const created = await api(techToken, 'post', '/sales').send({
      customerId: customer.id,
      technicianId: techA.technician.id,
      lines: [{ itemKind: 'PRODUCT', productModelId: productId, quantity: 1 }],
    });
    expect(created.status).toBe(201);
    const saleId = created.body.data.id;
    const grand0 = num(created.body.data.grandTotal);
    expect(created.body.data.lines).toHaveLength(1);

    // Add a part → two lines, total grows.
    const add = await api(techToken, 'post', `/sales/${saleId}/lines`).send({
      lines: [{ itemKind: 'SPARE_PART', sparePartId: part.id, quantity: 2 }],
    });
    expect(add.status).toBe(200);
    expect(add.body.data.lines).toHaveLength(2);
    expect(num(add.body.data.grandTotal)).toBeGreaterThan(grand0);

    // Remove the product line → only the part remains, total shrinks back.
    const prodLine = add.body.data.lines.find((l) => l.itemKind === 'PRODUCT');
    const rm = await api(techToken, 'delete', `/sales/${saleId}/lines/${prodLine.id}`);
    expect(rm.status).toBe(200);
    expect(rm.body.data.lines).toHaveLength(1);
    expect(rm.body.data.lines[0].itemKind).toBe('SPARE_PART');
    expect(num(rm.body.data.grandTotal)).toBeLessThan(num(add.body.data.grandTotal));

    // Remove the last line → the empty cart is cancelled, and can no longer be edited.
    const rm2 = await api(techToken, 'delete', `/sales/${saleId}/lines/${rm.body.data.lines[0].id}`);
    expect(rm2.status).toBe(200);
    expect(rm2.body.data.status).toBe('CANCELLED');
    const blocked = await api(techToken, 'post', `/sales/${saleId}/lines`).send({
      lines: [{ itemKind: 'PRODUCT', productModelId: productId, quantity: 1 }],
    });
    expect(blocked.status).toBe(422);
  });

  it('invoices, records payment idempotently, and hands over', async () => {
    const qid = await acceptedQuotation(techA.technician.id, [{ itemKind: 'PRODUCT', productModelId: productId, quantity: 1 }]);
    const saleId = (await api(adminToken, 'post', '/sales').send({ quotationId: qid })).body.data.id;
    await api(adminToken, 'post', `/sales/${saleId}/confirm`).send({});
    const inv = await api(adminToken, 'post', `/sales/${saleId}/invoice`).send({});
    expect(inv.status).toBe(200);
    expect(inv.body.data.invoiceNo).toBeTruthy();

    const pay1 = await api(adminToken, 'post', `/sales/${saleId}/payments`).send({ amount: 5000, method: 'CASH', reference: 'DUP-REF' });
    expect(pay1.status).toBe(201);
    const pay2 = await api(adminToken, 'post', `/sales/${saleId}/payments`).send({ amount: 5000, method: 'CASH', reference: 'DUP-REF' });
    // duplicate (saleId, reference) must not double the paid amount
    const after = await api(adminToken, 'get', `/sales/${saleId}`);
    expect(num(after.body.data.paidAmount)).toBe(5000);
    expect([200, 201, 409]).toContain(pay2.status);

    const line = after.body.data.lines[0];
    const over = await api(adminToken, 'post', `/sales/${saleId}/handovers`).send({ saleLineId: line.id, quantity: line.quantity + 5 });
    expect(over.status).toBe(422);
    const ok = await api(adminToken, 'post', `/sales/${saleId}/handovers`).send({ saleLineId: line.id, quantity: line.quantity, method: 'NONE', confirmedByName: 'Buyer' });
    expect(ok.status).toBe(201);
  });

  it('prevents overselling beyond available van stock', async () => {
    const part = await H.makeSparePart(prisma, { salePrice: 300, gstTaxConfigId: gst.id, hsnCode: '8509' });
    await inward(vanA.id, part.id, 2);
    const qid = await acceptedQuotation(techA.technician.id, [{ itemKind: 'SPARE_PART', sparePartId: part.id, quantity: 3 }]);
    const saleId = (await api(adminToken, 'post', '/sales').send({ quotationId: qid })).body.data.id;
    const confirm = await api(adminToken, 'post', `/sales/${saleId}/confirm`).send({});
    expect([409, 422]).toContain(confirm.status);
    expect(await vanBalance(vanA.id, part.id)).toBe(2); // unchanged
  });

  it('prevents a second sale from the same quotation', async () => {
    const qid = await acceptedQuotation(techA.technician.id, [{ itemKind: 'PRODUCT', productModelId: productId, quantity: 1 }]);
    const first = await api(adminToken, 'post', '/sales').send({ quotationId: qid });
    expect(first.status).toBe(201);
    const second = await api(adminToken, 'post', '/sales').send({ quotationId: qid });
    expect([409, 422]).toContain(second.status);
  });

  it('reverses commission and restocks on cancel', async () => {
    const part = await H.makeSparePart(prisma, { salePrice: 1000, gstTaxConfigId: gst.id, hsnCode: '8509' });
    await inward(vanA.id, part.id, 4);
    const before = await vanBalance(vanA.id, part.id);
    const qid = await acceptedQuotation(techA.technician.id, [{ itemKind: 'SPARE_PART', sparePartId: part.id, quantity: 2 }]);
    const saleId = (await api(adminToken, 'post', '/sales').send({ quotationId: qid })).body.data.id;
    await api(adminToken, 'post', `/sales/${saleId}/confirm`).send({});
    expect(await vanBalance(vanA.id, part.id)).toBe(before - 2);

    const cancel = await api(adminToken, 'post', `/sales/${saleId}/cancel`).send({ reason: 'test' });
    expect(cancel.status).toBe(200);
    expect(await vanBalance(vanA.id, part.id)).toBe(before); // restocked

    const entries = (await api(adminToken, 'get', '/commission/entries').query({ saleId })).body.data;
    expect(entries.some((e) => e.status === 'REVERSED')).toBe(true);
    expect(entries.some((e) => num(e.amount) < 0)).toBe(true); // a negative reversal entry
    expect(entries.reduce((s, e) => s + num(e.amount), 0)).toBe(0); // nets to zero
  });
});

d('commission + sales scope isolation', () => {
  it("a technician never sees another technician's commission or quotations", async () => {
    // techA earns commission on a confirmed sale
    const qid = await acceptedQuotation(techA.technician.id, [{ itemKind: 'PRODUCT', productModelId: productId, quantity: 1 }]);
    const saleId = (await api(adminToken, 'post', '/sales').send({ quotationId: qid })).body.data.id;
    await api(adminToken, 'post', `/sales/${saleId}/confirm`).send({});

    // techB must not see techA's entries nor quotations
    const bEntries = (await api(techBToken, 'get', '/commission/entries').query({ pageSize: 100 })).body.data;
    expect(bEntries.every((e) => e.technicianId === techB.technician.id)).toBe(true);
    expect(bEntries.some((e) => e.saleId === saleId)).toBe(false);

    const bQuotes = (await api(techBToken, 'get', '/sales/quotations').query({ pageSize: 100 })).body.data;
    expect(bQuotes.some((q) => q.id === qid)).toBe(false);
  });
});

d('field-service status workflow', () => {
  // The full guided workflow (reach verification, override, completion evidence,
  // approval, payment, feedback, final submit) is covered in
  // prompt3-guided-fieldservice-workflow.test.js. Here we only assert the two
  // backend guards that sit on the existing visit endpoints.
  it('blocks a skipped completion and gates start-work on reach verification', async () => {
    const complaint = await prisma.complaint.create({
      data: { complaintNo: H.uid('CMP'), customerId: customer.id, branchId: branch.id },
    });
    const assignment = await prisma.assignment.create({
      data: { complaintId: complaint.id, technicianId: techA.technician.id, status: 'ASSIGNED' },
    });
    await prisma.complaint.update({ where: { id: complaint.id }, data: { currentAssignmentId: assignment.id } });
    const visit = await prisma.visit.create({
      data: { complaintId: complaint.id, assignmentId: assignment.id, technicianId: techA.technician.id, visitNo: 1, status: 'SCHEDULED' },
    });

    // Jumping straight to completion (SCHEDULED -> DONE) is an invalid transition.
    const early = await api(techToken, 'post', `/complaints/visits/${visit.id}/complete-work`).send({ workNotes: 'x' });
    expect(early.status).toBe(422);

    // Reach without coordinates → LOCATION_UNAVAILABLE (never faked as verified).
    const reached = await api(techToken, 'post', `/complaints/visits/${visit.id}/reached`).send({});
    expect(reached.status).toBe(200);
    expect(reached.body.data.reachVerification).toBe('LOCATION_UNAVAILABLE');

    // Start-work is gated until the reach is verified or an admin overrides.
    const start = await api(techToken, 'post', `/complaints/visits/${visit.id}/start-work`).send({ workNotes: 'begun' });
    expect(start.status).toBe(422);
  });
});
