/**
 * Request correlation context.
 *
 * Assigns each request a correlation id (honouring an inbound `x-request-id`
 * when present, so a trace can span services), exposes it on res.locals and the
 * `X-Request-Id` response header, and attaches a request-scoped child logger at
 * req.log. Every log line and every error envelope then carries the same id.
 */
import { randomUUID } from 'node:crypto';
import { logger } from '../lib/logger.js';

const REQUEST_ID_HEADER = 'x-request-id';

export function requestContext(req, res, next) {
  const inbound = req.headers[REQUEST_ID_HEADER];
  const requestId = typeof inbound === 'string' && inbound.length <= 128 ? inbound : randomUUID();

  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  req.log = logger.child({ requestId });
  next();
}
