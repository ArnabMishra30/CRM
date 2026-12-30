/**
 * Technician earnings + monthly payroll integration flow (additional Prompt 3 scope).
 *
 * Self-skips unless TEST_DATABASE_URL points at a DISPOSABLE test database (see
 * flows.test.js header). Exercises, against real PostgreSQL + the real services:
 *   - SERVICE / AMC / FEEDBACK commission generation + idempotency
 *   - admin manual bonus
 *   - monthly payroll consolidation lifecycle (generate → approve → pay → lock)
 *   - earning settlement + immutable locked snapshot (not recomputed)
 *   - salary advance scheduled recovery as a deduction
 *   - achievement-based monthly incentive run + idempotency
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as H from './helpers.js';

const d = H.HAS_DB ? describe : describe.skip;

const Y = 2026;
const M = 6;
const NOW = new Date(Date.UTC(Y, M - 1, 15));

let prisma;
let commissionService;
let payrollService;
let actor;
let user; // global admin auth context
let tech; // the technician under test

const inTx = (fn) => prisma.$transaction(fn);
const num = (v) => Number(v);

d('technician earnings + payroll', () => {
  beforeAll(async () => {
    const pc = await import('../../src/database/prismaClient.js');
    prisma = pc.prisma;
    await pc.connectDatabase();
    ({ commissionService } = await import('../../src/modules/commission/commission.service.js'));
    ({ payrollService } = await import('../../src/modules/payroll/payroll.service.js'));
    await H.resetDatabase();
    const admin = await H.makeGlobalAdmin(prisma);
    actor = H.actorFor(admin.user);
    user = admin.ctx;
    const t = await H.makeTechnician(prisma, {});
    tech = t.technician;
  }, 30000);

  afterAll(async () => {
    await H.disposeOwner();
  });

  async function createActiveRule(input) {
    // Effective from the start of the test year so the rule covers NOW.
    const rule = await commissionService.createRule(actor, user, { effectiveFrom: new Date(Date.UTC(Y, 0, 1)), ...input });
    return commissionService.activateRule(actor, rule.id);
  }

  it('generates SERVICE commission for a verified job, once (idempotent)', async () => {
    await createActiveRule({ name: 'svc-10pct', ruleType: 'SERVICE', basis: 'PERCENT_OF_SELLING', rate: 10 });
    const complaint = { id: 'cmp_svc_1', serviceCharge: '1000.00', serviceChargeGstPct: '18.00', serviceChargeGstInclusive: false, serviceCategoryId: null };
    const r1 = await inTx((tx) => commissionService.computeForServiceJob(tx, actor, { complaint, technicianId: tech.id, now: NOW }));
    expect(r1.created).toBe(true);
    expect(r1.entry.category).toBe('SERVICE_COMMISSION');
    expect(num(r1.entry.amount)).toBe(100); // 10% of 1000 (selling)
    // Replay (e.g. a re-run verify) must not create a second earning.
    const r2 = await inTx((tx) => commissionService.computeForServiceJob(tx, actor, { complaint, technicianId: tech.id, now: NOW }));
    expect(r2.created).toBe(false);
    const count = await prisma.commissionEntry.count({ where: { technicianId: tech.id, category: 'SERVICE_COMMISSION' } });
    expect(count).toBe(1);
  });

  it('generates AMC commission only for a technician seller, once', async () => {
    const plan = await H.makeAmcPlan(prisma, { price: '2000.00' });
    await createActiveRule({ name: 'amc-flat', ruleType: 'AMC', basis: 'FIXED_PER_ITEM', rate: 150 });
    const contract = { id: 'amc_1', amcPlanId: plan.id, price: '2000.00' };
    const r1 = await inTx((tx) => commissionService.computeForAmc(tx, actor, { contract, technicianId: tech.id, isRenewal: false, now: NOW }));
    expect(r1.created).toBe(true);
    expect(num(r1.entry.amount)).toBe(150);
    expect(r1.entry.category).toBe('AMC_COMMISSION');
    // No technician -> nothing earned (dealer/office seller).
    const none = await inTx((tx) => commissionService.computeForAmc(tx, actor, { contract, technicianId: null, now: NOW }));
    expect(none.entry).toBeNull();
    const r2 = await inTx((tx) => commissionService.computeForAmc(tx, actor, { contract, technicianId: tech.id, now: NOW }));
    expect(r2.created).toBe(false);
  });

  it('awards a feedback incentive only at/above the configured rating', async () => {
    await createActiveRule({ name: 'fb-min4', ruleType: 'FEEDBACK', basis: 'FIXED_PER_ITEM', rate: 50, minRating: 4 });
    const below = await inTx((tx) => commissionService.computeFeedbackIncentive(tx, actor, { complaintId: 'cmp_fb_low', technicianId: tech.id, rating: 3, now: NOW }));
    expect(below.entry).toBeNull();
    const ok = await inTx((tx) => commissionService.computeFeedbackIncentive(tx, actor, { complaintId: 'cmp_fb_hi', technicianId: tech.id, rating: 5, now: NOW }));
    expect(ok.created).toBe(true);
    expect(num(ok.entry.amount)).toBe(50);
    expect(ok.entry.category).toBe('CUSTOMER_FEEDBACK_INCENTIVE');
  });

  it('records an admin manual performance bonus', async () => {
    const bonus = await commissionService.createManualEarning(actor, user, { technicianId: tech.id, category: 'PERFORMANCE_BONUS', amount: 500, reason: 'Great month', earnedAt: NOW });
    expect(num(bonus.amount)).toBe(500);
    expect(bonus.category).toBe('PERFORMANCE_BONUS');
    expect(bonus.status).toBe('PENDING');
  });

  it('consolidates a monthly payroll statement and freezes it at lock', async () => {
    // Fixed salary effective for the period.
    await payrollService.setSalary(actor, user, { technicianId: tech.id, monthlyAmount: 20000, effectiveFrom: new Date(Date.UTC(Y, M - 1, 1)) });
    // Approve every pending positive earning so it is payable this period.
    const pending = await prisma.commissionEntry.findMany({ where: { technicianId: tech.id, status: 'PENDING' } });
    for (const e of pending) await commissionService.approve(actor, user, e.id);
    const approvedTotal = pending.reduce((s, e) => s + num(e.amount), 0); // 100+150+50+500 = 800

    const gen = await payrollService.generate(actor, user, { year: Y, month: M });
    const stmt = gen.statements.find((s) => s.technicianId === tech.id);
    expect(stmt).toBeTruthy();
    expect(num(stmt.fixedSalary)).toBe(20000);
    expect(num(stmt.earningsTotal)).toBe(approvedTotal);
    expect(num(stmt.grossAmount)).toBe(20000 + approvedTotal);
    expect(num(stmt.netAmount)).toBe(20000 + approvedTotal);

    const approved = await payrollService.approve(actor, user, stmt.id);
    expect(approved.status).toBe('APPROVED');
    const paid = await payrollService.pay(actor, stmt.id, { reference: 'NEFT-TEST-1' });
    expect(paid.status).toBe('PAID');
    const locked = await payrollService.lock(actor, stmt.id);
    expect(locked.status).toBe('LOCKED');
    expect(locked.snapshot).toBeTruthy();
    expect(locked.snapshot.earnings.length).toBe(pending.length);

    // Earnings are now settled + linked to the statement.
    const settled = await prisma.commissionEntry.findMany({ where: { technicianId: tech.id, payrollStatementId: stmt.id } });
    expect(settled.length).toBe(pending.length);
    expect(settled.every((e) => e.status === 'PAID')).toBe(true);

    // A locked period is not recomputed: re-generate leaves the statement intact.
    const regen = await payrollService.generate(actor, user, { year: Y, month: M });
    const same = regen.statements.find((s) => s.technicianId === tech.id);
    expect(same.status).toBe('LOCKED');
    expect(num(same.netAmount)).toBe(20000 + approvedTotal);
  });

  it('recovers a salary advance as a deduction in a later period', async () => {
    await payrollService.createAdvance(actor, user, { technicianId: tech.id, amount: 1000, perPeriodAmount: 1000, reason: 'festival advance' });
    const gen = await payrollService.generate(actor, user, { year: Y, month: M + 1 }); // next month: salary only
    const stmt = gen.statements.find((s) => s.technicianId === tech.id);
    expect(num(stmt.fixedSalary)).toBe(20000);
    expect(num(stmt.earningsTotal)).toBe(0);
    expect(num(stmt.deductionTotal)).toBe(1000); // scheduled advance recovery
    expect(num(stmt.netAmount)).toBe(19000);

    const locked = await payrollService.lock(actor, await payrollService.approve(actor, user, stmt.id).then(() => payrollService.pay(actor, stmt.id, {})).then((p) => p.id));
    expect(locked.status).toBe('LOCKED');
    const adv = await prisma.technicianAdvance.findFirst({ where: { technicianId: tech.id } });
    expect(num(adv.recoveredAmount)).toBe(1000);
    expect(adv.status).toBe('CLEARED');
  });

  it('runs an achievement-based monthly incentive, once (idempotent)', async () => {
    // Qualifying default categories in June = service 100 + amc 150 = 250.
    const t = await payrollService.createTarget(actor, user, { name: 'jun-target', targetAmount: 200, basis: 'FIXED_PER_ITEM', rate: 300, effectiveFrom: new Date(Date.UTC(Y, M - 1, 1)) });
    await payrollService.setTargetActive(actor, t.id, true);
    const run1 = await payrollService.runIncentives(actor, user, { year: Y, month: M });
    const hit1 = run1.results.find((r) => r.technicianId === tech.id && r.targetId === t.id);
    expect(hit1.achieved).toBe(true);
    expect(num(hit1.amount)).toBe(300);
    await payrollService.runIncentives(actor, user, { year: Y, month: M }); // replay
    const incentives = await prisma.commissionEntry.count({ where: { technicianId: tech.id, category: 'MONTHLY_INCENTIVE' } });
    expect(incentives).toBe(1);
  });
});
