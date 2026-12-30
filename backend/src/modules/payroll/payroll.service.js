/**
 * Technician payroll service.
 *
 * Earnings accrue continuously in the commission ledger (commission_entries).
 * Payroll CONSOLIDATES, per technician per calendar month: fixed salary + the
 * APPROVED earnings whose earnedAt falls in the period, minus approved
 * deductions (including scheduled advance recovery). A statement moves
 * DRAFT -> APPROVED -> PAID -> LOCKED.
 *
 * generate() (re)computes a DRAFT preview without touching the ledger. lock()
 * is the authoritative step: it stamps each consolidated earning (payrollStatementId
 * + status PAID) and each applied deduction, bumps advance recovery, and freezes
 * a JSON snapshot. A LOCKED statement is never recomputed; corrections after lock
 * are made forward-only (a new period, a deduction, a reversing earning) so
 * historical payroll values stay unchanged. Nothing assumes a salary, rate,
 * target or deduction — all come from operator configuration.
 */
import { prisma } from '../../database/prismaClient.js';
import { payrollRepository as repo } from './payroll.repository.js';
import { commissionService } from '../commission/commission.service.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { toMoney, sumMoney, percentOf, Decimal } from '../../lib/money.js';
import { isGlobal } from '../../lib/scope.js';
import { NotFoundError, RuleViolationError, ForbiddenError, ErrorCodes } from '../../lib/errors.js';

const DEFAULT_TARGET_CATEGORIES = ['PRODUCT_COMMISSION', 'SPARE_PARTS_COMMISSION', 'SERVICE_COMMISSION', 'AMC_COMMISSION'];

function periodRange(year, month) {
  const from = new Date(Date.UTC(year, month - 1, 1));
  const to = new Date(Date.UTC(month === 12 ? year + 1 : year, month === 12 ? 0 : month, 1));
  return { from, to };
}
function periodKey(year, month) {
  return `${year}${String(month).padStart(2, '0')}`;
}
function validPeriod(year, month) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new RuleViolationError('A valid payroll year is required');
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new RuleViolationError('A valid payroll month (1-12) is required');
}

export const payrollService = {
  // ===== Technician scope (self-service reads) ===============================
  async _visibleTechnicianIds(user) {
    return commissionService._visibleTechnicianIds(user);
  },
  async _assertCanSeeTechnician(user, technicianId) {
    const visible = await this._visibleTechnicianIds(user);
    if (visible !== null && !visible.includes(technicianId)) {
      throw new ForbiddenError('That technician is outside your access scope', ErrorCodes.OUT_OF_SCOPE);
    }
  },

  // ===== Fixed monthly salary ================================================
  async setSalary(actor, user, input) {
    const tech = await repo.technicianById(input.technicianId);
    if (!tech) throw new NotFoundError('Technician');
    const amount = toMoney(input.monthlyAmount);
    if (new Decimal(amount).lt(0)) throw new RuleViolationError('Monthly salary cannot be negative');
    const effectiveFrom = input.effectiveFrom ? new Date(input.effectiveFrom) : new Date();
    return prisma.$transaction(async (tx) => {
      const open = await repo.openSalary(input.technicianId, tx);
      if (open) await repo.closeSalary(open.id, effectiveFrom, tx);
      const created = await repo.createSalary(
        { technicianId: input.technicianId, monthlyAmount: amount, effectiveFrom, note: input.note ?? null, createdByUserId: user.id },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'payroll.salary.set', module: 'payroll', entityType: 'TechnicianSalaryStructure', entityId: created.id, afterData: { technicianId: input.technicianId, monthlyAmount: amount } });
      return created;
    });
  },
  async listSalary(user, technicianId) {
    await this._assertCanSeeTechnician(user, technicianId);
    return repo.listSalary(technicianId);
  },

  // ===== Advances ============================================================
  async createAdvance(actor, user, input) {
    const tech = await repo.technicianById(input.technicianId);
    if (!tech) throw new NotFoundError('Technician');
    const amount = toMoney(input.amount);
    if (new Decimal(amount).lte(0)) throw new RuleViolationError('An advance amount must be greater than zero');
    return prisma.$transaction(async (tx) => {
      const advanceNo = await nextCode(tx, 'ADV', { defaultPrefix: 'ADV', defaultPattern: '{prefix}{yy}{seq:5}' });
      const created = await repo.createAdvance(
        {
          advanceNo, technicianId: input.technicianId, amount,
          perPeriodAmount: input.perPeriodAmount != null ? toMoney(input.perPeriodAmount) : null,
          reason: input.reason ?? null, status: 'OUTSTANDING',
          approvedByUserId: user.id, createdByUserId: user.id,
          advancedAt: input.advancedAt ? new Date(input.advancedAt) : new Date(),
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'payroll.advance.create', module: 'payroll', entityType: 'TechnicianAdvance', entityId: created.id, afterData: { technicianId: input.technicianId, amount } });
      return created;
    });
  },
  async cancelAdvance(actor, id) {
    const adv = await repo.findAdvance(id);
    if (!adv) throw new NotFoundError('Advance');
    if (new Decimal(adv.recoveredAmount).gt(0)) throw new RuleViolationError('An advance with recoveries cannot be cancelled');
    if (adv.status !== 'OUTSTANDING') throw new RuleViolationError(`Advance is ${adv.status}`);
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateAdvance(id, { status: 'CANCELLED' }, tx);
      await writeAudit(tx, { ...actor, action: 'payroll.advance.cancel', module: 'payroll', entityType: 'TechnicianAdvance', entityId: id });
      return updated;
    });
  },
  async listAdvances(user, query) {
    const paging = resolvePaging(query, ['advancedAt', 'amount', 'status'], 'advancedAt');
    const where = {};
    if (query.status) where.status = query.status;
    if (query.technicianId) { await this._assertCanSeeTechnician(user, query.technicianId); where.technicianId = query.technicianId; }
    else { const v = await this._visibleTechnicianIds(user); if (v !== null) where.technicianId = { in: v.length ? v : ['__none__'] }; }
    const { rows, total } = await repo.listAdvances({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  // ===== Deductions ==========================================================
  async createDeduction(actor, user, input) {
    const tech = await repo.technicianById(input.technicianId);
    if (!tech) throw new NotFoundError('Technician');
    const amount = toMoney(input.amount);
    if (new Decimal(amount).lte(0)) throw new RuleViolationError('A deduction amount must be greater than zero');
    if (input.advanceId) {
      const adv = await repo.findAdvance(input.advanceId);
      if (!adv) throw new NotFoundError('Advance');
      if (adv.technicianId !== input.technicianId) throw new RuleViolationError('Advance belongs to a different technician');
    }
    return prisma.$transaction(async (tx) => {
      const created = await repo.createDeduction(
        {
          technicianId: input.technicianId, advanceId: input.advanceId ?? null,
          category: input.category, amount, reason: input.reason ?? null,
          periodYear: input.periodYear ?? null, periodMonth: input.periodMonth ?? null,
          status: 'PENDING', approvedByUserId: user.id, createdByUserId: user.id,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'payroll.deduction.create', module: 'payroll', entityType: 'TechnicianDeduction', entityId: created.id, afterData: { technicianId: input.technicianId, amount, category: input.category } });
      return created;
    });
  },
  async cancelDeduction(actor, id) {
    const d = await repo.findDeduction(id);
    if (!d) throw new NotFoundError('Deduction');
    if (d.status !== 'PENDING') throw new RuleViolationError(`A ${d.status} deduction cannot be cancelled`);
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateDeduction(id, { status: 'CANCELLED' }, tx);
      await writeAudit(tx, { ...actor, action: 'payroll.deduction.cancel', module: 'payroll', entityType: 'TechnicianDeduction', entityId: id });
      return updated;
    });
  },
  async listDeductions(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'amount', 'status'], 'createdAt');
    const where = {};
    if (query.status) where.status = query.status;
    if (query.technicianId) { await this._assertCanSeeTechnician(user, query.technicianId); where.technicianId = query.technicianId; }
    else { const v = await this._visibleTechnicianIds(user); if (v !== null) where.technicianId = { in: v.length ? v : ['__none__'] }; }
    const { rows, total } = await repo.listDeductions({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  // ===== Sales-incentive targets + run =======================================
  async createTarget(actor, user, input) {
    if (input.basis !== 'FIXED_PER_ITEM' && new Decimal(input.rate).lte(0)) {
      throw new RuleViolationError('A percentage incentive rate must be greater than zero');
    }
    return prisma.$transaction(async (tx) => {
      const created = await repo.createTarget(
        {
          name: input.name, technicianId: input.technicianId ?? null,
          targetAmount: toMoney(input.targetAmount), basis: input.basis, rate: toMoney(input.rate),
          eligibleCategories: input.eligibleCategories ?? null, isActive: false,
          effectiveFrom: input.effectiveFrom ? new Date(input.effectiveFrom) : new Date(),
          effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : null, createdByUserId: user.id,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'payroll.target.create', module: 'payroll', entityType: 'SalesIncentiveTarget', entityId: created.id, afterData: { name: created.name, targetAmount: created.targetAmount } });
      return created;
    });
  },
  async setTargetActive(actor, id, isActive) {
    const t = await repo.findTarget(id);
    if (!t) throw new NotFoundError('Incentive target');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateTarget(id, { isActive }, tx);
      await writeAudit(tx, { ...actor, action: `payroll.target.${isActive ? 'activate' : 'deactivate'}`, module: 'payroll', entityType: 'SalesIncentiveTarget', entityId: id });
      return updated;
    });
  },
  async listTargets(query) {
    const paging = resolvePaging(query, ['createdAt', 'name', 'targetAmount'], 'createdAt');
    const where = {};
    if (query.activeOnly === true || query.activeOnly === 'true') where.isActive = true;
    if (query.technicianId) where.technicianId = query.technicianId;
    const { rows, total } = await repo.listTargets({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  /** Evaluate every active target for a period and generate MONTHLY_INCENTIVE earnings. */
  async runIncentives(actor, user, { year, month }) {
    validPeriod(year, month);
    const { from, to } = periodRange(year, month);
    const key = periodKey(year, month);
    const targets = await repo.activeTargets();
    const effective = targets.filter((t) => {
      const ef = t.effectiveFrom ? new Date(t.effectiveFrom) : null;
      const et = t.effectiveTo ? new Date(t.effectiveTo) : null;
      return (!ef || ef < to) && (!et || et >= from);
    });
    const results = [];
    await prisma.$transaction(async (tx) => {
      const techs = await repo.activeTechnicians(tx);
      for (const t of effective) {
        const categories = Array.isArray(t.eligibleCategories) && t.eligibleCategories.length ? t.eligibleCategories : DEFAULT_TARGET_CATEGORIES;
        const scope = t.technicianId ? techs.filter((x) => x.id === t.technicianId) : techs;
        for (const tech of scope) {
          const qualifying = await commissionService.repoSumEligible({ technicianId: tech.id, from, to, categories }, tx);
          const met = new Decimal(qualifying).gte(new Decimal(t.targetAmount));
          if (!met) { results.push({ targetId: t.id, technicianId: tech.id, qualifying: toMoney(qualifying), achieved: false }); continue; }
          const amount = t.basis === 'FIXED_PER_ITEM' ? toMoney(t.rate) : percentOf(qualifying, new Decimal(t.rate));
          if (new Decimal(amount).lte(0)) { results.push({ targetId: t.id, technicianId: tech.id, qualifying: toMoney(qualifying), achieved: true, amount: toMoney(0), skipped: 'ZERO_AMOUNT' }); continue; }
          const { entry, created } = await commissionService.recordIncentiveEarning(tx, actor, {
            technicianId: tech.id, targetId: t.id, amount, periodKey: key, earnedAt: new Date(Date.UTC(year, month - 1, 28)),
          });
          results.push({ targetId: t.id, technicianId: tech.id, qualifying: toMoney(qualifying), achieved: true, amount: toMoney(amount), earningId: entry.id, created });
        }
      }
      await writeAudit(tx, { ...actor, action: 'payroll.incentive.run', module: 'payroll', entityType: 'PayrollPeriod', entityId: `${year}-${month}`, afterData: { targets: effective.length, generated: results.filter((r) => r.created).length } });
    });
    return { period: { year, month }, results };
  },

  // ===== Monthly statement lifecycle =========================================
  async generate(actor, user, { year, month }) {
    validPeriod(year, month);
    const { from, to } = periodRange(year, month);
    const period = await repo.ensurePeriod(year, month);
    if (period.status === 'LOCKED') throw new RuleViolationError('This payroll period is locked');
    const techs = await repo.activeTechnicians();
    const statements = [];
    for (const tech of techs) {
      const existing = await repo.findStatementForTech({ payrollPeriodId: period.id, technicianId: tech.id });
      if (existing && ['PAID', 'LOCKED'].includes(existing.status)) { statements.push(existing); continue; }
      const stmt = await prisma.$transaction(async (tx) => {
        // Scheduled advance recovery: raise one recovery deduction per outstanding
        // advance per period (once), capped at the remaining balance.
        const advances = await repo.outstandingAdvances(tech.id, tx);
        for (const adv of advances) {
          if (!adv.perPeriodAmount || new Decimal(adv.perPeriodAmount).lte(0)) continue;
          const dup = await repo.existingRecoveryForPeriod({ advanceId: adv.id, year, month }, tx);
          if (dup) continue;
          const remaining = new Decimal(adv.amount).minus(new Decimal(adv.recoveredAmount));
          if (remaining.lte(0)) continue;
          const take = Decimal.min(new Decimal(adv.perPeriodAmount), remaining);
          await repo.createDeduction(
            { technicianId: tech.id, advanceId: adv.id, category: 'ADVANCE_RECOVERY', amount: toMoney(take), reason: `Advance ${adv.advanceNo} scheduled recovery`, periodYear: year, periodMonth: month, status: 'PENDING', createdByUserId: user.id },
            tx,
          );
        }
        const salary = await repo.currentSalary(tech.id, from, tx);
        const fixedSalary = salary ? toMoney(salary.monthlyAmount) : toMoney(0);
        const earnings = await commissionService.repoEarningsInRange({ technicianId: tech.id, from, to, statuses: ['APPROVED'], onlyUnconsolidated: true }, tx);
        const earningsTotal = sumMoney(earnings.map((e) => e.amount));
        const deductions = await repo.pendingDeductionsForPeriod({ technicianId: tech.id, year, month }, tx);
        const deductionTotal = sumMoney(deductions.map((d) => d.amount));
        const grossAmount = toMoney(new Decimal(fixedSalary).plus(new Decimal(earningsTotal)));
        const netAmount = toMoney(new Decimal(grossAmount).minus(new Decimal(deductionTotal)));
        if (existing) {
          const updated = await repo.updateStatement(existing.id, { fixedSalary, earningsTotal, grossAmount, deductionTotal, netAmount, status: 'DRAFT' }, tx);
          await writeAudit(tx, { ...actor, action: 'payroll.statement.regenerate', module: 'payroll', entityType: 'TechnicianPayrollStatement', entityId: existing.id });
          return updated;
        }
        const statementNo = await nextCode(tx, 'TPS', { defaultPrefix: 'TPS', defaultPattern: '{prefix}{yy}{seq:5}' });
        const created = await repo.createStatement(
          { statementNo, payrollPeriodId: period.id, technicianId: tech.id, fixedSalary, earningsTotal, grossAmount, deductionTotal, netAmount, status: 'DRAFT', createdByUserId: user.id },
          tx,
        );
        await writeAudit(tx, { ...actor, action: 'payroll.statement.generate', module: 'payroll', entityType: 'TechnicianPayrollStatement', entityId: created.id, afterData: { technicianId: tech.id, net: netAmount } });
        return created;
      });
      statements.push(stmt);
    }
    return { period, statements };
  },

  async approve(actor, user, id) {
    const s = await repo.findStatement(id);
    if (!s) throw new NotFoundError('Payroll statement');
    if (s.status !== 'DRAFT') throw new RuleViolationError(`Only a DRAFT statement can be approved (is ${s.status})`);
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateStatement(id, { status: 'APPROVED', approvedByUserId: user.id, approvedAt: new Date() }, tx);
      await writeAudit(tx, { ...actor, action: 'payroll.statement.approve', module: 'payroll', entityType: 'TechnicianPayrollStatement', entityId: id });
      return updated;
    });
  },

  async pay(actor, id, { reference } = {}) {
    const s = await repo.findStatement(id);
    if (!s) throw new NotFoundError('Payroll statement');
    if (s.status !== 'APPROVED') throw new RuleViolationError(`Only an APPROVED statement can be paid (is ${s.status})`);
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateStatement(id, { status: 'PAID', paidAt: new Date(), paymentReference: reference ?? null }, tx);
      await writeAudit(tx, { ...actor, action: 'payroll.statement.pay', module: 'payroll', entityType: 'TechnicianPayrollStatement', entityId: id, afterData: { reference: reference ?? null } });
      return updated;
    });
  },

  /** Freeze the statement: consolidate earnings + deductions and snapshot. Irreversible. */
  async lock(actor, id) {
    const s = await repo.findStatement(id);
    if (!s) throw new NotFoundError('Payroll statement');
    if (s.status !== 'PAID') throw new RuleViolationError(`Only a PAID statement can be locked (is ${s.status})`);
    const period = await prisma.payrollPeriod.findUnique({ where: { id: s.payrollPeriodId } });
    const { from, to } = periodRange(period.year, period.month);
    return prisma.$transaction(async (tx) => {
      // Re-derive the exact set being frozen (authoritative over the DRAFT preview).
      const earnings = await commissionService.repoEarningsInRange({ technicianId: s.technicianId, from, to, statuses: ['APPROVED'], onlyUnconsolidated: true }, tx);
      const deductions = await repo.pendingDeductionsForPeriod({ technicianId: s.technicianId, year: period.year, month: period.month }, tx);
      const paidAt = new Date();

      // Stamp earnings: link to this statement + mark PAID (settled).
      await commissionService.consolidateEarnings(tx, earnings.map((e) => e.id), { payrollStatementId: s.id, paidAt });

      // Apply deductions: mark APPLIED + link; bump advance recovery / close advance.
      for (const d of deductions) {
        await repo.updateDeduction(d.id, { status: 'APPLIED', payrollStatementId: s.id }, tx);
        if (d.advanceId) {
          const adv = await repo.findAdvance(d.advanceId, tx);
          if (adv) {
            const recovered = toMoney(new Decimal(adv.recoveredAmount).plus(new Decimal(d.amount)));
            const cleared = new Decimal(recovered).gte(new Decimal(adv.amount));
            await repo.updateAdvance(adv.id, { recoveredAmount: recovered, ...(cleared ? { status: 'CLEARED' } : {}) }, tx);
          }
        }
      }

      const fixedSalary = toMoney(s.fixedSalary);
      const earningsTotal = sumMoney(earnings.map((e) => e.amount));
      const deductionTotal = sumMoney(deductions.map((d) => d.amount));
      const grossAmount = toMoney(new Decimal(fixedSalary).plus(new Decimal(earningsTotal)));
      const netAmount = toMoney(new Decimal(grossAmount).minus(new Decimal(deductionTotal)));
      const snapshot = {
        period: { year: period.year, month: period.month },
        fixedSalary,
        earnings: earnings.map((e) => ({ id: e.id, category: e.category, amount: toMoney(e.amount), earnedAt: e.earnedAt })),
        deductions: deductions.map((d) => ({ id: d.id, category: d.category, amount: toMoney(d.amount), advanceId: d.advanceId })),
        totals: { earningsTotal, deductionTotal, grossAmount, netAmount },
        lockedAt: paidAt,
      };
      const updated = await repo.updateStatement(id, { status: 'LOCKED', lockedAt: paidAt, fixedSalary, earningsTotal, grossAmount, deductionTotal, netAmount, snapshot }, tx);
      await writeAudit(tx, { ...actor, action: 'payroll.statement.lock', module: 'payroll', entityType: 'TechnicianPayrollStatement', entityId: id, afterData: { earnings: earnings.length, deductions: deductions.length, net: netAmount } });
      return updated;
    });
  },

  /** Audited reopen (never from LOCKED — locked history is immutable). */
  async reopen(actor, id, { reason } = {}) {
    const s = await repo.findStatement(id);
    if (!s) throw new NotFoundError('Payroll statement');
    if (s.status === 'LOCKED') throw new RuleViolationError('A locked statement cannot be reopened');
    if (s.status === 'DRAFT') return s;
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateStatement(id, { status: 'DRAFT', approvedByUserId: null, approvedAt: null, paidAt: null, paymentReference: null, reopenReason: reason ?? null }, tx);
      await writeAudit(tx, { ...actor, action: 'payroll.statement.reopen', module: 'payroll', entityType: 'TechnicianPayrollStatement', entityId: id, afterData: { reason: reason ?? null } });
      return updated;
    });
  },

  // ===== Views ===============================================================
  async listStatements(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'netAmount', 'status'], 'createdAt');
    const where = {};
    if (query.status) where.status = query.status;
    if (query.year || query.month) {
      const period = query.year && query.month ? await repo.findPeriod(Number(query.year), Number(query.month)) : null;
      where.payrollPeriodId = period ? period.id : '__none__';
    }
    if (query.technicianId) { await this._assertCanSeeTechnician(user, query.technicianId); where.technicianId = query.technicianId; }
    else { const v = await this._visibleTechnicianIds(user); if (v !== null) where.technicianId = { in: v.length ? v : ['__none__'] }; }
    const { rows, total } = await repo.listStatements({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async getStatement(user, id) {
    const s = await repo.findStatement(id);
    if (!s) throw new NotFoundError('Payroll statement');
    await this._assertCanSeeTechnician(user, s.technicianId);
    if (s.status === 'LOCKED' && s.snapshot) return { statement: s, breakdown: s.snapshot };
    // Live preview for not-yet-locked statements.
    const period = await prisma.payrollPeriod.findUnique({ where: { id: s.payrollPeriodId } });
    const { from, to } = periodRange(period.year, period.month);
    const earnings = await commissionService.repoEarningsInRange({ technicianId: s.technicianId, from, to, statuses: ['APPROVED'], onlyUnconsolidated: true });
    const deductions = await repo.pendingDeductionsForPeriod({ technicianId: s.technicianId, year: period.year, month: period.month });
    return {
      statement: s,
      breakdown: {
        period: { year: period.year, month: period.month },
        fixedSalary: toMoney(s.fixedSalary),
        earnings: earnings.map((e) => ({ id: e.id, category: e.category, amount: toMoney(e.amount), earnedAt: e.earnedAt })),
        deductions: deductions.map((d) => ({ id: d.id, category: d.category, amount: toMoney(d.amount), advanceId: d.advanceId })),
      },
    };
  },

  listPeriods() {
    return repo.listPeriods();
  },
};

export default payrollService;
