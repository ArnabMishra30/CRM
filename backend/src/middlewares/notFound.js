/**
 * Terminal 404 for any route that did not match. Placed after all routers and
 * before the error handler so unknown paths get the standard error envelope.
 */
import { NotFoundError } from '../lib/errors.js';

export function notFound(req, _res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.path}`));
}
