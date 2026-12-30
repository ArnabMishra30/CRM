/**
 * Financial-configuration service.
 *
 * Billing entities and GST tax configs are simple effective-dated reference data
 * (editable; issued invoices already snapshot their computed amounts, so editing
 * a config NEVER rewrites history). The SSI payout matrix is VERSIONED:
 *
 *   - A matrix is created DRAFT; rules are added/edited/removed only while DRAFT.
 *   - Activation runs an ambiguity check mirroring the claim resolver
 *     (scoreRule/resolvePayoutRule) and REFUSES if any realizable input could tie
 *     two rules at equal specificity with no more-specific rule to break the tie
 *     ("fail safely"). On success the matrix becomes ACTIVE and any previously
 *     ACTIVE matrix is ARCHIVED (single live matrix), with its open window closed.
 *   - Claims snapshot the applied amount + matrix version, so archiving never
 *     changes an existing claim's number.
 *
 * No real company codes, GST rates or payout amounts are embedded here — all are
 * operator-entered configuration.
 */
import { prisma } from '../../database/prismaClient.js';
import { financeConfigRepository as repo } from './financeConfig.repository.js';
import { writeAudit } from '../../lib/audit.js';
import { NotFoundError, RuleViolationError } from '../../lib/errors.js';

const DIMS = ['complaintTypeId', 'productCategoryId', 'companyCodeId', 'locationId'];

function setDims(rule) {
  const d = {};
  for (const k of DIMS) if (rule[k] != null) d[k] = rule[k];
  return d;
}
function specificity(rule) {
  return Object.keys(setDims(rule)).length;
}
function coMatchable(a, b) {
  for (const k of DIMS) {
    if (a[k] != null && b[k] != null && a[k] !== b[k]) return false;
  }
  return true;
}
function dominates(r3, region, tieScore) {
  for (const k of DIMS) {
    if (r3[k] != null && region[k] !== r3[k]) return false; // r3 would not match the whole region
  }
  return specificity(r3) > tieScore;
}

/**
 * Detect ambiguous rule pairs. Returns [] when safe, else a list of conflicts.
 * Two rules conflict when, for the same warranty status, some input matches both
 * at equal specificity and no other (more-specific) rule dominates that region.
 */
export function findAmbiguousRulePairs(rules) {
  const conflicts = [];
  const byWarranty = new Map();
  for (const r of rules) {
    const key = r.warrantyStatus;
    if (!byWarranty.has(key)) byWarranty.set(key, []);
    byWarranty.get(key).push(r);
  }
  for (const group of byWarranty.values()) {
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];
        if (!coMatchable(a, b)) continue;
        if (specificity(a) !== specificity(b)) continue;
        const tie = specificity(a);
        const region = { ...setDims(a), ...setDims(b) };
        const dominated = group.some(
          (r3) => r3.id !== a.id && r3.id !== b.id && dominates(r3, region, tie),
        );
        if (!dominated) {
          conflicts.push({
            ruleA: a.id,
            ruleB: b.id,
            warrantyStatus: a.warrantyStatus,
            specificity: tie,
          });
        }
      }
    }
  }
  return conflicts;
}

export const financeConfigService = {
  // ===== Billing entities ====================================================
  listBillingEntities() {
    return repo.listBillingEntities();
  },
  /** The seller shown on invoices: the default entity, else the first active one. */
  async getInvoiceSettings() {
    const def = await repo.findDefaultBillingEntity();
    if (def) return def;
    const all = await repo.listBillingEntities();
    return all.find((e) => e.isActive) ?? all[0] ?? null;
  },
  async createBillingEntity(actor, input) {
    const row = await prisma.$transaction(async (tx) => {
      const created = await repo.createBillingEntity({ ...input, isActive: input.isActive ?? true }, tx);
      // Keep a single default seller.
      if (created.isDefault) await repo.clearOtherDefaults(created.id, tx);
      await writeAudit(tx, { ...actor, action: 'financeConfig.billingEntity.create', module: 'finance', entityType: 'BillingEntity', entityId: created.id, afterData: { name: created.name, gstin: created.gstin, isDefault: created.isDefault } });
      return created;
    });
    return row;
  },
  async updateBillingEntity(actor, id, patch) {
    const existing = await repo.findBillingEntity(id);
    if (!existing) throw new NotFoundError('Billing entity');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateBillingEntity(id, patch, tx);
      if (patch.isDefault === true) await repo.clearOtherDefaults(id, tx);
      await writeAudit(tx, { ...actor, action: 'financeConfig.billingEntity.update', module: 'finance', entityType: 'BillingEntity', entityId: id, afterData: { ...patch } });
      return updated;
    });
  },

  // ===== GST tax configs =====================================================
  listGstConfigs() {
    return repo.listGstConfigs();
  },
  async createGstConfig(actor, input) {
    return prisma.$transaction(async (tx) => {
      const created = await repo.createGstConfig(
        {
          name: input.name,
          hsnCode: input.hsnCode ?? null,
          cgstRate: input.cgstRate,
          sgstRate: input.sgstRate,
          igstRate: input.igstRate,
          effectiveFrom: input.effectiveFrom,
          effectiveTo: input.effectiveTo ?? null,
          isActive: input.isActive ?? true,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'financeConfig.gst.create', module: 'finance', entityType: 'GstTaxConfig', entityId: created.id, afterData: { name: created.name, hsnCode: created.hsnCode } });
      return created;
    });
  },
  async updateGstConfig(actor, id, patch) {
    const existing = await repo.findGstConfig(id);
    if (!existing) throw new NotFoundError('GST tax config');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateGstConfig(id, patch, tx);
      await writeAudit(tx, { ...actor, action: 'financeConfig.gst.update', module: 'finance', entityType: 'GstTaxConfig', entityId: id, afterData: { ...patch } });
      return updated;
    });
  },

  // ===== Payout matrix =======================================================
  listMatrices() {
    return repo.listMatrices();
  },
  async getMatrix(id) {
    const m = await repo.findMatrix(id);
    if (!m) throw new NotFoundError('Payout matrix');
    return m;
  },
  async createMatrix(actor, user, input) {
    const agg = await repo.maxVersionForName(input.name);
    const version = (agg._max.version ?? 0) + 1;
    return prisma.$transaction(async (tx) => {
      const created = await repo.createMatrix(
        {
          name: input.name,
          version,
          status: 'DRAFT',
          effectiveFrom: input.effectiveFrom,
          effectiveTo: input.effectiveTo ?? null,
          createdByUserId: user.id,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'financeConfig.matrix.create', module: 'finance', entityType: 'PayoutMatrix', entityId: created.id, afterData: { name: created.name, version } });
      return created;
    });
  },
  async updateMatrix(actor, id, patch) {
    const m = await repo.findMatrix(id);
    if (!m) throw new NotFoundError('Payout matrix');
    if (m.status !== 'DRAFT') throw new RuleViolationError('Only a DRAFT matrix can be edited');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateMatrix(id, patch, tx);
      await writeAudit(tx, { ...actor, action: 'financeConfig.matrix.update', module: 'finance', entityType: 'PayoutMatrix', entityId: id, afterData: { ...patch } });
      return updated;
    });
  },
  async addRule(actor, matrixId, input) {
    const m = await repo.findMatrix(matrixId);
    if (!m) throw new NotFoundError('Payout matrix');
    if (m.status !== 'DRAFT') throw new RuleViolationError('Rules can only be changed while the matrix is DRAFT');
    try {
      return await prisma.$transaction(async (tx) => {
        const created = await repo.createRule(
          {
            payoutMatrixId: matrixId,
            complaintTypeId: input.complaintTypeId ?? null,
            warrantyStatus: input.warrantyStatus,
            productCategoryId: input.productCategoryId ?? null,
            companyCodeId: input.companyCodeId ?? null,
            locationId: input.locationId ?? null,
            payoutAmount: input.payoutAmount,
            currency: input.currency ?? 'INR',
            note: input.note ?? null,
          },
          tx,
        );
        await writeAudit(tx, { ...actor, action: 'financeConfig.matrix.addRule', module: 'finance', entityType: 'PayoutMatrixRule', entityId: created.id, afterData: { matrixId, payoutAmount: input.payoutAmount } });
        return created;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new RuleViolationError('A rule with the same dimensions already exists in this matrix');
      throw err;
    }
  },
  async updateRule(actor, ruleId, patch) {
    const rule = await repo.findRule(ruleId);
    if (!rule) throw new NotFoundError('Payout rule');
    const m = await repo.findMatrix(rule.payoutMatrixId);
    if (m.status !== 'DRAFT') throw new RuleViolationError('Rules can only be changed while the matrix is DRAFT');
    return prisma.$transaction(async (tx) => {
      const updated = await repo.updateRule(ruleId, patch, tx);
      await writeAudit(tx, { ...actor, action: 'financeConfig.matrix.updateRule', module: 'finance', entityType: 'PayoutMatrixRule', entityId: ruleId, afterData: { ...patch } });
      return updated;
    });
  },
  async deleteRule(actor, ruleId) {
    const rule = await repo.findRule(ruleId);
    if (!rule) throw new NotFoundError('Payout rule');
    const m = await repo.findMatrix(rule.payoutMatrixId);
    if (m.status !== 'DRAFT') throw new RuleViolationError('Rules can only be changed while the matrix is DRAFT');
    await prisma.$transaction(async (tx) => {
      await repo.deleteRule(ruleId, tx);
      await writeAudit(tx, { ...actor, action: 'financeConfig.matrix.deleteRule', module: 'finance', entityType: 'PayoutMatrixRule', entityId: ruleId });
    });
    return { deleted: true };
  },

  /** Dry-run ambiguity check for a matrix's current rules. */
  async validateMatrix(id) {
    const m = await repo.findMatrix(id);
    if (!m) throw new NotFoundError('Payout matrix');
    const conflicts = findAmbiguousRulePairs(m.rules);
    return { ok: conflicts.length === 0, ruleCount: m.rules.length, conflicts };
  },

  /** Activate a DRAFT matrix after passing the ambiguity check; archive others. */
  async activateMatrix(actor, user, id) {
    const m = await repo.findMatrix(id);
    if (!m) throw new NotFoundError('Payout matrix');
    if (m.status !== 'DRAFT') throw new RuleViolationError(`Only a DRAFT matrix can be activated (this is ${m.status})`);
    if (m.rules.length === 0) throw new RuleViolationError('Cannot activate a matrix with no rules');

    const conflicts = findAmbiguousRulePairs(m.rules);
    if (conflicts.length > 0) {
      throw new RuleViolationError('Matrix has ambiguous payout rules; resolve them before activating', { conflicts });
    }

    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const others = await repo.listActiveMatrices(tx);
      for (const o of others) {
        await repo.updateMatrix(o.id, { status: 'ARCHIVED', effectiveTo: o.effectiveTo ?? now }, tx);
        await writeAudit(tx, { ...actor, action: 'financeConfig.matrix.archive', module: 'finance', entityType: 'PayoutMatrix', entityId: o.id, afterData: { reason: 'superseded', by: id } });
      }
      const activated = await repo.updateMatrix(id, { status: 'ACTIVE', approvedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'financeConfig.matrix.activate', module: 'finance', entityType: 'PayoutMatrix', entityId: id, afterData: { name: activated.name, version: activated.version } });
      return activated;
    });
  },

  async archiveMatrix(actor, id) {
    const m = await repo.findMatrix(id);
    if (!m) throw new NotFoundError('Payout matrix');
    if (m.status === 'ARCHIVED') return m;
    return prisma.$transaction(async (tx) => {
      const archived = await repo.updateMatrix(id, { status: 'ARCHIVED', effectiveTo: m.effectiveTo ?? new Date() }, tx);
      await writeAudit(tx, { ...actor, action: 'financeConfig.matrix.archive', module: 'finance', entityType: 'PayoutMatrix', entityId: id });
      return archived;
    });
  },
};

export default financeConfigService;
