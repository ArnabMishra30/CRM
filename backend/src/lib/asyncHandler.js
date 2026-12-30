/**
 * Wrap an async Express handler so a rejected promise is forwarded to next()
 * (and thus to the central error handler) instead of crashing the request.
 *
 * Usage: router.get('/', asyncHandler(controller.list))
 */
export function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export default asyncHandler;
