/**
 * Central error handler — the single place that turns a thrown error into the
 * standard API error envelope.
 *
 * Rules:
 *   - AppError -> its httpStatus/code/details (operational: logged at warn).
 *   - Recognised Prisma error -> mapped via mapPrismaError.
 *   - Anything else -> generic 500 INTERNAL; the real message/stack is logged
 *     server-side (with the request id) but NEVER returned to the client, so
 *     internal details and secrets cannot leak.
 */
import { AppError, ErrorCodes, mapPrismaError } from '../lib/errors.js';
import { sendError } from '../lib/apiResponse.js';
import { config } from '../config/index.js';

// eslint-disable-next-line no-unused-vars -- Express identifies the handler by arity (4 args).
export function errorHandler(err, req, res, _next) {
  let appError = err instanceof AppError ? err : mapPrismaError(err);

  if (appError) {
    const log = req.log ?? console;
    const logPayload = { err: { code: appError.code, httpStatus: appError.httpStatus } };
    if (appError.isOperational) log.warn?.(logPayload, appError.message);
    else log.error?.({ ...logPayload, stack: appError.stack }, appError.message);

    return sendError(res, {
      status: appError.httpStatus,
      code: appError.code,
      message: appError.message,
      details: appError.details,
    });
  }

  // Unknown / programmer error: log fully, return a safe generic response.
  (req.log ?? console).error?.(
    { err: { message: err?.message, name: err?.name }, stack: err?.stack },
    'unhandled error',
  );

  return sendError(res, {
    status: 500,
    code: ErrorCodes.INTERNAL,
    message: 'An unexpected error occurred',
    // Surface the message only outside production to aid local debugging.
    details: config.isProd ? undefined : { message: err?.message },
  });
}
