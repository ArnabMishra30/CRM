import { describe, it, expect } from 'vitest';
import {
  assertComplaintTransition,
  canComplaintTransition,
  assertAssignmentTransition,
  assertVisitTransition,
} from '../../src/modules/complaint/complaint.lifecycle.js';
import { assertClaimTransition } from '../../src/modules/claim/claim.lifecycle.js';

describe('complaint lifecycle — Completed -> Verified -> Closed gate', () => {
  it('allows COMPLETED -> VERIFIED and VERIFIED -> CLOSED', () => {
    expect(() => assertComplaintTransition('COMPLETED', 'VERIFIED')).not.toThrow();
    expect(() => assertComplaintTransition('VERIFIED', 'CLOSED')).not.toThrow();
  });

  it('forbids skipping verification (COMPLETED -> CLOSED)', () => {
    expect(canComplaintTransition('COMPLETED', 'CLOSED')).toBe(false);
    expect(() => assertComplaintTransition('COMPLETED', 'CLOSED')).toThrow();
  });

  it('forbids closing before verified (IN_PROGRESS -> CLOSED)', () => {
    expect(() => assertComplaintTransition('IN_PROGRESS', 'CLOSED')).toThrow();
  });

  it('allows rework (COMPLETED -> IN_PROGRESS) and reopen (CLOSED -> REOPENED)', () => {
    expect(() => assertComplaintTransition('COMPLETED', 'IN_PROGRESS')).not.toThrow();
    expect(() => assertComplaintTransition('CLOSED', 'REOPENED')).not.toThrow();
  });

  it('treats CANCELLED as terminal', () => {
    expect(() => assertComplaintTransition('CANCELLED', 'VALIDATED')).toThrow();
  });

  it('does NOT define a Handover state (not invented)', () => {
    expect(() => assertComplaintTransition('VERIFIED', 'HANDOVER')).toThrow();
  });
});

describe('assignment & visit lifecycle', () => {
  it('assignment ASSIGNED -> ACCEPTED/REJECTED allowed, REJECTED terminal', () => {
    expect(() => assertAssignmentTransition('ASSIGNED', 'ACCEPTED')).not.toThrow();
    expect(() => assertAssignmentTransition('ASSIGNED', 'REJECTED')).not.toThrow();
    expect(() => assertAssignmentTransition('REJECTED', 'ACCEPTED')).toThrow();
  });

  it('visit SCHEDULED -> IN_PROGRESS -> DONE; DONE terminal', () => {
    expect(() => assertVisitTransition('SCHEDULED', 'IN_PROGRESS')).not.toThrow();
    expect(() => assertVisitTransition('IN_PROGRESS', 'DONE')).not.toThrow();
    expect(() => assertVisitTransition('DONE', 'IN_PROGRESS')).toThrow();
  });
});

describe('claim lifecycle — resubmission path', () => {
  it('SUBMITTED -> SSI_REJECTED -> RESUBMITTED -> SSI_APPROVED -> CLAIMED', () => {
    expect(() => assertClaimTransition('SUBMITTED', 'SSI_REJECTED')).not.toThrow();
    expect(() => assertClaimTransition('SSI_REJECTED', 'RESUBMITTED')).not.toThrow();
    expect(() => assertClaimTransition('RESUBMITTED', 'SSI_APPROVED')).not.toThrow();
    expect(() => assertClaimTransition('SSI_APPROVED', 'CLAIMED')).not.toThrow();
  });

  it('forbids CLAIMED -> anything (terminal)', () => {
    expect(() => assertClaimTransition('CLAIMED', 'SUBMITTED')).toThrow();
  });

  it('forbids approving directly from ELIGIBLE', () => {
    expect(() => assertClaimTransition('ELIGIBLE', 'SSI_APPROVED')).toThrow();
  });
});
