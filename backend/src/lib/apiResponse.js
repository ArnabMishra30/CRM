/**
 * Standard API response envelope.
 *
 * Every endpoint under /api/v1 returns one of two shapes so clients can rely on
 * a single contract:
 *
 *   success: { success: true,  data, meta?, requestId }
 *   error:   { success: false, error: { code, message, details? }, requestId }
 *
 * `meta` carries pagination and similar non-payload info. `requestId` is the
 * correlation id so a client error can be traced to a server log line.
 */

export function sendSuccess(res, data, { status = 200, meta } = {}) {
  const body = { success: true, data, requestId: res.locals.requestId };
  if (meta !== undefined) body.meta = meta;
  return res.status(status).json(body);
}

export function sendCreated(res, data, opts = {}) {
  return sendSuccess(res, data, { ...opts, status: 201 });
}

export function sendNoContent(res) {
  return res.status(204).end();
}

export function sendError(res, { status, code, message, details }) {
  const error = { code, message };
  if (details !== undefined) error.details = details;
  return res.status(status).json({ success: false, error, requestId: res.locals.requestId });
}

/** Build a pagination meta block from total count and the resolved page params. */
export function paginationMeta({ total, page, pageSize }) {
  return {
    pagination: {
      total,
      page,
      pageSize,
      totalPages: pageSize > 0 ? Math.ceil(total / pageSize) : 0,
      hasNextPage: page * pageSize < total,
    },
  };
}
