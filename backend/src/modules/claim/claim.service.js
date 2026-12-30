/**
 * Claim service.
 *
 * Eligibility: a complaint that is VERIFIED (or CLOSED) yields at most ONE claim
 * line (complaintId is @unique). The payout amount is RESOLVED from the active
 * PayoutMatrix by matching dimensions (call type x warranty x product category x
 * company x location) and SNAPSHOTTED onto the claim — no rate is ever hardcoded
 * in the app. If no rule matches, or more than one rule matches at the same
 * specificity (an ambiguous SSI overlap), the operation is refused rather than
 * guessing.
 *
 * Every state change appends a ClaimStatusHistory row carrying the amount and
 * matrix version in force, so submit / approve / reject / resubmit are all
 * preserved while the live claim stays a single row.
 */
import { prisma } from '../../database/prismaClient.js';
import { claimRepository } from './claim.repository.js';
import { complaintRepository } from '../complaint/complaint.repository.js';
import { assertClaimTransition } from './claim.lifecycle.js';
import { writeAudit } from '../../lib/audit.js';
import { notifyUser } from '../../events/notify.js';
import { resolvePaging } from '../../lib/pagination.js';
import { assertInScope } from '../../lib/scope.js';
import { NotFoundError, ConflictError, RuleViolationError } from '../../lib/errors.js';

/** Score a payout rule against the complaint dimensions; null if incompatible. */
export function scoreRule(rule, dims) {
  if (rule.warrantyStatus !== dims.warrantyStatus) return null;
  let score = 0;
  for (const key of ['complaintTypeId', 'productCategoryId', 'companyCodeId', 'locationId']) {
    if (rule[key] == null) continue; // wildcard dimension
    if (rule[key] === dims[key]) score += 1;
    else return null; // a set dimension that does not match disqualifies the rule
  }
  return score;
}

export function resolvePayoutRule(matrix, dims) {
  const scored = matrix.rules
    .map((r) => ({ rule: r, score: scoreRule(r, dims) }))
    .filter((x) => x.score !== null);
  if (scored.length === 0) return { error: 'NO_RULE' };
  const maxScore = Math.max(...scored.map((x) => x.score));
  const best = scored.filter((x) => x.score === maxScore);
  if (best.length > 1) return { error: 'AMBIGUOUS', candidates: best.map((x) => x.rule.id) };
  return { rule: best[0].rule };
}

async function loadComplaintDims(complaintId, tx) {
  const complaint = await tx.complaint.findUnique({
    where: { id: complaintId },
    include: { customerProduct: { include: { productModel: { select: { categoryId: true } } } } },
  });
  if (!complaint) throw new NotFoundError('Complaint');
  return {
    complaint,
    dims: {
      complaintTypeId: complaint.complaintTypeId ?? null,
      warrantyStatus: complaint.warrantyStatus,
      // ProductModel's category FK is `categoryId`; the payout-rule dimension it
      // feeds is `productCategoryId`.
      productCategoryId: complaint.customerProduct?.productModel?.categoryId ?? null,
      companyCodeId: null,
      locationId: null,
    },
  };
}

export const claimService = {
  /** Create the single eligible claim for a verified/closed complaint. */
  async createEligible(actor, user, complaintId) {
    const complaint = await complaintRepository.findById(complaintId);
    if (!complaint) throw new NotFoundError('Complaint');
    assertInScope(user, { branchId: complaint.branchId, dealerId: complaint.dealerId }, { resource: 'complaint' });
    if (!['VERIFIED', 'CLOSED'].includes(complaint.status)) {
      throw new RuleViolationError('A claim is only eligible once the complaint is VERIFIED');
    }
    const existing = await claimRepository.findClaimByComplaint(complaintId);
    if (existing) throw new ConflictError('A claim already exists for this complaint (one payout per complaint)');

    const now = new Date();

    try {
      return await prisma.$transaction(async (tx) => {
        const matrix = await claimRepository.findActiveMatrix(now, tx);
        if (!matrix) throw new RuleViolationError('No active payout matrix is configured');

        const { dims } = await loadComplaintDims(complaintId, tx);
        const resolved = resolvePayoutRule(matrix, dims);
        if (resolved.error === 'NO_RULE') {
          throw new RuleViolationError('No payout rule matches this complaint in the active matrix', { dims });
        }
        if (resolved.error === 'AMBIGUOUS') {
          throw new RuleViolationError('Multiple payout rules match at the same specificity (ambiguous overlap); fix the matrix', { candidates: resolved.candidates });
        }

        const claim = await claimRepository.createClaim(
          {
            complaintId,
            jobReportId: null,
            payoutMatrixId: matrix.id,
            payoutMatrixRuleId: resolved.rule.id,
            appliedPayoutAmount: resolved.rule.payoutAmount,
            warrantyStatus: complaint.warrantyStatus,
            status: 'ELIGIBLE',
            claimPeriodYear: now.getUTCFullYear(),
            claimPeriodMonth: now.getUTCMonth() + 1,
            branchId: complaint.branchId,
          },
          tx,
        );
        await claimRepository.addClaimHistory(
          { claimLineId: claim.id, fromStatus: null, toStatus: 'ELIGIBLE', appliedPayoutAmount: resolved.rule.payoutAmount, payoutMatrixId: matrix.id, changedByUserId: user.id },
          tx,
        );
        await writeAudit(tx, { ...actor, action: 'claim.eligible', module: 'claim', entityType: 'ClaimLine', entityId: claim.id, afterData: { complaintId, amount: String(resolved.rule.payoutAmount), ruleId: resolved.rule.id } });
        return claim;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('A claim already exists for this complaint (one payout per complaint)');
      throw err;
    }
  },

  async getById(user, id) {
    const claim = await claimRepository.findClaimById(id);
    if (!claim) throw new NotFoundError('Claim');
    assertInScope(user, { branchId: claim.branchId }, { resource: 'claim' });
    return claim;
  },

  async list(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'status'], 'createdAt');
    const where = {};
    if (query.status) where.status = query.status;
    if (query.branchId) where.branchId = query.branchId;
    if (query.year) where.claimPeriodYear = query.year;
    if (query.month) where.claimPeriodMonth = query.month;
    const { rows, total } = await claimRepository.listClaims({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  // Decision transitions (each appends to ClaimStatusHistory via transitionClaim).
  async submit(actor, user, id) {
    return transitionClaim(actor, user, id, 'SUBMITTED', { setSubmittedAt: true, action: 'claim.submit' });
  },
  async ssiApprove(actor, user, id) {
    return transitionClaim(actor, user, id, 'SSI_APPROVED', { setApprover: true, action: 'claim.ssi.approve' });
  },
  async ssiReject(actor, user, id, { reasonCodeId, note }) {
    return transitionClaim(actor, user, id, 'SSI_REJECTED', { reasonCodeId, note, setRejection: true, action: 'claim.ssi.reject' });
  },
  async resubmit(actor, user, id, { note }) {
    return transitionClaim(actor, user, id, 'RESUBMITTED', { note, incResubmit: true, action: 'claim.resubmit' });
  },
  async markClaimed(actor, user, id) {
    return transitionClaim(actor, user, id, 'CLAIMED', { action: 'claim.claimed' });
  },
  async exclude(actor, user, id, { reasonCodeId, note }) {
    return transitionClaim(actor, user, id, 'EXCLUDED', { reasonCodeId, note, action: 'claim.exclude' });
  },
};

async function transitionClaim(actor, user, id, toStatus, opts = {}) {
  const claim = await claimRepository.findClaimById(id);
  if (!claim) throw new NotFoundError('Claim');
  assertInScope(user, { branchId: claim.branchId }, { resource: 'claim' });
  assertClaimTransition(claim.status, toStatus);

  return prisma.$transaction(async (tx) => {
    const data = {};
    if (opts.setSubmittedAt) data.submittedAt = new Date();
    if (opts.setApprover) {
      data.ssiApprovedByUserId = user.id;
      data.ssiApprovedAt = new Date();
    }
    if (opts.setRejection) data.rejectionReasonId = opts.reasonCodeId ?? null;
    if (opts.incResubmit) data.resubmitCount = { increment: 1 };
    data.status = toStatus;

    const updated = await claimRepository.updateClaim(id, data, tx);
    await claimRepository.addClaimHistory(
      {
        claimLineId: id,
        fromStatus: claim.status,
        toStatus,
        appliedPayoutAmount: claim.appliedPayoutAmount, // amount in force at this step
        payoutMatrixId: claim.payoutMatrixId ?? null,
        reasonCodeId: opts.reasonCodeId ?? null,
        note: opts.note ?? null,
        changedByUserId: user.id,
      },
      tx,
    );
    await writeAudit(tx, { ...actor, action: opts.action, module: 'claim', entityType: 'ClaimLine', entityId: id, beforeData: { status: claim.status }, afterData: { status: toStatus } });

    // Notify the person who submitted the claim of a decision (approve/reject/
    // claimed). The submitter is the actor on the latest SUBMITTED/RESUBMITTED
    // history row; skip if we cannot identify one or it is the acting user.
    if (['SSI_APPROVED', 'SSI_REJECTED', 'CLAIMED'].includes(toStatus)) {
      const submitter = [...(claim.statusHistory ?? [])].reverse().find((h) => ['SUBMITTED', 'RESUBMITTED'].includes(h.toStatus))?.changedByUserId;
      if (submitter && submitter !== user.id) {
        const titles = { SSI_APPROVED: 'approved', SSI_REJECTED: 'rejected', CLAIMED: 'marked claimed' };
        await notifyUser(tx, { userId: submitter, title: `Claim ${titles[toStatus]}`, body: `Claim for complaint is now ${toStatus}.`, category: 'CLAIM', entityType: 'ClaimLine', entityId: id });
      }
    }
    return updated;
  });
}

export default claimService;
