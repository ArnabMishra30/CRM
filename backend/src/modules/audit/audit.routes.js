/**
 * Audit-log viewer route. Requires the sensitive `audit:read` permission (held by
 * admin via `*` and by the manager role). Read-only, paginated, allow-listed
 * filters. There is deliberately NO write/delete surface — the ledger is
 * append-only and the DB role revokes UPDATE/DELETE.
 */
import { Router } from 'express';
import { z } from 'zod';
import { auditService } from './audit.service.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { sendSuccess, paginationMeta } from '../../lib/apiResponse.js';

export const auditRouter = Router();
auditRouter.use(authenticate);

const listSchema = {
  query: z.object({
    module: z.string().max(40).optional(),
    entityType: z.string().max(60).optional(),
    entityId: z.string().max(60).optional(),
    actorUserId: z.string().max(60).optional(),
    action: z.string().max(80).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(25),
  }),
};

auditRouter.get(
  '/',
  requirePermission('audit:read'),
  validate(listSchema),
  asyncHandler(async (req, res) => {
    const { rows, total, page, pageSize } = await auditService.list(req.validatedQuery);
    return sendSuccess(res, { auditLogs: rows }, { meta: paginationMeta({ total, page, pageSize }) });
  }),
);

export default auditRouter;
