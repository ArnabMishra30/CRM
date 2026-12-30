/**
 * Document HTTP controller. Streams a generated PDF with the correct content type
 * and an inline (preview) or attachment (download) disposition. Private documents
 * are never cached by shared caches and never content-type sniffed.
 */
import { documentService } from './document.service.js';
import { auditContextFromRequest } from '../../lib/audit.js';

export const documentController = {
  async generate(req, res) {
    const actor = auditContextFromRequest(req);
    const { type, id } = req.params;
    const { filename, buffer } = await documentService.generate(actor, req.user, type, id);
    const disposition = req.validatedQuery?.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Content-Disposition', `${disposition}; filename="${encodeURIComponent(filename)}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).end(buffer);
  },
};

export default documentController;
