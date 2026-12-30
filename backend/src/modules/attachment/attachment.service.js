/**
 * Attachment service — persistent, secured file evidence.
 *
 * Supported entity types in Phase 1 are the complaint-service domain:
 *   COMPLAINT, VISIT, JOB_REPORT.
 * Every one resolves to an owning complaint, and access (upload / list /
 * download) is gated by that complaint's record-level scope via
 * complaintService.getById (branch / dealer / self) — the SAME check used
 * everywhere else, so a technician only ever touches their own jobs.
 *
 * Security properties:
 *   - MIME is both allow-listed (config) AND magic-byte sniffed; the declared
 *     type must match the sniffed type, so a .exe renamed .jpg is rejected.
 *   - Storage keys are generated server-side (date-bucketed + random id); the
 *     client never supplies a path. Bytes are written through the storage port.
 *   - A sha256 checksum is stored for integrity.
 *   - Downloads stream through an authenticated controller; nothing is served
 *     from a public/static mount.
 *   - Every upload writes an audit row (no secrets, no bytes).
 */
import { createHash } from 'node:crypto';
import { nanoid } from 'nanoid';
import { prisma } from '../../database/prismaClient.js';
import { attachmentRepository } from './attachment.repository.js';
import { complaintService } from '../complaint/complaint.service.js';
import { salesRepository } from '../sales/sales.repository.js';
import { getStorage, sniffMime, extForMime } from '../../lib/storage/index.js';
import { config } from '../../config/index.js';
import { writeAudit } from '../../lib/audit.js';
import { isGlobal } from '../../lib/scope.js';
import { NotFoundError, RuleViolationError, ForbiddenError, ErrorCodes } from '../../lib/errors.js';

const ENTITY_TYPES = ['COMPLAINT', 'VISIT', 'JOB_REPORT', 'QUOTATION', 'SALE'];

/** Assert the user may touch a quotation/sale record (branch or own-technician). */
async function assertSalesScope(user, record) {
  if (!record) throw new NotFoundError('Record');
  if (isGlobal(user)) return;
  if (record.branchId != null && user.scopes?.branchIds?.has(record.branchId)) return;
  if (user.scopes?.self) {
    const own = await salesRepository.technicianByUserId(user.id);
    if (own && own.id === record.technicianId) return;
  }
  throw new ForbiddenError('This record is outside your access scope', ErrorCodes.OUT_OF_SCOPE);
}

/** Resolve the owning complaint id for a (scoped) entity and assert access. */
async function resolveComplaintForScope(user, entityType, entityId) {
  if (entityType === 'COMPLAINT') {
    const complaint = await complaintService.getById(user, entityId); // asserts scope or throws
    return complaint.id;
  }
  if (entityType === 'VISIT') {
    const visit = await attachmentRepository.findVisit(entityId);
    if (!visit) throw new NotFoundError('Visit');
    await complaintService.getById(user, visit.complaintId);
    return visit.complaintId;
  }
  if (entityType === 'JOB_REPORT') {
    const report = await attachmentRepository.findJobReport(entityId);
    if (!report) throw new NotFoundError('Job report');
    await complaintService.getById(user, report.complaintId);
    return report.complaintId;
  }
  if (entityType === 'QUOTATION') {
    await assertSalesScope(user, await salesRepository.quotationScopeInfo(entityId));
    return null; // quotations are not complaint-owned
  }
  if (entityType === 'SALE') {
    await assertSalesScope(user, await salesRepository.saleScopeInfo(entityId));
    return null;
  }
  throw new RuleViolationError(`Unsupported attachment entityType: ${entityType}`);
}

export const attachmentService = {
  ENTITY_TYPES,

  /**
   * Validate + persist an uploaded file and its Attachment row.
   * @param file multer file: { buffer, mimetype, originalname, size }
   */
  async upload(actor, user, { entityType, entityId, category, asProof, latitude, longitude, capturedAt, file }) {
    if (!file || !file.buffer) throw new RuleViolationError('No file was uploaded');

    // 1) Size (multer also enforces; this is defence-in-depth + a clear message).
    if (file.size > config.storage.maxBytes) {
      throw new RuleViolationError(`File exceeds the maximum size of ${config.storage.maxBytes} bytes`);
    }

    // 2) MIME allow-list + magic-byte sniff; declared must equal sniffed.
    const sniffed = sniffMime(file.buffer);
    if (!sniffed) throw new RuleViolationError('Unsupported or unrecognised file type');
    if (!config.storage.allowedMime.includes(sniffed)) {
      throw new RuleViolationError(`File type ${sniffed} is not allowed`);
    }
    if (file.mimetype && file.mimetype !== sniffed) {
      throw new RuleViolationError(`Declared type (${file.mimetype}) does not match file content (${sniffed})`);
    }

    // 3) Scope — resolve + assert the owning complaint is in the user's scope.
    const complaintId = await resolveComplaintForScope(user, entityType, entityId);

    // 4) Server-side key + checksum.
    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const fileKey = `${yyyy}/${mm}/${nanoid(24)}.${extForMime(sniffed)}`;
    const checksum = createHash('sha256').update(file.buffer).digest('hex');

    // 5) Store bytes, then persist metadata (store first so a DB failure never
    //    leaves a dangling row pointing at nothing).
    const storage = getStorage();
    await storage.put({ buffer: file.buffer, key: fileKey });

    try {
      const attachment = await prisma.$transaction(async (tx) => {
        const created = await attachmentRepository.create(
          {
            entityType,
            entityId,
            category: category ?? null,
            fileKey,
            fileName: sanitizeName(file.originalname),
            mimeType: sniffed,
            sizeBytes: file.size,
            checksum,
            latitude: latitude ?? null,
            longitude: longitude ?? null,
            capturedAt: capturedAt ?? null,
            uploadedByUserId: user.id,
          },
          tx,
        );

        // For a VISIT photo/signature, optionally record a PRIMARY VisitProof so
        // it counts toward the completion gate (OTP OR photo are primary proofs;
        // GPS is never primary). This never bypasses Manager verification.
        if (entityType === 'VISIT' && asProof && (category === 'PHOTO' || category === 'SIGNATURE')) {
          await attachmentRepository.createVisitProof(
            {
              visitId: entityId,
              proofType: category === 'SIGNATURE' ? 'SIGNATURE' : 'PHOTO',
              attachmentId: created.id,
              latitude: latitude ?? null,
              longitude: longitude ?? null,
              isPrimary: true,
            },
            tx,
          );
        }

        await writeAudit(tx, {
          ...actor,
          action: 'attachment.upload',
          module: 'attachment',
          entityType,
          entityId,
          afterData: {
            attachmentId: created.id,
            complaintId,
            category: created.category,
            mimeType: created.mimeType,
            sizeBytes: created.sizeBytes,
            checksum,
          },
        });
        return created;
      });
      return attachment;
    } catch (err) {
      // Compensate: remove the stored bytes if the metadata write failed.
      await getStorage().remove(fileKey);
      throw err;
    }
  },

  /** List attachment metadata for a scoped entity (no bytes). */
  async list(user, { entityType, entityId }) {
    await resolveComplaintForScope(user, entityType, entityId);
    return attachmentRepository.listByEntity({ entityType, entityId });
  },

  /** Load one attachment's metadata, asserting scope via its owning entity. */
  async getMeta(user, id) {
    const att = await attachmentRepository.findById(id);
    if (!att) throw new NotFoundError('Attachment');
    await resolveComplaintForScope(user, att.entityType, att.entityId);
    return att;
  },

  /** Resolve an attachment + a readable stream for authorized download/preview. */
  async getForDownload(user, id) {
    const att = await this.getMeta(user, id);
    const storage = getStorage();
    const stat = await storage.stat(att.fileKey);
    if (!stat.exists) throw new NotFoundError('Stored file');
    return { attachment: att, stream: storage.createReadStream(att.fileKey) };
  },
};

/** Client-facing attachment shape — omits the internal storage key. */
export function publicAttachment(a) {
  return {
    id: a.id,
    entityType: a.entityType,
    entityId: a.entityId,
    category: a.category,
    fileName: a.fileName,
    mimeType: a.mimeType,
    sizeBytes: a.sizeBytes,
    checksum: a.checksum,
    latitude: a.latitude,
    longitude: a.longitude,
    capturedAt: a.capturedAt,
    uploadedByUserId: a.uploadedByUserId,
    createdAt: a.createdAt,
    contentUrl: `/api/v1/attachments/${a.id}/content`,
  };
}

/** Keep a human-friendly display name but strip path and control chars. */
function sanitizeName(name) {
  if (!name || typeof name !== 'string') return 'upload';
  const base = name.replace(/[\\/]/g, '_').replace(/[\u0000-\u001f]/g, '').trim();
  return base.slice(0, 180) || 'upload';
}

export default attachmentService;
