/**
 * Commission service: operator-configured rules + an append-only entry ledger.
 *
 * Rules are VERSIONED by name (like the payout matrix): a new version is created
 * rather than editing an active rule, so historical entries keep their snapshot.
 * Activation refuses a rule that would be permanently ambiguous with an existing
 * active rule (identical selection dimensions + overlapping effective window).
 *
 * Entries are computed ONCE, at sale confirmation, from the single most-specific
 * active rule per line (see commission.engine). Each entry SNAPSHOTS basis, rate
 * and the base amount, so a later rule change never rewrites an earned amount.
 * Corrections are forward-only: a reversal is a NEW negative entry linked to the
 * original (reversalOfId) — entries are never edited except for their settlement
 * lifecycle (status + approval/payment metadata), which the DB also enforces.
 *
 * Nothing here assumes a rate or an amount; an unconfigured or ambiguous line
 * earns NO commission and the gap is surfaced to the caller.
 */
import { prisma } from '../../database/prismaClient.js';
import { commissionRepository as repo } from './commission.repository.js';
import { selectCommissionRule, computeCommissionAmount, DIMS_BY_TYPE } from './commission.engine.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { toMoney, multiplyMoney, Decimal } from '../../lib/money.js';
import { computeServiceCharge } from '../sales/sales.pricing.js';
import { isGlobal } from '../../lib/scope.js';
import { NotFoundError, RuleViolationError, ForbiddenError, ErrorCodes } from '../../lib/errors.js';

const EARNING_CATEGORIES = [
  'SERVICE_COMMISSION', 'PRODUCT_COMMISSION', 'SPARE_PARTS_COMMISSION', 'AMC_COMMISSION',
  'MONTHLY_INCENTIVE', 'PERFORMANCE_BONUS', 'CUSTOMER_FEEDBACK_INCENTIVE', 'SPECIAL_BONUS', 'OTHER_EARNINGS',
];
const MANUAL_CATEGORIES = ['PERFORMANCE_BONUS', 'SPECIAL_BONUS', 'OTHER_EARNINGS'];

/** Family-scoped signature: two rules only clash when same family + same dims. */
function dimsSignature(rule) {
  const type = rule.ruleType ?? 'SALE';
  const dims = DIMS_BY_TYPE[type] ?? DIMS_BY_TYPE.SALE;
  return `${type}:` + dims.map((k) => `${k}=${rule[k] ?? '*'}`).join('|');
}
function saleCategoryFor(itemKind) {
  return itemKind === 'PRODUCT' ? 'PRODUCT_COMMISSION' : 'SPARE_PARTS_COMMISSION';
}
function windowsOverlap(a, b) {
  const aFrom = new Date(a.effectiveFrom).getTime();
  const aTo = a.effectiveTo ? new Date(a.effectiveTo).getTime() : Infinity;
  const bFrom = new Date(b.effectiveFrom).getTime();
  const bTo = b.effectiveTo ? new Date(b.effectiveTo).getTime() : Infinity;
  return aFrom < bTo && bFrom < aTo;
}

export const commissionService = {
  // ===== Rules ===============================================================
  async listRules(query) {
    const paging = resolvePaging(query, ['name', 'version', 'createdAt', 'effectiveFrom'], 'createdAt');
    const where = {};
    if (query.activeOnly === true || query.activeOnly === 'true') where.isActive = true;
    if (query.basis) where.basis = query.basis;
    if (query.technicianId) where.technicianId = query.technicianId;
    if (query.search) where.name = { contains: query.search, mode: 'insensitive' };
    const { rows, total } = await repo.listRules({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async getRule(id) {
    const rule = await repo.findRuleById(id);
    if (!rule) throw new NotFoundError('Commission rule');
    return rule;
  },

  async createRule(actor, user, input) {
    if (input.basis !== 'FIXED_PER_ITEM' && new Decimal(input.rate).lte(0)) {
      throw new RuleViolationError('A percentage commission rate must be greater than zero');
    }
    const ruleType = input.ruleType ?? 'SALE';
    // Family-specific guards. We never assume a dimension; we only refuse a
    // config that the family cannot act on.
    if (ruleType === 'FEEDBACK') {
      const r = Number(input.minRating);
      if (!Number.isInteger(r) || r < 1 || r > 5) {
        throw new RuleViolationError('A feedback rule needs a minimum rating from 1 to 5');
      }
    }
    if (ruleType !== 'AMC' && (input.amcPlanId != null || input.isRenewal != null)) {
      throw new RuleViolationError('amcPlanId / isRenewal apply only to AMC rules');
    }
    if (ruleType !== 'SALE' && (input.itemKind != null || input.productModelId != null || input.sparePartId != null)) {
      throw new RuleViolationError('itemKind / product / spare-part dimensions apply only to SALE rules');
    }
    const agg = await repo.maxVersionForName(input.name);
    const version = (agg._max.version ?? 0) + 1;
    return prisma.$transaction(async (tx) => {
      const created = await repo.createRule(
        {
          name: input.name,
          version,
          ruleType,
          basis: input.basis,
          rate: input.rate,
          minAmount: input.minAmount ?? null,
          maxAmount: input.maxAmount ?? null,
          itemKind: input.itemKind ?? null,
          productModelId: input.productModelId ?? null,
          sparePartId: input.sparePartId ?? null,
          categoryId: input.categoryId ?? null,
          technicianId: input.technicianId ?? null,
          amcPlanId: input.amcPlanId ?? null,
          isRenewal: input.isRenewal ?? null,
          minRating: input.minRating ?? null,
          isActive: false, // created inactive; activate explicitly
          effectiveFrom: input.effectiveFrom ?? new Date(),
          effectiveTo: input.effectiveTo ?? null,
          createdByUserId: user.id,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'commission.rule.create', module: 'commission', entityType: 'CommissionRule', entityId: created.id, afterData: { name: created.name, version, basis: created.basis } });
      return created;
    });
  },

  async updateRule(actor, id, patch) {
    const rule = await repo.findRuleById(id);
    if (!rule) throw new NotFoundError('Commission rule');
    if (rule.isActive) throw new RuleViolationError('An active rule cannot be edited; deactivate it or create a new version');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateRule(id, patch, tx);
      await writeAudit(tx, { ...actor, action: 'commission.rule.update', module: 'commission', entityType: 'CommissionRule', entityId: id, afterData: { ...patch } });
      return updated;
    });
  },

  async activateRule(actor, id) {
    const rule = await repo.findRuleById(id);
    if (!rule) throw new NotFoundError('Commission rule');
    if (rule.isActive) return rule;
    const actives = await repo.listActiveRules();
    const sig = dimsSignature(rule);
    const clash = actives.find((r) => r.id !== id && dimsSignature(r) === sig && windowsOverlap(r, rule));
    if (clash) {
      throw new RuleViolationError('Another active rule has identical selection dimensions and an overlapping effective window; this would be ambiguous', { conflictingRuleId: clash.id });
    }
    return prisma.$transaction(async (tx) => {
      const activated = await repo.updateRule(id, { isActive: true }, tx);
      await writeAudit(tx, { ...actor, action: 'commission.rule.activate', module: 'commission', entityType: 'CommissionRule', entityId: id, afterData: { name: activated.name, version: activated.version } });
      return activated;
    });
  },

  async deactivateRule(actor, id) {
    const rule = await repo.findRuleById(id);
    if (!rule) throw new NotFoundError('Commission rule');
    if (!rule.isActive) return rule;
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateRule(id, { isActive: false }, tx);
      await writeAudit(tx, { ...actor, action: 'commission.rule.deactivate', module: 'commission', entityType: 'CommissionRule', entityId: id });
      return updated;
    });
  },

  // ===== Entry computation (called by the sale service on confirm) ===========
  /**
   * Compute and insert commission entries for a confirmed sale. Must run inside
   * the sale's transaction. Returns { entries, warnings } — warnings record
   * lines that earned nothing because no rule matched or the match was ambiguous.
   */
  async computeForSale(tx, actor, { sale, lines }) {
    const rules = await repo.listActiveRules(tx);
    const now = sale.confirmedAt ? new Date(sale.confirmedAt) : new Date();
    const entries = [];
    const warnings = [];
    for (const line of lines) {
      const ctx = {
        itemKind: line.itemKind,
        productModelId: line.productModelId ?? null,
        sparePartId: line.sparePartId ?? null,
        categoryId: line.categoryId ?? null,
        technicianId: sale.technicianId,
      };
      const sel = selectCommissionRule(rules, ctx, now, 'SALE');
      if (!sel.rule) {
        warnings.push({ saleLineId: line.id, reason: sel.reason, candidates: sel.candidates });
        continue;
      }
      const sellingAmount = multiplyMoney(line.unitListPrice, line.quantity);
      const netAmount = toMoney(line.lineSubtotal);
      const amount = computeCommissionAmount(sel.rule, { sellingAmount, netAmount, quantity: line.quantity });
      if (new Decimal(amount).lte(0)) {
        warnings.push({ saleLineId: line.id, reason: 'ZERO_AMOUNT', ruleId: sel.rule.id });
        continue;
      }
      // Idempotency: one sale earning per sale line.
      const ref = `SALE:${line.id}`;
      if (await repo.findEntryByTransactionRef(ref, tx)) continue;
      const entry = await repo.createEntry(
        {
          saleId: sale.id,
          saleLineId: line.id,
          technicianId: sale.technicianId,
          commissionRuleId: sel.rule.id,
          category: saleCategoryFor(line.itemKind),
          ruleType: 'SALE',
          sourceType: 'SALE_LINE',
          sourceId: line.id,
          productModelId: line.productModelId ?? null,
          sparePartId: line.sparePartId ?? null,
          quantity: line.quantity,
          ruleVersion: sel.rule.version,
          transactionRef: ref,
          earnedAt: now,
          basis: sel.rule.basis,
          rate: sel.rule.rate,
          baseAmount: sel.rule.basis === 'PERCENT_OF_NET' ? netAmount : sel.rule.basis === 'PERCENT_OF_SELLING' ? sellingAmount : toMoney(line.quantity),
          amount,
          status: 'PENDING',
        },
        tx,
      );
      entries.push(entry);
    }
    if (entries.length || warnings.length) {
      await writeAudit(tx, { ...actor, action: 'commission.compute', module: 'commission', entityType: 'Sale', entityId: sale.id, afterData: { entries: entries.length, warnings } });
    }
    return { entries, warnings };
  },

  /** Reverse all live entries for a sale (cancellation/refund). Must run in tx. */
  async reverseForSale(tx, actor, saleId, reason) {
    const existing = await repo.findEntriesForSale(saleId, tx);
    const reversals = [];
    for (const e of existing) {
      if (e.status === 'REVERSED' || e.amount == null || new Decimal(e.amount).lt(0)) continue; // skip reversed + reversal rows
      const already = await repo.findReversalFor(e.id, tx);
      if (already) continue;
      const wasPaid = e.status === 'PAID'; // already consolidated into a (locked) payroll statement
      const rev = await repo.createEntry(
        {
          saleId,
          saleLineId: e.saleLineId,
          technicianId: e.technicianId,
          commissionRuleId: e.commissionRuleId,
          category: e.category,
          ruleType: e.ruleType,
          sourceType: e.sourceType,
          sourceId: e.sourceId,
          productModelId: e.productModelId,
          sparePartId: e.sparePartId,
          quantity: e.quantity,
          transactionRef: `REV:${e.id}`,
          earnedAt: new Date(),
          basis: e.basis,
          rate: e.rate,
          baseAmount: e.baseAmount,
          amount: toMoney(new Decimal(e.amount).neg()),
          status: 'REVERSED',
          reversalOfId: e.id,
          notes: reason ?? 'sale reversed',
        },
        tx,
      );
      await repo.updateEntry(e.id, { status: 'REVERSED', notes: reason ?? 'sale reversed' }, tx);
      // If the original was already paid out in a locked statement, that history
      // is immutable — claw the amount back via a deduction on the next payroll
      // instead of editing the past statement.
      if (wasPaid) {
        await repo.createTechnicianDeduction(
          {
            technicianId: e.technicianId,
            category: 'COMMISSION_CLAWBACK',
            amount: toMoney(e.amount),
            reason: `Clawback: ${reason ?? 'sale reversed'} (entry ${e.id})`,
            status: 'PENDING',
            createdByUserId: actor?.actorUserId ?? null,
          },
          tx,
        );
      }
      reversals.push(rev);
    }
    if (reversals.length) {
      await writeAudit(tx, { ...actor, action: 'commission.reverse', module: 'commission', entityType: 'Sale', entityId: saleId, afterData: { reversed: reversals.length, reason: reason ?? null } });
    }
    return reversals;
  },

  // ===== Entry lifecycle & views =============================================
  /** Resolve the set of technician ids this user may see, or null for unrestricted. */
  async _visibleTechnicianIds(user) {
    if (isGlobal(user)) return null; // unrestricted
    const ids = new Set();
    const own = await repo.technicianByUserId(user.id);
    if (user.scopes?.self && own) ids.add(own.id);
    if (user.scopes?.branchIds?.size) {
      const branchTechs = await repo.technicianIdsForBranches([...user.scopes.branchIds]);
      for (const t of branchTechs) ids.add(t);
    }
    return [...ids];
  },

  async listEntries(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'amount', 'status', 'earnedAt'], 'earnedAt');
    const where = {};
    if (query.status) where.status = query.status;
    if (query.saleId) where.saleId = query.saleId;
    if (query.category) where.category = query.category;
    if (query.ruleType) where.ruleType = query.ruleType;
    if (query.complaintId) where.complaintId = query.complaintId;
    if (query.amcContractId) where.amcContractId = query.amcContractId;
    if (query.from || query.to) {
      where.earnedAt = {};
      if (query.from) where.earnedAt.gte = new Date(query.from);
      if (query.to) where.earnedAt.lt = new Date(query.to);
    }
    const visible = await this._visibleTechnicianIds(user);
    if (visible !== null) {
      // A technician/manager without global scope sees only in-scope technicians.
      if (query.technicianId && !visible.includes(query.technicianId)) {
        throw new ForbiddenError('That technician is outside your access scope', ErrorCodes.OUT_OF_SCOPE);
      }
      where.technicianId = query.technicianId ? query.technicianId : { in: visible.length ? visible : ['__none__'] };
    } else if (query.technicianId) {
      where.technicianId = query.technicianId;
    }
    const { rows, total } = await repo.listEntries({ where, skip: paging.skip, take: paging.take, orderBy: paging.orderBy });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async summary(user, query) {
    const where = {};
    if (query.technicianId) where.technicianId = query.technicianId;
    const visible = await this._visibleTechnicianIds(user);
    if (visible !== null) {
      if (query.technicianId && !visible.includes(query.technicianId)) {
        throw new ForbiddenError('That technician is outside your access scope', ErrorCodes.OUT_OF_SCOPE);
      }
      if (!query.technicianId) where.technicianId = { in: visible.length ? visible : ['__none__'] };
    }
    return repo.summary(where);
  },

  async _transition(actor, id, { from, to, data, action }) {
    const entry = await repo.findEntryById(id);
    if (!entry) throw new NotFoundError('Commission entry');
    if (new Decimal(entry.amount).lt(0)) throw new RuleViolationError('A reversal entry has no settlement lifecycle');
    if (from && !from.includes(entry.status)) {
      throw new RuleViolationError(`Commission entry is ${entry.status}; expected one of ${from.join(', ')}`);
    }
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateEntry(id, data, tx);
      await writeAudit(tx, { ...actor, action, module: 'commission', entityType: 'CommissionEntry', entityId: id, beforeData: { status: entry.status }, afterData: { status: data.status } });
      return updated;
    });
  },

  markEligible(actor, id) {
    return this._transition(actor, id, { from: ['PENDING'], to: 'ELIGIBLE', data: { status: 'ELIGIBLE' }, action: 'commission.entry.eligible' });
  },
  approve(actor, user, id) {
    return this._transition(actor, id, { from: ['PENDING', 'ELIGIBLE'], to: 'APPROVED', data: { status: 'APPROVED', approvedByUserId: user.id, approvedAt: new Date() }, action: 'commission.entry.approve' });
  },
  pay(actor, id, { reference } = {}) {
    return this._transition(actor, id, { from: ['APPROVED'], to: 'PAID', data: { status: 'PAID', paidAt: new Date(), ...(reference ? { notes: reference } : {}) }, action: 'commission.entry.pay' });
  },
  hold(actor, id, { note } = {}) {
    return this._transition(actor, id, { from: ['PENDING', 'ELIGIBLE', 'APPROVED'], to: 'HELD', data: { status: 'HELD', notes: note ?? 'held' }, action: 'commission.entry.hold' });
  },

  // ===== Non-sale earning generation =========================================
  /**
   * Idempotent earning insert. When transactionRef is already present the
   * earning was generated before (replayed verify / double webhook / retry) and
   * the existing row is returned unchanged — never a duplicate financial row.
   * Must run inside a transaction (tx) supplied by the caller.
   */
  async _insertEarning(tx, actor, data) {
    if (data.transactionRef) {
      const dup = await repo.findEntryByTransactionRef(data.transactionRef, tx);
      if (dup) return { entry: dup, created: false };
    }
    const entry = await repo.createEntry({ status: 'PENDING', ...data }, tx);
    await writeAudit(tx, {
      ...actor, action: 'commission.earning.generate', module: 'commission',
      entityType: 'CommissionEntry', entityId: entry.id,
      afterData: { category: entry.category, amount: entry.amount, ruleType: entry.ruleType, transactionRef: entry.transactionRef },
    });
    return { entry, created: true };
  },

  // --- Ledger access shared with the payroll module (keeps ledger reads/writes
  //     centralized; payroll never touches commission_entries directly) --------
  repoEarningsInRange(args, tx) {
    return repo.listEntriesForTechnicianInRange(args, tx);
  },
  repoSumEligible(args, tx) {
    return repo.sumEarningsForTechnicianInRange(args, tx);
  },
  /** Mark earnings consolidated into a locked statement: link + settle (PAID). */
  consolidateEarnings(tx, ids, { payrollStatementId, paidAt }) {
    return repo.markEntriesConsolidated(ids, { payrollStatementId, status: 'PAID', paidAt }, tx);
  },

  /**
   * Generate SERVICE commission for a verified job. Called from the complaint
   * VERIFIED transition, inside that transaction. No service charge, no matching
   * SERVICE rule, or a zero amount → nothing earned (gap surfaced in the result).
   */
  async computeForServiceJob(tx, actor, { complaint, technicianId, now = new Date() }) {
    if (!technicianId) return { entry: null, reason: 'NO_TECHNICIAN' };
    const gross = complaint.serviceCharge == null ? null : toMoney(complaint.serviceCharge);
    if (gross == null || new Decimal(gross).lte(0)) return { entry: null, reason: 'NO_SERVICE_CHARGE' };
    const rules = await repo.listActiveRules(tx);
    const ctx = { categoryId: complaint.serviceCategoryId ?? null, technicianId };
    const sel = selectCommissionRule(rules, ctx, now, 'SERVICE');
    if (!sel.rule) return { entry: null, reason: sel.reason, candidates: sel.candidates };
    const sc = computeServiceCharge({ amount: gross, gstPct: complaint.serviceChargeGstPct ?? 0, inclusive: !!complaint.serviceChargeGstInclusive });
    const sellingAmount = toMoney(gross);
    const netAmount = toMoney(sc.taxable);
    const amount = computeCommissionAmount(sel.rule, { sellingAmount, netAmount, quantity: 1 });
    if (new Decimal(amount).lte(0)) return { entry: null, reason: 'ZERO_AMOUNT', ruleId: sel.rule.id };
    return this._insertEarning(tx, actor, {
      saleId: null, technicianId, commissionRuleId: sel.rule.id,
      category: 'SERVICE_COMMISSION', ruleType: 'SERVICE', sourceType: 'COMPLAINT',
      sourceId: complaint.id, complaintId: complaint.id, quantity: 1, ruleVersion: sel.rule.version,
      transactionRef: `SVC:${complaint.id}`, earnedAt: now,
      basis: sel.rule.basis, rate: sel.rule.rate,
      baseAmount: sel.rule.basis === 'PERCENT_OF_NET' ? netAmount : sel.rule.basis === 'PERCENT_OF_SELLING' ? sellingAmount : toMoney(1),
      amount,
    });
  },

  /**
   * Generate AMC commission for a contract whose payment is confirmed. Called
   * from the AMC payment-confirm / renewal transitions, inside that transaction.
   * Only a technician seller earns; a dealer/office seller earns nothing.
   */
  async computeForAmc(tx, actor, { contract, technicianId, isRenewal = false, now = new Date() }) {
    if (!technicianId) return { entry: null, reason: 'NON_TECHNICIAN_SELLER' };
    const base = contract.price == null ? null : toMoney(contract.price);
    if (base == null || new Decimal(base).lte(0)) return { entry: null, reason: 'NO_CONTRACT_VALUE' };
    const rules = await repo.listActiveRules(tx);
    const ctx = { amcPlanId: contract.amcPlanId ?? null, isRenewal: !!isRenewal, technicianId };
    const sel = selectCommissionRule(rules, ctx, now, 'AMC');
    if (!sel.rule) return { entry: null, reason: sel.reason, candidates: sel.candidates };
    const amount = computeCommissionAmount(sel.rule, { sellingAmount: base, netAmount: base, quantity: 1 });
    if (new Decimal(amount).lte(0)) return { entry: null, reason: 'ZERO_AMOUNT', ruleId: sel.rule.id };
    return this._insertEarning(tx, actor, {
      saleId: null, technicianId, commissionRuleId: sel.rule.id,
      category: 'AMC_COMMISSION', ruleType: 'AMC', sourceType: 'AMC_CONTRACT',
      sourceId: contract.id, amcContractId: contract.id, isRenewal: !!isRenewal, quantity: 1, ruleVersion: sel.rule.version,
      transactionRef: `AMC:${contract.id}`, earnedAt: now,
      basis: sel.rule.basis, rate: sel.rule.rate, baseAmount: base, amount,
    });
  },

  /**
   * Generate a CUSTOMER_FEEDBACK_INCENTIVE when a confirmed-payment job receives
   * a rating at or above the active FEEDBACK rule's minRating. Called from the
   * public feedback-submit transaction. Below threshold / no rule → nothing.
   */
  async computeFeedbackIncentive(tx, actor, { complaintId, technicianId, rating, now = new Date() }) {
    if (!technicianId || rating == null) return { entry: null, reason: 'MISSING_CONTEXT' };
    const rules = await repo.listActiveRules(tx);
    const sel = selectCommissionRule(rules, { technicianId }, now, 'FEEDBACK');
    if (!sel.rule) return { entry: null, reason: sel.reason, candidates: sel.candidates };
    if (sel.rule.minRating != null && Number(rating) < Number(sel.rule.minRating)) {
      return { entry: null, reason: 'BELOW_RATING_THRESHOLD' };
    }
    const amount = computeCommissionAmount(sel.rule, { sellingAmount: toMoney(0), netAmount: toMoney(0), quantity: 1 });
    if (new Decimal(amount).lte(0)) return { entry: null, reason: 'ZERO_AMOUNT', ruleId: sel.rule.id };
    return this._insertEarning(tx, actor, {
      saleId: null, technicianId, commissionRuleId: sel.rule.id,
      category: 'CUSTOMER_FEEDBACK_INCENTIVE', ruleType: 'FEEDBACK', sourceType: 'JOB_FEEDBACK',
      sourceId: complaintId, complaintId, quantity: 1, ruleVersion: sel.rule.version,
      transactionRef: `FB:${complaintId}`, earnedAt: now,
      basis: sel.rule.basis, rate: sel.rule.rate, baseAmount: toMoney(amount), amount,
    });
  },

  /**
   * Record an achievement-based MONTHLY_INCENTIVE earning (called by the payroll
   * module's incentive run). Idempotent per (target, technician, period).
   */
  recordIncentiveEarning(tx, actor, { technicianId, targetId, amount, periodKey, ruleVersion = null, earnedAt = new Date() }) {
    return this._insertEarning(tx, actor, {
      saleId: null, technicianId, commissionRuleId: null,
      category: 'MONTHLY_INCENTIVE', ruleType: null, sourceType: 'INCENTIVE_RUN',
      sourceId: targetId, quantity: 1, ruleVersion,
      transactionRef: `INC:${targetId}:${technicianId}:${periodKey}`, earnedAt,
      basis: 'FIXED_PER_ITEM', rate: toMoney(amount), baseAmount: toMoney(amount), amount: toMoney(amount),
    });
  },

  /** Admin-created manual earning (performance / special bonus / other). */
  async createManualEarning(actor, user, input) {
    if (!MANUAL_CATEGORIES.includes(input.category)) {
      throw new RuleViolationError(`Manual earnings must be one of: ${MANUAL_CATEGORIES.join(', ')}`);
    }
    const amount = toMoney(input.amount);
    if (new Decimal(amount).lte(0)) throw new RuleViolationError('A bonus amount must be greater than zero');
    const tech = await prisma.technician.findUnique({ where: { id: input.technicianId }, select: { id: true } });
    if (!tech) throw new NotFoundError('Technician');
    return prisma.$transaction(async (tx) => {
      const { entry } = await this._insertEarning(tx, actor, {
        saleId: null, technicianId: input.technicianId, commissionRuleId: null,
        category: input.category, ruleType: null, sourceType: 'MANUAL',
        quantity: 1, earnedAt: input.earnedAt ?? new Date(),
        basis: 'FIXED_PER_ITEM', rate: amount, baseAmount: amount, amount,
        notes: input.reason ?? null,
      });
      return entry;
    });
  },

  /** Technician earnings summary (dashboard). Self-scoped like listEntries. */
  async technicianEarnings(user, query) {
    const where = {};
    const visible = await this._visibleTechnicianIds(user);
    if (visible !== null) {
      if (query.technicianId && !visible.includes(query.technicianId)) {
        throw new ForbiddenError('That technician is outside your access scope', ErrorCodes.OUT_OF_SCOPE);
      }
      where.technicianId = query.technicianId ? query.technicianId : { in: visible.length ? visible : ['__none__'] };
    } else if (query.technicianId) {
      where.technicianId = query.technicianId;
    }
    if (query.from || query.to) {
      where.earnedAt = {};
      if (query.from) where.earnedAt.gte = new Date(query.from);
      if (query.to) where.earnedAt.lt = new Date(query.to);
    }
    const byCat = await repo.summaryByCategory(where);
    const byStatus = await repo.summary(where);
    return {
      byCategory: byCat.map((r) => ({ category: r.category, total: r._sum.amount ?? 0, count: r._count._all })),
      byStatus,
    };
  },
};

export default commissionService;
