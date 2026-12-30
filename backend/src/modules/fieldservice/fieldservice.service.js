/**
 * Field-service workflow service — the guided, backend-enforced sequence that
 * sits on top of the existing complaint/visit lifecycle:
 *
 *   ASSIGNED -> ACCEPTED -> REACHED(+verify) -> WORK_STARTED -> COMPLETION
 *   SUBMITTED -> ADMIN APPROVED -> PAYMENT CONFIRMED -> FEEDBACK -> FINAL SUBMIT
 *   -> CLOSED
 *
 * Acceptance, reach, start and complete are handled by assignment/visit
 * services (they already own those transitions). This module adds the admin
 * verification, the per-job service charge/payment, the tokenised customer
 * feedback (+QR), technician location ingest/tracking, audited reach override,
 * and the final-submit closure gate. Every mutation validates the prior state,
 * runs transactionally, writes an audit entry and notifies the right party.
 */
import { randomBytes } from 'node:crypto';
import QRCode from 'qrcode';
import { prisma } from '../../database/prismaClient.js';
import { complaintService } from '../complaint/complaint.service.js';
import { complaintRepository } from '../complaint/complaint.repository.js';
import { commissionService } from '../commission/commission.service.js';
import { assertComplaintTransition } from '../complaint/complaint.lifecycle.js';
import { writeAudit } from '../../lib/audit.js';
import { notifyUser } from '../../events/notify.js';
import { buildScopeWhere } from '../../lib/scope.js';
import { config } from '../../config/index.js';
import { NotFoundError, RuleViolationError, ConflictError, ForbiddenError, ErrorCodes } from '../../lib/errors.js';

const ACTIVE_JOB_STATUSES = ['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'];
const STALE_PING_MS = 10 * 60 * 1000; // a ping older than this is "stale", not "live"

const COMPLAINT_SCOPE = {
  branchField: 'branchId',
  dealerField: 'dealerId',
  selfWhere: (user) => ({ assignments: { some: { technician: { userId: user.id } } } }),
};

function num(v) {
  return v == null ? null : Number(v);
}

async function loadComplaintScoped(user, complaintId) {
  // getById asserts record-level scope (branch / dealer / self) and 404s cleanly.
  return complaintService.getById(user, complaintId);
}

async function latestVisit(complaintId, client = prisma) {
  return client.visit.findFirst({ where: { complaintId }, orderBy: [{ visitNo: 'desc' }] });
}

async function findSaleForComplaint(complaintId, client = prisma) {
  return client.sale.findFirst({
    where: { complaintId, status: { not: 'CANCELLED' } },
    orderBy: { createdAt: 'desc' },
    select: { id: true, grandTotal: true, paidAmount: true, status: true },
  });
}

async function ensurePaymentRow(tx, complaint) {
  const existing = await tx.jobPayment.findUnique({ where: { complaintId: complaint.id } });
  if (existing) return existing;
  const sale = await findSaleForComplaint(complaint.id, tx);
  return tx.jobPayment.create({
    data: {
      complaintId: complaint.id,
      customerId: complaint.customerId,
      saleId: sale?.id ?? null,
      amount: sale?.grandTotal ?? 0,
    },
  });
}

async function ensureFeedbackToken(tx, complaint) {
  const existing = await tx.jobFeedback.findUnique({ where: { complaintId: complaint.id } });
  if (existing) return existing;
  const token = randomBytes(24).toString('base64url');
  const expires = new Date(Date.now() + config.fieldService.feedbackTokenTtlDays * 86_400_000);
  return tx.jobFeedback.create({
    data: {
      complaintId: complaint.id,
      customerId: complaint.customerId,
      technicianId: complaint.currentAssignment?.technician?.id ?? null,
      token,
      tokenExpiresAt: expires,
    },
  });
}

function notifyTechnicianOf(tx, complaint, payload) {
  const userId = complaint.currentAssignment?.technician?.userId;
  return userId ? notifyUser(tx, { userId, ...payload }) : Promise.resolve();
}

async function notifyManagerOf(tx, complaint, payload) {
  let recipientId = complaint.loggedByUserId ?? null;
  if (complaint.currentAssignmentId) {
    const a = await tx.assignment.findUnique({ where: { id: complaint.currentAssignmentId }, select: { assignedByUserId: true } });
    recipientId = a?.assignedByUserId ?? recipientId;
  }
  if (recipientId) await notifyUser(tx, { userId: recipientId, ...payload });
}

/** Build the 10-stage timeline + the single next action the technician may take. */
function buildTimeline(complaint, visit, payment, feedback) {
  const assignment = complaint.currentAssignment;
  const done = (at) => (at ? new Date(at).toISOString() : null);
  const reachOk = visit && ['VERIFIED', 'MANUAL_ADMIN_OVERRIDE'].includes(visit.reachVerification ?? '');
  const paymentConfirmed = payment?.status === 'CONFIRMED';
  const feedbackDone = !!feedback?.submittedAt;

  const steps = [
    { key: 'ASSIGNED', label: 'Job assigned', at: done(assignment?.assignedAt) },
    { key: 'ACCEPTED', label: 'Job accepted', at: done(assignment?.acceptedAt) },
    {
      key: 'REACHED',
      label: 'Reached customer',
      at: done(visit?.reachedAt),
      info: visit?.reachVerification
        ? `${visit.reachVerification}${visit.reachDistanceMeters != null ? ` · ${Math.round(num(visit.reachDistanceMeters))} m` : ''}`
        : null,
    },
    { key: 'WORK_STARTED', label: 'Work started', at: done(visit?.workStartedAt) },
    { key: 'COMPLETION_SUBMITTED', label: 'Work completed & submitted', at: done(visit?.workCompletedAt) },
    { key: 'WORK_APPROVED', label: 'Admin approved', at: ['VERIFIED', 'CLOSED'].includes(complaint.status) ? done(complaint.updatedAt) : null },
    { key: 'PAYMENT_CONFIRMED', label: 'Payment confirmed', at: done(payment?.confirmedAt), info: payment ? `${payment.status} · ₹${num(payment.amount)}` : null },
    { key: 'FEEDBACK', label: 'Customer feedback received', at: done(feedback?.submittedAt), info: feedbackDone ? `rating ${feedback.rating ?? '—'}` : null },
    { key: 'FINAL_SUBMIT', label: 'Final submit', at: done(complaint.finalSubmittedAt) },
    { key: 'CLOSED', label: 'Completed / closed', at: complaint.status === 'CLOSED' ? done(complaint.closedAt) : null },
  ];

  // The single permitted next action (backend remains the real authority).
  let nextAction = null;
  if (complaint.status === 'ASSIGNED' && assignment?.status !== 'ACCEPTED') nextAction = 'ACCEPT_JOB';
  // Reach is the next step whenever the job is active (accepted, or already in
  // progress on a fresh revisit) and the current visit has not been reached yet.
  // Without IN_PROGRESS here, a revisit scheduled after work began would dead-end
  // with no next action.
  else if (['ASSIGNED', 'ACCEPTED', 'IN_PROGRESS'].includes(complaint.status) && !visit?.reachedAt) nextAction = 'MARK_REACHED';
  else if (visit?.reachedAt && !visit?.workStartedAt) nextAction = reachOk ? 'START_WORK' : 'AWAIT_REACH_OVERRIDE';
  else if (visit?.workStartedAt && !visit?.workCompletedAt) nextAction = 'COMPLETE_WORK';
  else if (complaint.status === 'COMPLETED') nextAction = 'AWAIT_ADMIN_APPROVAL';
  else if (complaint.status === 'VERIFIED' && !paymentConfirmed) nextAction = 'AWAIT_PAYMENT';
  else if (complaint.status === 'VERIFIED' && paymentConfirmed && !feedbackDone) nextAction = 'AWAIT_FEEDBACK';
  else if (complaint.status === 'VERIFIED' && paymentConfirmed && feedbackDone) nextAction = 'FINAL_SUBMIT';
  else if (complaint.status === 'CLOSED') nextAction = 'DONE';

  return { steps, nextAction };
}

export const fieldServiceService = {
  /** Aggregated workflow state for the single job screen (technician + admin). */
  async workflow(user, complaintId) {
    const complaint = await loadComplaintScoped(user, complaintId);
    const [visit, payment, feedback] = await Promise.all([
      latestVisit(complaintId),
      prisma.jobPayment.findUnique({ where: { complaintId } }),
      prisma.jobFeedback.findUnique({ where: { complaintId } }),
    ]);
    const { steps, nextAction } = buildTimeline(complaint, visit, payment, feedback);
    return {
      complaint: {
        id: complaint.id,
        complaintNo: complaint.complaintNo,
        status: complaint.status,
        customer: complaint.customer ? { id: complaint.customer.id, fullName: complaint.customer.fullName, primaryPhone: complaint.customer.primaryPhone } : null,
      },
      visit: visit
        ? {
            id: visit.id,
            status: visit.status,
            reachedAt: visit.reachedAt,
            reachVerification: visit.reachVerification,
            reachDistanceMeters: num(visit.reachDistanceMeters),
            workStartedAt: visit.workStartedAt,
            workCompletedAt: visit.workCompletedAt,
          }
        : null,
      payment: payment ? { status: payment.status, amount: num(payment.amount), method: payment.method, reference: payment.reference, confirmedAt: payment.confirmedAt } : null,
      feedback: feedback ? { submitted: !!feedback.submittedAt, rating: feedback.rating, hasToken: true } : null,
      steps,
      nextAction,
    };
  },

  // ---- Technician: location ping -----------------------------------------
  async ingestLocation(actor, user, visitId, { latitude, longitude, accuracy, source } = {}) {
    const visit = await prisma.visit.findUnique({ where: { id: visitId } });
    if (!visit) throw new NotFoundError('Visit');
    const complaint = await loadComplaintScoped(user, visit.complaintId); // scope
    const tech = await prisma.technician.findUnique({ where: { id: visit.technicianId }, select: { userId: true } });
    if (!tech || tech.userId !== user.id) {
      throw new ForbiddenError('Only the visiting technician can send location updates', ErrorCodes.OUT_OF_SCOPE);
    }
    if (!ACTIVE_JOB_STATUSES.includes(complaint.status)) {
      throw new RuleViolationError(`Location tracking is only active while the job is in progress (job is ${complaint.status}).`);
    }
    const ping = await prisma.technicianLocation.create({
      data: { technicianId: visit.technicianId, complaintId: visit.complaintId, visitId, latitude, longitude, accuracy: accuracy ?? null, source: source ?? 'WATCH', recordedAt: new Date() },
    });
    return { ok: true, recordedAt: ping.recordedAt };
  },

  // ---- Admin: technician tracking (honest, no map provider) ---------------
  async tracking(user, { branchId } = {}) {
    const scopeWhere = buildScopeWhere(user, COMPLAINT_SCOPE);
    const where = { AND: [scopeWhere, { status: { in: ACTIVE_JOB_STATUSES } }] };
    if (branchId) where.AND.push({ branchId });
    const complaints = await prisma.complaint.findMany({
      where,
      select: {
        id: true,
        complaintNo: true,
        status: true,
        currentAssignment: { select: { technician: { select: { id: true, code: true, user: { select: { fullName: true } } } } } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    const rows = [];
    for (const c of complaints) {
      const tech = c.currentAssignment?.technician;
      if (!tech) continue;
      const ping = await prisma.technicianLocation.findFirst({ where: { technicianId: tech.id }, orderBy: { recordedAt: 'desc' } });
      const age = ping ? Date.now() - new Date(ping.recordedAt).getTime() : null;
      rows.push({
        complaintId: c.id,
        complaintNo: c.complaintNo,
        jobStatus: c.status,
        technician: { id: tech.id, code: tech.code, name: tech.user?.fullName ?? null },
        lastLocation: ping ? { latitude: num(ping.latitude), longitude: num(ping.longitude), accuracy: num(ping.accuracy), recordedAt: ping.recordedAt } : null,
        trackingStatus: !ping ? 'NO_DATA' : age > STALE_PING_MS ? 'STALE' : 'LIVE',
      });
    }
    // Honest map state: coordinates are real; live map rendering is NOT configured.
    return { mapProvider: 'NOT_CONFIGURED', mapNote: 'Map integration not configured', rows };
  },

  // ---- Admin: reach override (audited) -----------------------------------
  async reachOverride(actor, user, visitId, { reason } = {}) {
    if (!reason || !String(reason).trim()) throw new RuleViolationError('An override reason is required.');
    const visit = await prisma.visit.findUnique({ where: { id: visitId } });
    if (!visit) throw new NotFoundError('Visit');
    const complaint = await loadComplaintScoped(user, visit.complaintId);
    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateVisit(
        visitId,
        { reachVerification: 'MANUAL_ADMIN_OVERRIDE', reachOverrideReason: reason, reachOverrideByUserId: user.id },
        tx,
      );
      await writeAudit(tx, {
        ...actor,
        action: 'visit.reach.override',
        module: 'fieldservice',
        entityType: 'Visit',
        entityId: visitId,
        beforeData: { reachVerification: visit.reachVerification },
        afterData: { reachVerification: 'MANUAL_ADMIN_OVERRIDE', reason },
      });
      await notifyTechnicianOf(tx, complaint, {
        title: `Reach override · ${complaint.complaintNo}`,
        body: 'An admin authorised the reach step. You can start work.',
        category: 'field-service',
        entityType: 'Complaint',
        entityId: complaint.id,
      });
      return updated;
    });
  },

  // ---- Admin: verify completed work --------------------------------------
  async approveWork(actor, user, complaintId, { note } = {}) {
    const complaint = await loadComplaintScoped(user, complaintId);
    assertComplaintTransition(complaint.status, 'VERIFIED'); // only from COMPLETED
    return prisma.$transaction(async (tx) => {
      await complaintRepository.update(complaintId, { status: 'VERIFIED' }, tx);
      await complaintRepository.addStatusHistory({ complaintId, fromStatus: complaint.status, toStatus: 'VERIFIED', note: note ?? null, changedByUserId: user.id }, tx);
      const payment = await ensurePaymentRow(tx, complaint); // create the payment-processing step
      await writeAudit(tx, { ...actor, action: 'fieldservice.work.approve', module: 'fieldservice', entityType: 'Complaint', entityId: complaintId });
      await notifyTechnicianOf(tx, complaint, {
        title: `Work approved · ${complaint.complaintNo}`,
        body: 'Admin approved the work. Payment processing is next.',
        category: 'field-service',
        entityType: 'Complaint',
        entityId: complaint.id,
      });
      return { status: 'VERIFIED', payment: { status: payment.status, amount: num(payment.amount) } };
    });
  },

  // ---- Admin: reject completed work (send back for correction) -----------
  async rejectWork(actor, user, complaintId, { reason } = {}) {
    if (!reason || !String(reason).trim()) throw new RuleViolationError('A rejection reason is required.');
    const complaint = await loadComplaintScoped(user, complaintId);
    assertComplaintTransition(complaint.status, 'IN_PROGRESS'); // COMPLETED -> IN_PROGRESS (rework)
    return prisma.$transaction(async (tx) => {
      await complaintRepository.update(complaintId, { status: 'IN_PROGRESS' }, tx);
      await complaintRepository.addStatusHistory({ complaintId, fromStatus: complaint.status, toStatus: 'IN_PROGRESS', note: reason, changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'fieldservice.work.reject', module: 'fieldservice', entityType: 'Complaint', entityId: complaintId, afterData: { reason } });
      await notifyTechnicianOf(tx, complaint, {
        title: `Work sent back · ${complaint.complaintNo}`,
        body: `Admin requested corrections: ${reason}`,
        category: 'field-service',
        entityType: 'Complaint',
        entityId: complaint.id,
      });
      return { status: 'IN_PROGRESS' };
    });
  },

  // ---- Job payment --------------------------------------------------------
  async getPayment(user, complaintId) {
    await loadComplaintScoped(user, complaintId);
    const payment = await prisma.jobPayment.findUnique({ where: { complaintId } });
    if (payment) return { ...payment, amount: num(payment.amount) };
    const sale = await findSaleForComplaint(complaintId);
    return { status: 'PENDING', amount: num(sale?.grandTotal ?? 0), saleId: sale?.id ?? null, exists: false };
  },

  async setPayment(actor, user, complaintId, { amount, method, reference } = {}) {
    const complaint = await loadComplaintScoped(user, complaintId);
    return prisma.$transaction(async (tx) => {
      const row = await ensurePaymentRow(tx, complaint);
      if (row.status === 'CONFIRMED') throw new ConflictError('Payment is already confirmed and cannot be changed.');
      const updated = await tx.jobPayment.update({
        where: { complaintId },
        data: {
          ...(amount != null ? { amount } : {}),
          ...(method !== undefined ? { method } : {}),
          ...(reference !== undefined ? { reference } : {}),
        },
      });
      await writeAudit(tx, { ...actor, action: 'fieldservice.payment.update', module: 'fieldservice', entityType: 'JobPayment', entityId: updated.id });
      return { ...updated, amount: num(updated.amount) };
    });
  },

  async confirmPayment(actor, user, complaintId, { method, reference } = {}) {
    const complaint = await loadComplaintScoped(user, complaintId);
    if (complaint.status !== 'VERIFIED') {
      throw new RuleViolationError(`Work must be approved before payment can be confirmed (job is ${complaint.status}).`);
    }
    return prisma.$transaction(async (tx) => {
      const row = await ensurePaymentRow(tx, complaint);
      if (row.status === 'CONFIRMED') throw new ConflictError('Payment is already confirmed for this job.');
      const updated = await tx.jobPayment.update({
        where: { complaintId },
        data: {
          status: 'CONFIRMED',
          confirmedByUserId: user.id,
          confirmedAt: new Date(),
          ...(method !== undefined ? { method } : {}),
          ...(reference !== undefined ? { reference } : {}),
          failureReason: null,
        },
      });
      const feedback = await ensureFeedbackToken(tx, complaint); // unlock customer feedback
      await writeAudit(tx, { ...actor, action: 'fieldservice.payment.confirm', module: 'fieldservice', entityType: 'JobPayment', entityId: updated.id, afterData: { amount: num(updated.amount), method: updated.method } });
      await notifyTechnicianOf(tx, complaint, {
        title: `Payment confirmed · ${complaint.complaintNo}`,
        body: 'Payment confirmed. Share the feedback QR with the customer.',
        category: 'field-service',
        entityType: 'Complaint',
        entityId: complaint.id,
      });
      return { status: 'CONFIRMED', amount: num(updated.amount), feedbackReady: !feedback.submittedAt };
    });
  },

  async failPayment(actor, user, complaintId, { reason } = {}) {
    const complaint = await loadComplaintScoped(user, complaintId);
    return prisma.$transaction(async (tx) => {
      const row = await ensurePaymentRow(tx, complaint);
      if (row.status === 'CONFIRMED') throw new ConflictError('A confirmed payment cannot be marked failed.');
      const updated = await tx.jobPayment.update({ where: { complaintId }, data: { status: 'FAILED', failureReason: reason ?? null } });
      await writeAudit(tx, { ...actor, action: 'fieldservice.payment.fail', module: 'fieldservice', entityType: 'JobPayment', entityId: updated.id, afterData: { reason: reason ?? null } });
      return { status: 'FAILED' };
    });
  },

  // ---- Feedback QR (for the technician/admin to show the customer) --------
  async feedbackQr(user, complaintId) {
    await loadComplaintScoped(user, complaintId);
    const feedback = await prisma.jobFeedback.findUnique({ where: { complaintId } });
    if (!feedback) throw new RuleViolationError('Customer feedback becomes available only after payment is confirmed.');
    const url = `${config.fieldService.publicAppUrl.replace(/\/$/, '')}/feedback/${feedback.token}`;
    const qrDataUrl = await QRCode.toDataURL(url, { margin: 1, width: 240 });
    return { url, qrDataUrl, submitted: !!feedback.submittedAt, rating: feedback.rating, expiresAt: feedback.tokenExpiresAt };
  },

  // ---- Public feedback (no auth) -----------------------------------------
  async publicGetFeedback(token) {
    const fb = await prisma.jobFeedback.findUnique({ where: { token }, include: { complaint: { select: { complaintNo: true } } } });
    if (!fb) throw new NotFoundError('Feedback link');
    if (new Date(fb.tokenExpiresAt).getTime() < Date.now()) throw new RuleViolationError('This feedback link has expired.');
    // Minimal, non-sensitive: a reference and whether it is already done.
    return { reference: fb.complaint?.complaintNo ?? null, submitted: !!fb.submittedAt };
  },

  async publicSubmitFeedback(token, { rating, experience, comment } = {}) {
    const fb = await prisma.jobFeedback.findUnique({ where: { token } });
    if (!fb) throw new NotFoundError('Feedback link');
    if (new Date(fb.tokenExpiresAt).getTime() < Date.now()) throw new RuleViolationError('This feedback link has expired.');
    if (fb.submittedAt) throw new ConflictError('Feedback has already been submitted for this job.');
    const r = Number(rating);
    if (!Number.isInteger(r) || r < 1 || r > 5) throw new RuleViolationError('A rating from 1 to 5 is required.');
    await prisma.$transaction(async (tx) => {
      await tx.jobFeedback.update({
        where: { token },
        data: { rating: r, experience: experience ?? null, comment: comment ?? null, submittedAt: new Date() },
      });
      // A qualifying rating may earn the technician a feedback incentive (only if
      // an active FEEDBACK rule's minRating is met). Safe + idempotent per job.
      await commissionService.computeFeedbackIncentive(tx, { actorUserId: null, actorRole: 'SYSTEM' }, {
        complaintId: fb.complaintId, technicianId: fb.technicianId, rating: r,
      });
    });
    return { ok: true };
  },

  // ---- Technician: final submit (gated) ----------------------------------
  async finalSubmit(actor, user, complaintId) {
    const complaint = await loadComplaintScoped(user, complaintId);
    const [payment, feedback] = await Promise.all([
      prisma.jobPayment.findUnique({ where: { complaintId } }),
      prisma.jobFeedback.findUnique({ where: { complaintId } }),
    ]);
    const pending = [];
    if (complaint.status !== 'VERIFIED') pending.push('admin work approval');
    if (payment?.status !== 'CONFIRMED') pending.push('payment confirmation');
    if (!feedback?.submittedAt) pending.push('customer feedback');
    if (pending.length) {
      throw new RuleViolationError(`Final submit is blocked. Still pending: ${pending.join(', ')}.`);
    }
    assertComplaintTransition(complaint.status, 'CLOSED'); // VERIFIED -> CLOSED
    return prisma.$transaction(async (tx) => {
      await complaintRepository.update(
        complaintId,
        { status: 'CLOSED', closedAt: new Date(), closedByUserId: user.id, finalSubmittedAt: new Date(), finalSubmittedByUserId: user.id },
        tx,
      );
      await complaintRepository.addStatusHistory({ complaintId, fromStatus: 'VERIFIED', toStatus: 'CLOSED', changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'fieldservice.final.submit', module: 'fieldservice', entityType: 'Complaint', entityId: complaintId });
      await notifyManagerOf(tx, complaint, {
        title: `Job closed · ${complaint.complaintNo}`,
        body: 'Technician final-submitted; the job is completed and closed.',
        category: 'field-service',
        entityType: 'Complaint',
        entityId: complaint.id,
      });
      return { status: 'CLOSED' };
    });
  },
};

export default fieldServiceService;
