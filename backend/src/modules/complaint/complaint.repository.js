/**
 * Complaint-domain data access: complaints and their children (status history,
 * assignments, visits, OTPs, job reports, part requests, escalations). Queries
 * only — all workflow rules live in the service/lifecycle layers.
 */
import { prisma } from '../../database/prismaClient.js';

const COMPLAINT_INCLUDE = {
  customer: { select: { id: true, customerCode: true, fullName: true, primaryPhone: true } },
  branch: { select: { id: true, name: true } },
  currentAssignment: { include: { technician: { select: { id: true, code: true, userId: true } } } },
  slaPolicy: { select: { id: true, name: true, responseMinutes: true, resolutionHours: true } },
};

export const complaintRepository = {
  create(data, client = prisma) {
    return client.complaint.create({ data });
  },

  findById(id, client = prisma) {
    return client.complaint.findUnique({ where: { id }, include: COMPLAINT_INCLUDE });
  },

  findRawById(id, client = prisma) {
    return client.complaint.findUnique({ where: { id } });
  },

  update(id, data, client = prisma) {
    return client.complaint.update({ where: { id }, data });
  },

  async list({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.complaint.findMany({ where, skip, take, orderBy, include: COMPLAINT_INCLUDE }),
      client.complaint.count({ where }),
    ]);
    return { rows, total };
  },

  addStatusHistory(data, client = prisma) {
    return client.complaintStatusHistory.create({ data });
  },

  listStatusHistory(complaintId, client = prisma) {
    return client.complaintStatusHistory.findMany({ where: { complaintId }, orderBy: { changedAt: 'asc' } });
  },

  // --- Assignments -----------------------------------------------------------
  createAssignment(data, client = prisma) {
    return client.assignment.create({ data });
  },

  findAssignmentById(id, client = prisma) {
    return client.assignment.findUnique({ where: { id } });
  },

  updateAssignment(id, data, client = prisma) {
    return client.assignment.update({ where: { id }, data });
  },

  listAssignments(complaintId, client = prisma) {
    return client.assignment.findMany({ where: { complaintId }, orderBy: { assignedAt: 'asc' } });
  },

  // --- Visits ----------------------------------------------------------------
  createVisit(data, client = prisma) {
    return client.visit.create({ data });
  },

  findVisitById(id, client = prisma) {
    return client.visit.findUnique({ where: { id } });
  },

  updateVisit(id, data, client = prisma) {
    return client.visit.update({ where: { id }, data });
  },

  async maxVisitNo(complaintId, client = prisma) {
    const agg = await client.visit.aggregate({ where: { complaintId }, _max: { visitNo: true } });
    return agg._max.visitNo ?? 0;
  },

  countPrimaryProofs(visitId, client = prisma) {
    return client.visitProof.count({ where: { visitId, isPrimary: true } });
  },

  countComplaintPrimaryProofs(complaintId, client = prisma) {
    return client.visitProof.count({ where: { isPrimary: true, visit: { complaintId } } });
  },

  createVisitProof(data, client = prisma) {
    return client.visitProof.create({ data });
  },

  // --- OTP -------------------------------------------------------------------
  findPendingOtp(visitId, purpose, client = prisma) {
    return client.otpVerification.findFirst({ where: { visitId, purpose, status: 'PENDING' } });
  },

  createOtp(data, client = prisma) {
    return client.otpVerification.create({ data });
  },

  updateOtp(id, data, client = prisma) {
    return client.otpVerification.update({ where: { id }, data });
  },

  // --- Job reports -----------------------------------------------------------
  createJobReport(data, client = prisma) {
    return client.jobReport.create({ data });
  },

  findJobReportById(id, client = prisma) {
    return client.jobReport.findUnique({ where: { id } });
  },

  updateJobReport(id, data, client = prisma) {
    return client.jobReport.update({ where: { id }, data });
  },

  // --- Part requests ---------------------------------------------------------
  createPartRequest(data, client = prisma) {
    return client.partRequest.create({ data });
  },

  findPartRequestById(id, client = prisma) {
    return client.partRequest.findUnique({ where: { id } });
  },

  updatePartRequest(id, data, client = prisma) {
    return client.partRequest.update({ where: { id }, data });
  },

  // --- Escalations -----------------------------------------------------------
  createEscalation(data, client = prisma) {
    return client.escalation.create({ data });
  },

  findEscalationById(id, client = prisma) {
    return client.escalation.findUnique({ where: { id } });
  },

  updateEscalation(id, data, client = prisma) {
    return client.escalation.update({ where: { id }, data });
  },

  addEscalationHistory(data, client = prisma) {
    return client.escalationHistory.create({ data });
  },

  findOpenEscalationForComplaint(complaintId, client = prisma) {
    return client.escalation.findFirst({ where: { complaintId, status: { in: ['OPEN', 'IN_PROGRESS'] } } });
  },

  // --- Technician lookup (for assignment) ------------------------------------
  findTechnicianById(id, client = prisma) {
    return client.technician.findUnique({ where: { id }, select: { id: true, userId: true, status: true, branchId: true } });
  },

  findTechnicianByUserId(userId, client = prisma) {
    return client.technician.findUnique({ where: { userId }, select: { id: true, userId: true, status: true, branchId: true } });
  },

  // --- SLA policy resolution -------------------------------------------------
  findApplicableSlaPolicy({ complaintTypeId, priority }, client = prisma) {
    // Most specific first: match complaintType + priority, then either, then any active.
    return client.slaPolicy.findFirst({
      where: {
        isActive: true,
        validFrom: { lte: new Date() },
        OR: [
          { complaintTypeId: complaintTypeId ?? undefined, priority: priority ?? undefined },
          { complaintTypeId: complaintTypeId ?? undefined, priority: null },
          { complaintTypeId: null, priority: priority ?? undefined },
          { complaintTypeId: null, priority: null },
        ],
      },
      orderBy: [{ complaintTypeId: 'desc' }, { priority: 'desc' }],
    });
  },

  // --- SLA sweep -------------------------------------------------------------
  findSlaBreachCandidates(now, limit, client = prisma) {
    return client.complaint.findMany({
      where: {
        slaBreached: false,
        status: { notIn: ['CLOSED', 'CANCELLED', 'VERIFIED', 'COMPLETED'] },
        OR: [{ slaResolutionDueAt: { lt: now } }, { slaResponseDueAt: { lt: now } }],
      },
      select: { id: true, branchId: true, slaResolutionDueAt: true, slaResponseDueAt: true, status: true },
      take: limit,
    });
  },
};

export default complaintRepository;
