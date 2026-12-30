/**
 * Attachment data access. The Attachment model is polymorphic
 * (entityType + entityId, soft FK) so one table serves complaints, visits, job
 * reports, etc. All Prisma access for attachments lives here.
 */
import { prisma } from '../../database/prismaClient.js';

export const attachmentRepository = {
  create(data, client = prisma) {
    return client.attachment.create({ data });
  },
  findById(id, client = prisma) {
    return client.attachment.findUnique({ where: { id } });
  },
  listByEntity({ entityType, entityId }, client = prisma) {
    return client.attachment.findMany({
      where: { entityType, entityId },
      orderBy: { createdAt: 'desc' },
    });
  },
  /** For VISIT attachments, resolve the owning complaint id (for scope checks). */
  findVisit(visitId, client = prisma) {
    return client.visit.findUnique({ where: { id: visitId }, select: { id: true, complaintId: true } });
  },
  findJobReport(reportId, client = prisma) {
    return client.jobReport.findUnique({ where: { id: reportId }, select: { id: true, complaintId: true } });
  },
  createVisitProof(data, client = prisma) {
    return client.visitProof.create({ data });
  },
};

export default attachmentRepository;
