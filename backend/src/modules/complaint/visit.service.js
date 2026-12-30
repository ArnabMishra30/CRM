/**
 * Visit + OTP service.
 *
 * GPS is captured on check-in/check-out and stored as a SUPPORTING VisitProof
 * only — it is never a primary proof and never the sole proof of a visit
 * (Prompt 4 invariant). Completion requires a PRIMARY proof (OTP / PHOTO /
 * SIGNATURE), enforced in jobReport.service.js.
 *
 * OTP controls (Prompt 3.1): expiry, max wrong attempts (then FAILED), resend
 * throttle (count + cooldown), one PENDING per (visit, purpose) — the last is
 * also guaranteed by a PostgreSQL partial unique index. An OTP is single-use:
 * once VERIFIED it is consumed and cannot be replayed. Codes are hashed at rest
 * and never logged; the raw code is returned to the caller only outside
 * production (no SMS provider is wired, so this is the test/dev path).
 */
import { createHash, randomInt } from 'node:crypto';
import { prisma } from '../../database/prismaClient.js';
import { complaintRepository } from './complaint.repository.js';
import { complaintService } from './complaint.service.js';
import { publicAttachment } from '../attachment/attachment.service.js';
import { assertVisitTransition, assertComplaintTransition } from './complaint.lifecycle.js';
import { writeAudit } from '../../lib/audit.js';
import { enqueue } from '../../events/outbox.js';
import { notifyUser } from '../../events/notify.js';
import { classifyReach } from '../../lib/geo.js';
import { config } from '../../config/index.js';
import { NotFoundError, RuleViolationError, ForbiddenError, ErrorCodes } from '../../lib/errors.js';

const PRIMARY_PROOF_TYPES = new Set(['OTP', 'PHOTO', 'SIGNATURE']);

/**
 * Notify the manager responsible for a job of a field-service event. Recipient
 * is the assigner (who assigned the technician), falling back to whoever logged
 * the complaint. If neither is known we send nothing rather than invent a
 * recipient. Runs inside the caller's transaction (atomic with the state change).
 */
async function notifyJobManager(tx, complaint, payload) {
  let recipientId = complaint.loggedByUserId ?? null;
  if (complaint.currentAssignmentId) {
    const a = await tx.assignment.findUnique({
      where: { id: complaint.currentAssignmentId },
      select: { assignedByUserId: true },
    });
    recipientId = a?.assignedByUserId ?? recipientId;
  }
  if (recipientId) await notifyUser(tx, { userId: recipientId, ...payload });
}

function hashCode(visitId, purpose, code) {
  return createHash('sha256').update(`${visitId}:${purpose}:${code}`).digest('hex');
}

function generateNumericCode(length) {
  let out = '';
  for (let i = 0; i < length; i += 1) out += String(randomInt(0, 10));
  return out;
}

function maskPhone(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

async function loadVisitForActor(user, visitId, { mustBeVisitTech = false } = {}) {
  const visit = await complaintRepository.findVisitById(visitId);
  if (!visit) throw new NotFoundError('Visit');
  const complaint = await complaintService.getById(user, visit.complaintId); // scope check
  if (mustBeVisitTech) {
    const tech = await complaintRepository.findTechnicianById(visit.technicianId);
    if (!tech || tech.userId !== user.id) {
      throw new ForbiddenError('Only the visiting technician can perform this action', ErrorCodes.OUT_OF_SCOPE);
    }
  }
  return { visit, complaint };
}

export const visitService = {
  /** List visits for a complaint (scope-checked), with proofs + uploaded evidence. */
  async listForComplaint(user, complaintId) {
    await complaintService.getById(user, complaintId); // scope check
    const visits = await prisma.visit.findMany({
      where: { complaintId },
      orderBy: { visitNo: 'asc' },
      include: {
        proofs: true,
        technician: { select: { id: true, code: true } },
      },
    });
    const ids = visits.map((v) => v.id);
    const atts = ids.length
      ? await prisma.attachment.findMany({ where: { entityType: 'VISIT', entityId: { in: ids } }, orderBy: { createdAt: 'desc' } })
      : [];
    const byVisit = new Map();
    for (const a of atts) {
      if (!byVisit.has(a.entityId)) byVisit.set(a.entityId, []);
      byVisit.get(a.entityId).push(publicAttachment(a));
    }
    return visits.map((v) => ({ ...v, attachments: byVisit.get(v.id) ?? [] }));
  },

  async schedule(actor, user, complaintId, { scheduledAt, technicianId }) {
    const complaint = await complaintService.getById(user, complaintId);
    if (!['ACCEPTED', 'IN_PROGRESS', 'PARTS_PENDING', 'ON_HOLD_REPLACEMENT'].includes(complaint.status)) {
      throw new RuleViolationError(`Cannot schedule a visit while complaint is ${complaint.status}`);
    }
    const techId = technicianId ?? complaint.currentAssignment?.technicianId;
    if (!techId) throw new RuleViolationError('No technician to assign the visit to');

    return prisma.$transaction(async (tx) => {
      const visitNo = (await complaintRepository.maxVisitNo(complaintId, tx)) + 1;
      const visit = await complaintRepository.createVisit(
        { complaintId, assignmentId: complaint.currentAssignmentId ?? null, technicianId: techId, visitNo, status: 'SCHEDULED', scheduledAt: scheduledAt ?? null },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'visit.schedule', module: 'complaint', entityType: 'Visit', entityId: visit.id, afterData: { complaintId, visitNo } });
      return visit;
    });
  },

  /**
   * Field-service: mark the technician has REACHED the customer. Optional finer
   * step before starting work; records a server timestamp and a SUPPORTING GPS
   * proof (GPS is never a primary proof; denial of location is preserved as the
   * simple absence of coordinates, never faked).
   */
  async markReached(actor, user, visitId, { latitude, longitude, accuracy } = {}) {
    const { visit, complaint } = await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    assertVisitTransition(visit.status, 'REACHED');
    // Verify the reach location against the customer's registered service
    // address. Outcome is explicit and never fabricated: a missing coordinate
    // (GPS denied / un-geocoded address) yields LOCATION_UNAVAILABLE.
    let addr = null;
    if (complaint.serviceAddressId) {
      addr = await prisma.customerAddress.findUnique({
        where: { id: complaint.serviceAddressId },
        select: { latitude: true, longitude: true },
      });
    }
    const { status: reachVerification, distanceMeters } = classifyReach({
      lat: latitude,
      lng: longitude,
      addrLat: addr?.latitude,
      addrLng: addr?.longitude,
      radiusMeters: config.fieldService.reachAllowedRadiusM,
    });
    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateVisit(
        visitId,
        {
          status: 'REACHED',
          reachedAt: new Date(),
          checkInLat: latitude ?? visit.checkInLat,
          checkInLng: longitude ?? visit.checkInLng,
          checkInAccuracy: accuracy ?? visit.checkInAccuracy,
          reachVerification,
          reachDistanceMeters: distanceMeters,
        },
        tx,
      );
      if (latitude != null && longitude != null) {
        await complaintRepository.createVisitProof({ visitId, proofType: 'GPS', latitude, longitude, isPrimary: false, note: 'reached' }, tx);
        await tx.technicianLocation.create({
          data: { technicianId: visit.technicianId, complaintId: complaint.id, visitId, latitude, longitude, accuracy: accuracy ?? null, source: 'REACHED', recordedAt: new Date() },
        });
      }
      await writeAudit(tx, { ...actor, action: 'visit.reached', module: 'complaint', entityType: 'Visit', entityId: visitId, afterData: { reachVerification, distanceMeters } });
      await notifyJobManager(tx, complaint, {
        title: `Technician reached · ${complaint.complaintNo}`,
        body: `Reach ${reachVerification}${distanceMeters != null ? ` (~${Math.round(distanceMeters)} m from address)` : ''}.`,
        category: 'field-service',
        entityType: 'Complaint',
        entityId: complaint.id,
      });
      return { ...updated, reachVerification, reachDistanceMeters: distanceMeters };
    });
  },

  /**
   * Field-service: START work. Sets workStartedAt (and checkInAt if not already
   * set via the legacy check-in), records initial observations, and advances the
   * complaint ACCEPTED -> IN_PROGRESS. Before-photos are uploaded separately as
   * VISIT attachments.
   */
  async startWork(actor, user, visitId, { latitude, longitude, workNotes } = {}) {
    const { visit, complaint } = await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    assertVisitTransition(visit.status, 'IN_PROGRESS');
    // Guided flow: work may start only after a successful reach verification or
    // an authorized admin override. (Configurable; the legacy direct check-in
    // path is unaffected.)
    if (
      config.fieldService.reachVerificationEnforced &&
      !['VERIFIED', 'MANUAL_ADMIN_OVERRIDE'].includes(visit.reachVerification ?? '')
    ) {
      throw new RuleViolationError(
        `Work cannot start until the reach location is verified (reach is ${visit.reachVerification ?? 'not marked'}). An admin override is required to proceed.`,
      );
    }
    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateVisit(
        visitId,
        {
          status: 'IN_PROGRESS',
          workStartedAt: new Date(),
          checkInAt: visit.checkInAt ?? new Date(),
          checkInLat: latitude ?? visit.checkInLat,
          checkInLng: longitude ?? visit.checkInLng,
          workNotes: workNotes ?? visit.workNotes,
        },
        tx,
      );
      if (latitude != null && longitude != null) {
        await complaintRepository.createVisitProof({ visitId, proofType: 'GPS', latitude, longitude, isPrimary: false, note: 'work-start' }, tx);
      }
      if (complaint.status === 'ACCEPTED') {
        await complaintRepository.update(complaint.id, { status: 'IN_PROGRESS' }, tx);
        await complaintRepository.addStatusHistory({ complaintId: complaint.id, fromStatus: 'ACCEPTED', toStatus: 'IN_PROGRESS', changedByUserId: user.id }, tx);
      }
      await writeAudit(tx, { ...actor, action: 'visit.work.start', module: 'complaint', entityType: 'Visit', entityId: visitId });
      return updated;
    });
  },

  /**
   * Field-service: COMPLETE work. Sets workCompletedAt (+ checkOutAt) and records
   * completion notes. This is the finer-grained twin of check-out; Manager
   * verification and complaint closure remain governed by the existing lifecycle.
   */
  async completeWork(actor, user, visitId, { latitude, longitude, workNotes } = {}) {
    const { visit, complaint } = await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    assertVisitTransition(visit.status, 'DONE');
    // Guided completion-evidence gate: a completion description + at least one
    // uploaded completion photo (secure attachment on the visit) are mandatory.
    if (!workNotes || !String(workNotes).trim()) {
      throw new RuleViolationError('A work completion description is required.');
    }
    const photoCount = await prisma.attachment.count({ where: { entityType: 'VISIT', entityId: visitId } });
    if (photoCount < 1) {
      throw new RuleViolationError('At least one completion photo must be uploaded before submitting.');
    }
    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateVisit(
        visitId,
        { status: 'DONE', workCompletedAt: new Date(), checkOutAt: visit.checkOutAt ?? new Date(), checkOutLat: latitude ?? visit.checkOutLat, checkOutLng: longitude ?? visit.checkOutLng, workNotes },
        tx,
      );
      if (latitude != null && longitude != null) {
        await complaintRepository.createVisitProof({ visitId, proofType: 'GPS', latitude, longitude, isPrimary: false, note: 'work-complete' }, tx);
      }
      // Advance the complaint to COMPLETED (completion submitted, awaiting admin
      // verification). Closure stays governed by the existing lifecycle.
      if (complaint.status === 'IN_PROGRESS') {
        assertComplaintTransition(complaint.status, 'COMPLETED');
        await complaintRepository.update(complaint.id, { status: 'COMPLETED' }, tx);
        await complaintRepository.addStatusHistory({ complaintId: complaint.id, fromStatus: 'IN_PROGRESS', toStatus: 'COMPLETED', changedByUserId: user.id }, tx);
      }
      await writeAudit(tx, { ...actor, action: 'visit.work.complete', module: 'complaint', entityType: 'Visit', entityId: visitId });
      await notifyJobManager(tx, complaint, {
        title: `Completion submitted · ${complaint.complaintNo}`,
        body: 'Work completed and submitted for admin verification.',
        category: 'field-service',
        entityType: 'Complaint',
        entityId: complaint.id,
      });
      return updated;
    });
  },

  async checkIn(actor, user, visitId, { latitude, longitude, accuracy }) {
    const { visit, complaint } = await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    assertVisitTransition(visit.status, 'IN_PROGRESS');

    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateVisit(
        visitId,
        { status: 'IN_PROGRESS', checkInAt: new Date(), checkInLat: latitude ?? null, checkInLng: longitude ?? null, checkInAccuracy: accuracy ?? null },
        tx,
      );
      if (latitude != null && longitude != null) {
        // Supporting proof ONLY — GPS can never be primary.
        await complaintRepository.createVisitProof({ visitId, proofType: 'GPS', latitude, longitude, isPrimary: false, note: 'check-in' }, tx);
      }
      if (complaint.status === 'ACCEPTED') {
        await complaintRepository.update(complaint.id, { status: 'IN_PROGRESS' }, tx);
        await complaintRepository.addStatusHistory({ complaintId: complaint.id, fromStatus: 'ACCEPTED', toStatus: 'IN_PROGRESS', changedByUserId: user.id }, tx);
      }
      await writeAudit(tx, { ...actor, action: 'visit.checkin', module: 'complaint', entityType: 'Visit', entityId: visitId });
      return updated;
    });
  },

  async checkOut(actor, user, visitId, { latitude, longitude, workNotes }) {
    const { visit } = await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    assertVisitTransition(visit.status, 'DONE');

    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateVisit(
        visitId,
        { status: 'DONE', checkOutAt: new Date(), checkOutLat: latitude ?? null, checkOutLng: longitude ?? null, workNotes: workNotes ?? visit.workNotes },
        tx,
      );
      if (latitude != null && longitude != null) {
        await complaintRepository.createVisitProof({ visitId, proofType: 'GPS', latitude, longitude, isPrimary: false, note: 'check-out' }, tx);
      }
      await writeAudit(tx, { ...actor, action: 'visit.checkout', module: 'complaint', entityType: 'Visit', entityId: visitId });
      return updated;
    });
  },

  async abort(actor, user, visitId, { abortReasonId, note }) {
    const { visit } = await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    assertVisitTransition(visit.status, 'ABORTED');
    return prisma.$transaction(async (tx) => {
      const updated = await complaintRepository.updateVisit(visitId, { status: 'ABORTED', abortReasonId: abortReasonId ?? null, workNotes: note ?? visit.workNotes }, tx);
      await writeAudit(tx, { ...actor, action: 'visit.abort', module: 'complaint', entityType: 'Visit', entityId: visitId, afterData: { abortReasonId: abortReasonId ?? null } });
      return updated;
    });
  },

  async addProof(actor, user, visitId, { proofType, attachmentId, isPrimary, latitude, longitude, note }) {
    await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    // GPS is never primary; only OTP/PHOTO/SIGNATURE can be primary.
    const primary = proofType !== 'GPS' && Boolean(isPrimary) && PRIMARY_PROOF_TYPES.has(proofType);
    return prisma.$transaction(async (tx) => {
      const proof = await complaintRepository.createVisitProof(
        { visitId, proofType, attachmentId: attachmentId ?? null, isPrimary: primary, latitude: latitude ?? null, longitude: longitude ?? null, note: note ?? null },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'visit.proof.add', module: 'complaint', entityType: 'VisitProof', entityId: proof.id, afterData: { proofType, isPrimary: primary } });
      return proof;
    });
  },

  // --- OTP -------------------------------------------------------------------
  async generateOtp(actor, user, visitId, { purpose = 'VISIT_CONFIRM', phone }) {
    const { visit } = await loadVisitForActor(user, visitId, { mustBeVisitTech: true });

    const existing = await complaintRepository.findPendingOtp(visitId, purpose);
    if (existing && existing.expiresAt > new Date()) {
      throw new RuleViolationError('An OTP is already pending for this visit; resend or wait for it to expire');
    }

    const code = generateNumericCode(config.otp.length);
    const result = await prisma.$transaction(async (tx) => {
      if (existing) await complaintRepository.updateOtp(existing.id, { status: 'EXPIRED' }, tx);
      const otp = await complaintRepository.createOtp(
        {
          visitId,
          phoneMasked: maskPhone(phone),
          codeHash: hashCode(visitId, purpose, code),
          purpose,
          status: 'PENDING',
          maxAttempts: config.otp.maxAttempts,
          lastSentAt: new Date(),
          expiresAt: new Date(Date.now() + config.otp.ttlMinutes * 60_000),
        },
        tx,
      );
      await enqueue(tx, {
        eventType: 'notification.sms',
        aggregateType: 'OtpVerification',
        aggregateId: otp.id,
        payload: { to: maskPhone(phone), purpose }, // code is NOT placed in the event payload
      });
      await writeAudit(tx, { ...actor, action: 'otp.generate', module: 'complaint', entityType: 'OtpVerification', entityId: otp.id, afterData: { visitId, purpose } });
      return otp;
    });

    // Raw code returned only outside production (no live SMS provider).
    return { otpId: result.id, expiresAt: result.expiresAt, code: config.isProd ? undefined : code };
  },

  async resendOtp(actor, user, visitId, { purpose = 'VISIT_CONFIRM', phone } = {}) {
    await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    const otp = await complaintRepository.findPendingOtp(visitId, purpose);
    if (!otp) throw new NotFoundError('Pending OTP');
    if (otp.resendCount >= otp.maxResends) throw new RuleViolationError('OTP resend limit reached');
    if (otp.lastSentAt && Date.now() - otp.lastSentAt.getTime() < config.otp.resendCooldownSeconds * 1000) {
      throw new RuleViolationError('Please wait before requesting another OTP');
    }

    const code = generateNumericCode(config.otp.length);
    const updated = await prisma.$transaction(async (tx) => {
      const row = await complaintRepository.updateOtp(
        otp.id,
        {
          codeHash: hashCode(visitId, purpose, code),
          resendCount: { increment: 1 },
          lastSentAt: new Date(),
          attempts: 0,
          expiresAt: new Date(Date.now() + config.otp.ttlMinutes * 60_000),
          ...(phone ? { phoneMasked: maskPhone(phone) } : {}),
        },
        tx,
      );
      await enqueue(tx, { eventType: 'notification.sms', aggregateType: 'OtpVerification', aggregateId: otp.id, payload: { to: row.phoneMasked, purpose } });
      await writeAudit(tx, { ...actor, action: 'otp.resend', module: 'complaint', entityType: 'OtpVerification', entityId: otp.id });
      return row;
    });
    return { otpId: updated.id, expiresAt: updated.expiresAt, code: config.isProd ? undefined : code };
  },

  async verifyOtp(actor, user, visitId, { purpose = 'VISIT_CONFIRM', code }) {
    await loadVisitForActor(user, visitId, { mustBeVisitTech: true });
    const otp = await complaintRepository.findPendingOtp(visitId, purpose);
    if (!otp) throw new NotFoundError('Pending OTP');

    if (otp.expiresAt <= new Date()) {
      await complaintRepository.updateOtp(otp.id, { status: 'EXPIRED' });
      throw new RuleViolationError('OTP has expired; request a new one');
    }

    const matches = hashCode(visitId, purpose, code) === otp.codeHash;
    const attempts = otp.attempts + 1;

    if (!matches) {
      const exhausted = attempts >= otp.maxAttempts;
      await complaintRepository.updateOtp(otp.id, { attempts, ...(exhausted ? { status: 'FAILED' } : {}) });
      await writeAudit(prisma, { ...actor, action: 'otp.verify.failed', module: 'complaint', entityType: 'OtpVerification', entityId: otp.id, outcome: 'DENIED', afterData: { attempts, exhausted } });
      throw new RuleViolationError(exhausted ? 'OTP failed: too many incorrect attempts' : 'Incorrect OTP');
    }

    return prisma.$transaction(async (tx) => {
      const now = new Date();
      await complaintRepository.updateOtp(otp.id, { status: 'VERIFIED', attempts, verifiedAt: now, consumedAt: now }, tx);
      // Verified OTP becomes a PRIMARY visit proof.
      const proof = await complaintRepository.createVisitProof(
        { visitId, proofType: 'OTP', otpVerificationId: otp.id, isPrimary: true, note: purpose },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'otp.verify.success', module: 'complaint', entityType: 'OtpVerification', entityId: otp.id });
      return { verified: true, proofId: proof.id };
    });
  },
};

export default visitService;
