/**
 * Notification routes. Authenticated-only; no special permission — every route
 * is implicitly scoped to req.user's own notifications.
 *   GET  /notifications                list own (filter: status, paginated)
 *   GET  /notifications/unread-count   own unread count
 *   POST /notifications/:id/read       mark one read (own)
 *   POST /notifications/read-all       mark all own read
 */
import { Router } from 'express';
import { z } from 'zod';
import { notificationService } from './notification.service.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { sendSuccess, paginationMeta } from '../../lib/apiResponse.js';

export const notificationRouter = Router();
notificationRouter.use(authenticate);

const listSchema = {
  query: z.object({
    status: z.enum(['PENDING', 'SENT', 'READ', 'FAILED']).optional(),
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive().max(100).default(25),
  }),
};

notificationRouter.get(
  '/',
  validate(listSchema),
  asyncHandler(async (req, res) => {
    const { rows, total, page, pageSize } = await notificationService.list(req.user.id, req.validatedQuery);
    // Bare array in `data` to match the paginated-list envelope convention used
    // across the API (e.g. GET /complaints); the client's api.list() expects this.
    return sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  }),
);

notificationRouter.get(
  '/unread-count',
  asyncHandler(async (req, res) => sendSuccess(res, { unread: await notificationService.unreadCount(req.user.id) })),
);

notificationRouter.post(
  '/:id/read',
  validate({ params: z.object({ id: z.string().min(1) }) }),
  asyncHandler(async (req, res) => sendSuccess(res, await notificationService.markRead(req.user.id, req.params.id))),
);

notificationRouter.post(
  '/read-all',
  asyncHandler(async (req, res) => sendSuccess(res, await notificationService.markAllRead(req.user.id))),
);

export default notificationRouter;
