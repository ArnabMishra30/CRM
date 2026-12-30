/**
 * Application error hierarchy.
 *
 * Every error the app raises on purpose is an AppError carrying:
 *   - httpStatus: what the HTTP layer should return
 *   - code: a stable, machine-readable string (part of the API contract)
 *   - details: optional structured context (e.g. Zod field errors) — never secrets
 *   - isOperational: true for expected conditions (validation, not-found, conflict),
 *     false/absent for programmer errors. The error handler logs the two differently.
 *
 * Controllers and services throw these; the central error handler translates
 * them to the standard API error envelope. Unknown errors become a generic 500
 * so internal details never leak to clients.
 */

export const ErrorCodes = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  TOKEN_INVALID: 'TOKEN_INVALID',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  ACCOUNT_INACTIVE: 'ACCOUNT_INACTIVE',
  FORBIDDEN: 'FORBIDDEN',
  OUT_OF_SCOPE: 'OUT_OF_SCOPE',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  CONCURRENCY_CONFLICT: 'CONCURRENCY_CONFLICT',
  RULE_VIOLATION: 'RULE_VIOLATION',
  INVALID_STATE_TRANSITION: 'INVALID_STATE_TRANSITION',
  RATE_LIMITED: 'RATE_LIMITED',
  DEPENDENCY_UNAVAILABLE: 'DEPENDENCY_UNAVAILABLE',
  INTERNAL: 'INTERNAL',
});

export class AppError extends Error {
  constructor(message, { httpStatus = 500, code = ErrorCodes.INTERNAL, details, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = this.constructor.name;
    this.httpStatus = httpStatus;
    this.code = code;
    this.details = details;
    this.isOperational = httpStatus < 500;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details) {
    super(message, { httpStatus: 400, code: ErrorCodes.VALIDATION_ERROR, details });
  }
}

export class UnauthenticatedError extends AppError {
  constructor(message = 'Authentication required', code = ErrorCodes.UNAUTHENTICATED, details) {
    super(message, { httpStatus: 401, code, details });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action', code = ErrorCodes.FORBIDDEN, details) {
    super(message, { httpStatus: 403, code, details });
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource', details) {
    super(`${resource} not found`, { httpStatus: 404, code: ErrorCodes.NOT_FOUND, details });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflict', code = ErrorCodes.CONFLICT, details) {
    super(message, { httpStatus: 409, code, details });
  }
}

/** Optimistic-concurrency / version-mismatch conflict (retryable by the client). */
export class ConcurrencyError extends ConflictError {
  constructor(message = 'The record was modified by someone else; reload and retry', details) {
    super(message, ErrorCodes.CONCURRENCY_CONFLICT, details);
  }
}

/** A business rule was violated (eligibility, one-payout, exactly-one-active, ...). */
export class RuleViolationError extends AppError {
  constructor(message, details) {
    super(message, { httpStatus: 422, code: ErrorCodes.RULE_VIOLATION, details });
  }
}

/** A requested state machine transition is not allowed from the current state. */
export class InvalidStateTransitionError extends AppError {
  constructor(message, details) {
    super(message, { httpStatus: 422, code: ErrorCodes.INVALID_STATE_TRANSITION, details });
  }
}

/** An external dependency (e.g. SAP) is unavailable or stubbed. */
export class DependencyUnavailableError extends AppError {
  constructor(message = 'A required dependency is unavailable', details) {
    super(message, { httpStatus: 503, code: ErrorCodes.DEPENDENCY_UNAVAILABLE, details });
  }
}

/**
 * Translate a thrown Prisma error into an AppError where we recognise the code,
 * otherwise return null so the caller can decide. Kept here so repositories and
 * the error handler share one mapping.
 *   P2002 unique constraint, P2025 record not found, P2003 FK constraint.
 */
export function mapPrismaError(err) {
  const code = err?.code;
  if (code === 'P2002') {
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : err.meta?.target;
    return new ConflictError(
      target ? `A record with this ${target} already exists` : 'Unique constraint violated',
      ErrorCodes.CONFLICT,
      { target },
    );
  }
  if (code === 'P2025') {
    return new NotFoundError('Record', { cause: err.meta?.cause });
  }
  if (code === 'P2003') {
    return new ConflictError('Related record constraint violated', ErrorCodes.CONFLICT, {
      field: err.meta?.field_name,
    });
  }
  return null;
}
