/**
 * Attachment routes.
 *   POST /attachments               upload evidence (multipart)   complaint:work
 *   GET  /attachments?entityType&entityId   list metadata         complaint:read
 *   GET  /attachments/:id           one attachment's metadata     complaint:read
 *   GET  /attachments/:id/content   stream bytes (preview/dl)     complaint:read
 *
 * Record-level scope (the owning complaint's branch/dealer/self) is enforced in
 * the service for every operation, so a technician only reaches their own jobs.
 */
import { Router } from 'express';
import { attachmentController as c } from './attachment.controller.js';
import * as v from './attachment.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { uploadSingle } from '../../middlewares/upload.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const attachmentRouter = Router();
attachmentRouter.use(authenticate);
const P = requirePermission;

attachmentRouter.post('/', P('complaint:work'), uploadSingle('file'), validate(v.uploadSchema), asyncHandler(c.upload));
attachmentRouter.get('/', P('complaint:read'), validate(v.listAttachmentsSchema), asyncHandler(c.list));
attachmentRouter.get('/:id', P('complaint:read'), validate(v.attachmentIdParam), asyncHandler(c.getMeta));
attachmentRouter.get('/:id/content', P('complaint:read'), validate(v.contentSchema), asyncHandler(c.content));

export default attachmentRouter;
