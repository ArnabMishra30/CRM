/**
 * Attachment HTTP controllers. Upload accepts multipart (file + metadata fields);
 * content streams bytes through an authenticated handler. The internal storage
 * `fileKey` is NEVER exposed to clients — they reference an attachment by id and
 * fetch bytes from the content endpoint.
 */
import { attachmentService, publicAttachment as serialize } from './attachment.service.js';
import { auditContextFromRequest } from '../../lib/audit.js';
import { sendSuccess, sendCreated } from '../../lib/apiResponse.js';

export const attachmentController = {
  async upload(req, res) {
    const actor = auditContextFromRequest(req);
    const att = await attachmentService.upload(actor, req.user, {
      ...req.body,
      file: req.file,
    });
    return sendCreated(res, serialize(att));
  },

  async list(req, res) {
    const rows = await attachmentService.list(req.user, req.validatedQuery);
    return sendSuccess(res, { attachments: rows.map(serialize) });
  },

  async getMeta(req, res) {
    const att = await attachmentService.getMeta(req.user, req.params.id);
    return sendSuccess(res, serialize(att));
  },

  async content(req, res) {
    const { attachment, stream } = await attachmentService.getForDownload(req.user, req.params.id);
    const disposition = req.validatedQuery?.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', attachment.mimeType || 'application/octet-stream');
    if (attachment.sizeBytes) res.setHeader('Content-Length', String(attachment.sizeBytes));
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(attachment.fileName)}"`);
    // Private evidence — never cache in shared caches, never content-type sniff.
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
      else res.destroy();
    });
    stream.pipe(res);
  },
};

export default attachmentController;
