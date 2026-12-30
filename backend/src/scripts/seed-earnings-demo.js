/**
 * DEMO data seed — Technician Earnings, Commission & Monthly Payroll.
 *
 * Layers a realistic, explorable earnings/payroll dataset on top of the base
 * demo seed (seed-demo.js). Run that first. Idempotent: every row is keyed on a
 * stable unique column (rule name+version / transactionRef / advanceNo) or a
 * find-or-create guard, so repeated runs neither duplicate nor double-count.
 *
 * Everything written here is DEMO/reference data. All rates, salaries, advances,
 * deductions and incentive targets are FICTIONAL demonstration placeholders — not
 * a real Hindware commission, salary or payroll policy. In production an authorized
 * administrator configures these through the Commission / Payroll screens. Nothing
 * here fabricates integration success or financial compliance.
 *
 * Earnings are written straight to the ledger (same as the base seed writes master
 * data) so the Commission "earnings by type" view, the technician self-service
 * dashboard and a DRAFT payroll statement are all populated for review. The real
 * runtime path (verified job -> SERVICE commission, paid AMC -> AMC commission,
 * customer feedback -> incentive) is driven by business logic, never by this file.
 *
 * Run: `npm run db:seed:earnings-demo`  (requires a reachable DATABASE_URL + the
 * base + demo seeds already applied).
 */
import { prisma, connectDatabase, disconnectDatabase } from '../database/prismaClient.js';
import { logger } from '../lib/logger.js';
import { rbacService } from '../modules/rbac/rbac.service.js';
import { payrollService } from '../modules/payroll/payroll.service.js';

const log = logger.child({ module: 'seed-earnings-demo' });

const now = new Date();
const YEAR = now.getUTCFullYear();
const MONTH = now.getUTCMonth() + 1; // 1-12, current open period
// Mid-current-month, so every earning lands in the current open payroll period
// regardless of the day the seed is run.
const earnedAt = new Date(Date.UTC(YEAR, MONTH - 1, 15, 6, 0, 0));
const yearStart = new Date(Date.UTC(YEAR, 0, 1)); // salary effective-from (Jan 1 this year)

async function main() {
  await connectDatabase();

  // ---------------------------------------------------------------------------
  // 0. Resolve the demo technicians + a GLOBAL-scope actor (manager) for the
  //    payroll statement generation. All three techs come from seed-demo.js.
  // ---------------------------------------------------------------------------
  const techByCode = {};
  for (const code of ['TECH-001', 'TECH-002', 'TECH-003']) {
    const t = await prisma.technician.findFirst({ where: { code } });
    if (t) techByCode[code] = t;
  }
  const codes = Object.keys(techByCode);
  if (codes.length === 0) {
    log.warn('no demo technicians found — run `npm run db:seed:demo` first; nothing to seed');
    return;
  }

  const mgr = await prisma.user.findUnique({ where: { email: 'manager@demo.local' } });
  const mgrCtx = mgr ? await rbacService.getAuthContext(mgr.id) : null;
  const actor = mgr
    ? { actorUserId: mgr.id, actorRole: 'manager', ip: null, userAgent: 'seed-earnings-demo', requestId: 'seed-earnings-demo' }
    : null;

  // Demo complaints for provenance links (optional — earnings still insert without).
  const cmp7 = await prisma.complaint.findUnique({ where: { complaintNo: 'CMPDEMO0007' } });
  const cmp8 = await prisma.complaint.findUnique({ where: { complaintNo: 'CMPDEMO0008' } });

  // ---------------------------------------------------------------------------
  // 1. ACTIVE commission rules for the new families (SERVICE / AMC / FEEDBACK).
  //    SALE rules already exist from seed-demo.js. Dimensions left as wildcards
  //    so each family resolves to exactly one rule (no AMBIGUOUS tie). RATES ARE
  //    FICTIONAL DEMO VALUES — not a real Hindware commission policy.
  // ---------------------------------------------------------------------------
  const ruleDefs = [
    { name: 'DEMO — Service job commission (fictional)', ruleType: 'SERVICE', basis: 'PERCENT_OF_SELLING', rate: 10, note: '10% of the service charge, demo only' },
    { name: 'DEMO — AMC sale commission (fictional)', ruleType: 'AMC', basis: 'FIXED_PER_ITEM', rate: 200, isRenewal: false, note: 'flat ₹200 per new AMC, demo only' },
    { name: 'DEMO — Customer feedback incentive (fictional)', ruleType: 'FEEDBACK', basis: 'FIXED_PER_ITEM', rate: 50, minRating: 4, note: 'flat ₹50 for a 4★+ rating, demo only' },
  ];
  for (const r of ruleDefs) {
    const ex = await prisma.commissionRule.findFirst({ where: { name: r.name, version: 1 } });
    if (!ex) {
      await prisma.commissionRule.create({
        data: {
          name: r.name, version: 1, ruleType: r.ruleType, basis: r.basis, rate: r.rate,
          isRenewal: r.isRenewal ?? null, minRating: r.minRating ?? null,
          isActive: true, effectiveFrom: yearStart, createdByUserId: mgr?.id ?? null,
        },
      });
    }
  }
  log.info('demo commission rules ensured (SERVICE / AMC / FEEDBACK, fictional rates)');

  // ---------------------------------------------------------------------------
  // 2. Monthly salary structures (fixed component). FICTIONAL demo amounts.
  //    find-or-create the open structure effective from Jan 1 this year.
  // ---------------------------------------------------------------------------
  const salaryByCode = { 'TECH-001': 18000, 'TECH-002': 16000, 'TECH-003': 15000 };
  for (const code of codes) {
    const tech = techByCode[code];
    const open = await prisma.technicianSalaryStructure.findFirst({
      where: { technicianId: tech.id, effectiveTo: null },
    });
    if (!open) {
      await prisma.technicianSalaryStructure.create({
        data: {
          technicianId: tech.id, monthlyAmount: salaryByCode[code] ?? 15000,
          effectiveFrom: yearStart, note: 'DEMO fixed monthly salary (fictional)', createdByUserId: mgr?.id ?? null,
        },
      });
    }
  }
  log.info('demo salary structures ensured (3 technicians, fictional amounts)');

  // ---------------------------------------------------------------------------
  // 3. Earnings ledger — a spread across categories so "earnings by type" and the
  //    technician dashboard show variety. Each entry is idempotent on its unique
  //    transactionRef (DEMO: prefix). Status APPROVED + unconsolidated so the
  //    DRAFT payroll statement in step 6 picks them up. Amounts are FICTIONAL.
  // ---------------------------------------------------------------------------
  const approvedAt = new Date(Date.UTC(YEAR, MONTH - 1, 16, 6, 0, 0));
  const earningDefs = [
    // TECH-001 — the busy, high-earning field tech.
    { code: 'TECH-001', ref: 'DEMO:SVC:TECH-001:1', category: 'SERVICE_COMMISSION', ruleType: 'SERVICE', sourceType: 'COMPLAINT', complaintId: cmp7?.id ?? null, basis: 'PERCENT_OF_SELLING', rate: 10, baseAmount: 5000, amount: 500, note: 'DEMO service commission — chimney repair' },
    { code: 'TECH-001', ref: 'DEMO:SVC:TECH-001:2', category: 'SERVICE_COMMISSION', ruleType: 'SERVICE', sourceType: 'COMPLAINT', complaintId: cmp8?.id ?? null, basis: 'PERCENT_OF_SELLING', rate: 10, baseAmount: 3500, amount: 350, note: 'DEMO service commission — installation' },
    { code: 'TECH-001', ref: 'DEMO:PROD:TECH-001:1', category: 'PRODUCT_COMMISSION', ruleType: 'SALE', sourceType: 'SALE_LINE', basis: 'PERCENT_OF_NET', rate: 4, baseAmount: 13990, amount: 559.6, quantity: 1, note: 'DEMO product commission — chimney sale' },
    { code: 'TECH-001', ref: 'DEMO:PART:TECH-001:1', category: 'SPARE_PARTS_COMMISSION', ruleType: 'SALE', sourceType: 'SALE_LINE', basis: 'FIXED_PER_ITEM', rate: 75, baseAmount: 0, amount: 150, quantity: 2, note: 'DEMO spare-part commission — 2 items' },
    { code: 'TECH-001', ref: 'DEMO:FB:TECH-001:1', category: 'CUSTOMER_FEEDBACK_INCENTIVE', ruleType: 'FEEDBACK', sourceType: 'JOB_FEEDBACK', complaintId: cmp8?.id ?? null, basis: 'FIXED_PER_ITEM', rate: 50, baseAmount: 0, amount: 50, note: 'DEMO feedback incentive — 5★ rating' },
    { code: 'TECH-001', ref: 'DEMO:BONUS:TECH-001:1', category: 'PERFORMANCE_BONUS', ruleType: null, sourceType: 'MANUAL', basis: 'FIXED_PER_ITEM', rate: 1000, baseAmount: 0, amount: 1000, note: 'DEMO performance bonus (manual, fictional)' },
    // TECH-002 — mid earner with an AMC sale.
    { code: 'TECH-002', ref: 'DEMO:SVC:TECH-002:1', category: 'SERVICE_COMMISSION', ruleType: 'SERVICE', sourceType: 'COMPLAINT', basis: 'PERCENT_OF_SELLING', rate: 10, baseAmount: 3500, amount: 350, note: 'DEMO service commission — water heater' },
    { code: 'TECH-002', ref: 'DEMO:AMC:TECH-002:1', category: 'AMC_COMMISSION', ruleType: 'AMC', sourceType: 'AMC_CONTRACT', basis: 'FIXED_PER_ITEM', rate: 200, baseAmount: 0, amount: 200, isRenewal: false, note: 'DEMO AMC commission — new contract' },
    { code: 'TECH-002', ref: 'DEMO:BONUS:TECH-002:1', category: 'SPECIAL_BONUS', ruleType: null, sourceType: 'MANUAL', basis: 'FIXED_PER_ITEM', rate: 500, baseAmount: 0, amount: 500, note: 'DEMO festival special bonus (manual, fictional)' },
    // TECH-003 — light earner.
    { code: 'TECH-003', ref: 'DEMO:SVC:TECH-003:1', category: 'SERVICE_COMMISSION', ruleType: 'SERVICE', sourceType: 'COMPLAINT', basis: 'PERCENT_OF_SELLING', rate: 10, baseAmount: 5000, amount: 500, note: 'DEMO service commission — faucet repair' },
  ];
  let earningsCreated = 0;
  for (const e of earningDefs) {
    const tech = techByCode[e.code];
    if (!tech) continue;
    const ex = await prisma.commissionEntry.findUnique({ where: { transactionRef: e.ref } });
    if (ex) continue;
    await prisma.commissionEntry.create({
      data: {
        technicianId: tech.id,
        category: e.category,
        ruleType: e.ruleType ?? null,
        sourceType: e.sourceType ?? null,
        sourceId: e.complaintId ?? null,
        complaintId: e.complaintId ?? null,
        quantity: e.quantity ?? null,
        isRenewal: e.isRenewal ?? null,
        transactionRef: e.ref,
        earnedAt,
        basis: e.basis,
        rate: e.rate,
        baseAmount: e.baseAmount,
        amount: e.amount,
        status: 'APPROVED',
        approvedByUserId: mgr?.id ?? null,
        approvedAt,
        notes: e.note,
      },
    });
    earningsCreated += 1;
  }
  log.info({ earningsCreated }, 'demo earnings ensured across 8 categories (all fictional)');

  // ---------------------------------------------------------------------------
  // 4. One salary advance (OUTSTANDING) for TECH-001 with a scheduled monthly
  //    recovery, so the Advances tab + payroll recovery are explorable.
  // ---------------------------------------------------------------------------
  if (techByCode['TECH-001']) {
    const advanceNo = 'ADVDEMO-001';
    const exAdv = await prisma.technicianAdvance.findUnique({ where: { advanceNo } });
    if (!exAdv) {
      await prisma.technicianAdvance.create({
        data: {
          advanceNo, technicianId: techByCode['TECH-001'].id,
          amount: 5000, recoveredAmount: 0, perPeriodAmount: 1000,
          reason: 'DEMO salary advance (fictional)', status: 'OUTSTANDING',
          approvedByUserId: mgr?.id ?? null, createdByUserId: mgr?.id ?? null,
        },
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 5. One PENDING manual deduction for TECH-002 in the current period.
  // ---------------------------------------------------------------------------
  if (techByCode['TECH-002']) {
    const reason = 'DEMO uniform cost recovery (fictional)';
    const exDed = await prisma.technicianDeduction.findFirst({
      where: { technicianId: techByCode['TECH-002'].id, reason },
    });
    if (!exDed) {
      await prisma.technicianDeduction.create({
        data: {
          technicianId: techByCode['TECH-002'].id, category: 'OTHER', amount: 300,
          reason, periodYear: YEAR, periodMonth: MONTH, status: 'PENDING',
          createdByUserId: mgr?.id ?? null,
        },
      });
    }
  }

  // An incentive target (inactive; admin runs it from the Incentives tab as a
  // demo action). FICTIONAL target + reward.
  const targetName = 'DEMO — Monthly sales target (fictional)';
  const exTarget = await prisma.salesIncentiveTarget.findFirst({ where: { name: targetName } });
  if (!exTarget) {
    await prisma.salesIncentiveTarget.create({
      data: {
        name: targetName, technicianId: null, targetAmount: 50000,
        basis: 'FIXED_PER_ITEM', rate: 1500, isActive: false,
        effectiveFrom: yearStart, createdByUserId: mgr?.id ?? null,
      },
    });
  }
  log.info('demo advance, deduction and incentive target ensured (all fictional)');

  // ---------------------------------------------------------------------------
  // 6. Generate a DRAFT payroll statement for the current period via the REAL
  //    payroll service, so the Statements tab shows a row the reviewer can walk
  //    through approve -> pay -> lock. Non-destructive: generate() recomputes a
  //    DRAFT and never stamps the ledger (only lock() does).
  // ---------------------------------------------------------------------------
  if (actor && mgrCtx) {
    try {
      const res = await payrollService.generate(actor, mgrCtx, { year: YEAR, month: MONTH });
      const count = Array.isArray(res) ? res.length : (res?.statements?.length ?? '?');
      log.info({ year: YEAR, month: MONTH, statements: count }, 'DRAFT payroll statements generated for current period');
    } catch (err) {
      log.warn({ err: err?.message }, 'payroll DRAFT generation skipped — generate it from the Payroll screen');
    }
  }

  // eslint-disable-next-line no-console
  console.log(`
============================================================
 DEMO earnings & payroll seeded (period ${YEAR}-${String(MONTH).padStart(2, '0')}).
 Technicians: ${codes.join(', ')}.
 Earnings: spread across SERVICE / PRODUCT / SPARE_PARTS / AMC /
 FEEDBACK / PERFORMANCE_BONUS / SPECIAL_BONUS categories.
 Salary structures: 3 (₹18k / ₹16k / ₹15k, fictional).
 Advance: 1 OUTSTANDING (₹5,000, ₹1,000/mo recovery) on TECH-001.
 Deduction: 1 PENDING (₹300) on TECH-002.
 Incentive target: 1 (inactive — run it from the Incentives tab).
 Payroll: DRAFT statements for the current period (approve ->
 pay -> lock from the Payroll screen).
 ALL rates, salaries, advances, deductions and targets are DEMO
 placeholders — never production values.
============================================================
`);
}

main()
  .catch((err) => {
    log.error({ err }, 'earnings demo seed failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
