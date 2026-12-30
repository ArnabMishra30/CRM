/**
 * Liveness and readiness probes.
 *   GET /health -> process is up (no dependencies checked).
 *   GET /ready  -> dependencies (database) are reachable; 503 if not.
 * Neither requires authentication.
 */
import { Router } from 'express';
import { pingDatabase } from '../database/prismaClient.js';
import { sendSuccess, sendError } from '../lib/apiResponse.js';
import { ErrorCodes } from '../lib/errors.js';

export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  sendSuccess(res, { status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
});

healthRouter.get('/ready', async (_req, res) => {
  try {
    await pingDatabase();
    sendSuccess(res, { status: 'ready', database: 'up' });
  } catch {
    sendError(res, {
      status: 503,
      code: ErrorCodes.DEPENDENCY_UNAVAILABLE,
      message: 'Database is not reachable',
    });
  }
});

export default healthRouter;
