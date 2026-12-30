/**
 * Document routes: GET /documents/:type/:id → a generated PDF (inline, or
 * ?download=1 as an attachment). The permission required depends on the document
 * type (a tax invoice needs finance:read, a job sheet needs complaint:read), so
 * authorization is resolved per-type here; record-level branch/dealer scope is
 * enforced in the loader before any bytes are produced.
 */
import { Router } from 'express';
import { documentController } from './document.controller.js';
import { permissionFor } from './document.service.js';
import { generateSchema } from './document.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { permissionSatisfies } from '../rbac/rbac.service.js';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { ForbiddenError, ValidationError, ErrorCodes } from '../../lib/errors.js';

function authorizeByType(req, _res, next) {
  const perm = permissionFor(req.params.type);
  if (!perm) return next(new ValidationError(`Unknown document type "${req.params.type}"`));
  if (!permissionSatisfies(req.user.permissions, perm)) {
    return next(new ForbiddenError(`Missing required permission: ${perm}`, ErrorCodes.FORBIDDEN, { required: [perm] }));
  }
  next();
}

export const documentRouter = Router();
documentRouter.use(authenticate);
// validate (which also enum-checks :type) runs first, then the per-type gate.
documentRouter.get('/:type/:id', validate(generateSchema), authorizeByType, asyncHandler(documentController.generate));

export default documentRouter;
