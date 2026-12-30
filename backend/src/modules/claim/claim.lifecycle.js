/**
 * Claim status machine (data-driven) and proforma/invoice helpers.
 *
 * The live ClaimLine is ONE row per complaint (complaintId is @unique), so a
 * complaint can yield at most one payout — duplicate payouts are impossible by
 * construction. Every decision is appended to ClaimStatusHistory with the payout
 * amount and matrix version in force at that step, so the full
 * submit/approve/reject/resubmit trail is preserved (Prompt 3.1).
 */
import { InvalidStateTransitionError } from '../../lib/errors.js';

export const CLAIM_TRANSITIONS = Object.freeze({
  ELIGIBLE: ['SUBMITTED', 'EXCLUDED'],
  SUBMITTED: ['SSI_APPROVED', 'SSI_REJECTED', 'UNDER_REVIEW', 'EXCLUDED'],
  UNDER_REVIEW: ['SSI_APPROVED', 'SSI_REJECTED'],
  RESUBMITTED: ['SSI_APPROVED', 'SSI_REJECTED', 'UNDER_REVIEW', 'EXCLUDED'],
  SSI_APPROVED: ['CLAIMED'],
  SSI_REJECTED: ['RESUBMITTED', 'EXCLUDED'],
  CLAIMED: [],
  EXCLUDED: [],
});

export function assertClaimTransition(from, to) {
  if (!(CLAIM_TRANSITIONS[from] ?? []).includes(to)) {
    throw new InvalidStateTransitionError(`Claim cannot move from ${from} to ${to}`, {
      from,
      to,
      allowed: CLAIM_TRANSITIONS[from] ?? [],
    });
  }
}

export const PROFORMA_TRANSITIONS = Object.freeze({
  GENERATED: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['INVOICED', 'CANCELLED'],
  REJECTED: ['SUBMITTED', 'CANCELLED'],
  INVOICED: [],
  CANCELLED: [],
});

export function assertProformaTransition(from, to) {
  if (!(PROFORMA_TRANSITIONS[from] ?? []).includes(to)) {
    throw new InvalidStateTransitionError(`Proforma cannot move from ${from} to ${to}`, { from, to });
  }
}
