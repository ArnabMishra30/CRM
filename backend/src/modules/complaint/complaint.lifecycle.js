/**
 * Complaint lifecycle state machine — expressed as DATA, not scattered ifs.
 *
 * The critical service gate Completed -> Verified -> Closed is encoded here and
 * enforced by assertComplaintTransition(): a complaint can only be VERIFIED from
 * COMPLETED, and only CLOSED from VERIFIED. No "Handover" state is invented
 * (Prompt 3.1 / F-M3 kept the lifecycle extensible but did not add it); the map
 * below is the single place a future state would be added.
 *
 * Also holds the assignment and visit transition maps so every state change in
 * the service layer is validated against one source of truth.
 */
import { InvalidStateTransitionError } from '../../lib/errors.js';

export const COMPLAINT_TRANSITIONS = Object.freeze({
  PENDING: ['VALIDATED', 'CANCELLED'],
  VALIDATED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['ACCEPTED', 'VALIDATED', 'CANCELLED'], // VALIDATED when an assignment is rejected/cleared
  ACCEPTED: ['IN_PROGRESS', 'VALIDATED', 'CANCELLED'],
  IN_PROGRESS: ['PARTS_PENDING', 'ON_HOLD_REPLACEMENT', 'COMPLETED', 'CANCELLED'],
  PARTS_PENDING: ['IN_PROGRESS', 'CANCELLED'],
  ON_HOLD_REPLACEMENT: ['IN_PROGRESS', 'CANCELLED'],
  COMPLETED: ['VERIFIED', 'IN_PROGRESS'], // IN_PROGRESS when a job report is rejected (rework)
  VERIFIED: ['CLOSED', 'REOPENED'],
  CLOSED: ['REOPENED'],
  CANCELLED: [],
  REOPENED: ['VALIDATED', 'ASSIGNED', 'IN_PROGRESS', 'CANCELLED'],
});

export const ASSIGNMENT_TRANSITIONS = Object.freeze({
  ASSIGNED: ['ACCEPTED', 'REJECTED', 'LAPSED', 'REASSIGNED'],
  ACCEPTED: ['COMPLETED', 'REASSIGNED'],
  REJECTED: [],
  LAPSED: [],
  REASSIGNED: [],
  COMPLETED: [],
});

export const VISIT_TRANSITIONS = Object.freeze({
  // REACHED is an optional finer step between leaving and starting work; the
  // direct SCHEDULED/EN_ROUTE -> IN_PROGRESS edges are kept so the original
  // check-in flow still validates unchanged.
  SCHEDULED: ['EN_ROUTE', 'REACHED', 'IN_PROGRESS', 'ABORTED'],
  EN_ROUTE: ['REACHED', 'IN_PROGRESS', 'ABORTED'],
  REACHED: ['IN_PROGRESS', 'ABORTED'],
  IN_PROGRESS: ['DONE', 'ABORTED'],
  DONE: [],
  ABORTED: [],
});

export function canComplaintTransition(from, to) {
  return (COMPLAINT_TRANSITIONS[from] ?? []).includes(to);
}

export function assertComplaintTransition(from, to) {
  if (!canComplaintTransition(from, to)) {
    throw new InvalidStateTransitionError(`Complaint cannot move from ${from} to ${to}`, {
      from,
      to,
      allowed: COMPLAINT_TRANSITIONS[from] ?? [],
    });
  }
}

export function assertAssignmentTransition(from, to) {
  if (!(ASSIGNMENT_TRANSITIONS[from] ?? []).includes(to)) {
    throw new InvalidStateTransitionError(`Assignment cannot move from ${from} to ${to}`, { from, to });
  }
}

export function assertVisitTransition(from, to) {
  if (!(VISIT_TRANSITIONS[from] ?? []).includes(to)) {
    throw new InvalidStateTransitionError(`Visit cannot move from ${from} to ${to}`, { from, to });
  }
}

/** Statuses from which a technician may actively work / log visits. */
export const ACTIVE_WORK_STATUSES = Object.freeze(['ACCEPTED', 'IN_PROGRESS', 'PARTS_PENDING', 'ON_HOLD_REPLACEMENT']);
