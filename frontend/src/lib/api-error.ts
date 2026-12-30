import type { ApiErrorCode } from '@/types/api';

/** "reachOverride.reason" / "amount" → "Reason" / "Amount" (last path segment, de-camel-cased). */
function humanizeField(key: string): string {
  const leaf = key.split('.').pop() ?? key;
  const words = leaf
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1).toLowerCase() : key;
}

/**
 * Normalized error thrown by the API client for every non-success outcome:
 * backend error envelopes, network failures and timeouts. UI code can branch on
 * `code` (see docs/backend/ERROR_HANDLING.md) without parsing raw responses.
 */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: Record<string, unknown>;
  readonly requestId?: string;

  constructor(params: {
    code: ApiErrorCode;
    message: string;
    status: number;
    details?: Record<string, unknown>;
    requestId?: string;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.code = params.code;
    this.status = params.status;
    this.details = params.details;
    this.requestId = params.requestId;
  }

  /** The user's session is gone/invalid and cannot be refreshed. */
  get isAuthError(): boolean {
    return (
      this.status === 401 ||
      this.code === 'UNAUTHENTICATED' ||
      this.code === 'TOKEN_INVALID' ||
      this.code === 'TOKEN_EXPIRED'
    );
  }

  /** The action is not permitted (permission or record scope). */
  get isForbidden(): boolean {
    return this.code === 'FORBIDDEN' || this.code === 'OUT_OF_SCOPE';
  }

  /** Field-level validation messages, if present. */
  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    const details = this.details;
    if (details && typeof details === 'object') {
      for (const [key, value] of Object.entries(details)) {
        if (typeof value === 'string') out[key] = value;
        else if (Array.isArray(value) && typeof value[0] === 'string') out[key] = value[0];
      }
    }
    return out;
  }

  /**
   * A human-friendly title + message for a toast. Turns the backend's generic
   * "Request validation failed" into the actual field problem(s), and gives
   * network/permission errors a clearer line, so users aren't left guessing.
   */
  toToast(): { title: string; message: string } {
    if (this.isForbidden) {
      return { title: 'Not permitted', message: this.message || 'You do not have permission to do this.' };
    }
    if (this.code === 'VALIDATION_ERROR') {
      const parts = Object.entries(this.fieldErrors).map(([key, msg]) =>
        key && key !== '(root)' ? `${humanizeField(key)}: ${msg}` : msg,
      );
      return {
        title: 'Check your input',
        message: parts.length ? parts.join(' · ') : this.message || 'Some fields need attention.',
      };
    }
    if (this.status === 0) {
      return { title: 'Connection problem', message: 'Could not reach the server. Check your connection and try again.' };
    }
    // 404 / 409 (conflict) / 422 (rule violation) already carry specific, safe messages.
    return { title: 'Action failed', message: this.message || 'Something went wrong. Please try again.' };
  }
}
