import type { ApiEnvelope, ApiSuccess, Paginated, PageMeta } from '@/types/api';
import { ApiError } from './api-error';
import { tokenStore } from './token-store';
import { newRequestId } from './request-id';
import { PUBLIC_API_BASE_URL, API_TIMEOUT_MS } from './env';

/**
 * Centralized API client for the SOMS backend.
 *
 *  - Base URL from env (never a hardcoded hostname).
 *  - Bearer access token from the in-memory token store.
 *  - Standard success/error envelope unwrapping → typed `ApiError` on failure.
 *  - Per-request timeout (AbortController) and an `X-Request-Id` correlation id.
 *  - Transparent access-token refresh on 401 via the same-origin BFF route,
 *    with a single-flight mutex so concurrent 401s never rotate the refresh
 *    token twice (which the backend treats as theft and would log the session
 *    family out).
 *
 * The refresh token itself is never touched here: refresh goes through
 * `/api/auth/refresh` (a Next.js route handler) which reads the httpOnly cookie
 * server-side and hands back only a new access token.
 */

type Query = Record<string, unknown>;

interface RequestOptions {
  query?: Query;
  signal?: AbortSignal;
  /** Skip the auth header (used by endpoints that must be anonymous). */
  anonymous?: boolean;
  /** Internal: prevents infinite refresh loops. */
  _isRetry?: boolean;
}

/** Registered by AuthProvider so a definitive auth failure clears the session. */
let onAuthFailure: (() => void) | null = null;
export function setOnAuthFailure(handler: (() => void) | null): void {
  onAuthFailure = handler;
}

// --- single-flight refresh ---------------------------------------------------
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { accessToken?: string };
      const token = json.accessToken ?? null;
      tokenStore.set(token);
      return token;
    } catch {
      return null;
    } finally {
      // Release the mutex on the next tick so clustered 401s share this result.
      setTimeout(() => {
        refreshPromise = null;
      }, 0);
    }
  })();
  return refreshPromise;
}

// --- url + query -------------------------------------------------------------
function buildUrl(path: string, query?: Query): string {
  const base = path.startsWith('http') ? path : PUBLIC_API_BASE_URL + ensureLeadingSlash(path);
  if (!query) return base;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.append(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

function ensureLeadingSlash(path: string): string {
  return path.startsWith('/') ? path : '/' + path;
}

// --- core fetch --------------------------------------------------------------
async function coreRequest<T>(
  method: string,
  path: string,
  body: unknown,
  opts: RequestOptions = {},
): Promise<ApiSuccess<T>> {
  const url = buildUrl(path, opts.query);
  const requestId = newRequestId();

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Request-Id': requestId,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token && !opts.anonymous) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  if (opts.signal) {
    if (opts.signal.aborted) controller.abort();
    else opts.signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      credentials: 'omit',
    });
  } catch {
    clearTimeout(timeout);
    if (controller.signal.aborted) {
      throw new ApiError({ code: 'TIMEOUT', message: 'The request timed out. Please try again.', status: 0, requestId });
    }
    throw new ApiError({
      code: 'NETWORK_ERROR',
      message: 'Unable to reach the server. Check your connection and try again.',
      status: 0,
      requestId,
    });
  } finally {
    clearTimeout(timeout);
  }

  // 204 No Content (e.g. logout) — synthesize an empty success envelope.
  if (res.status === 204) {
    return { success: true, data: undefined as T, requestId: res.headers.get('X-Request-Id') ?? requestId };
  }

  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    json = null;
  }

  if (json && json.success === true) {
    return json;
  }

  // Failure path. Attempt a single transparent refresh on an auth 401.
  const serverRequestId = (json && 'requestId' in json ? json.requestId : undefined) ?? res.headers.get('X-Request-Id') ?? requestId;
  const errCode = json && json.success === false ? json.error.code : res.status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL_ERROR';
  const errMessage =
    json && json.success === false ? json.error.message : `Request failed (${res.status}).`;
  const errDetails = json && json.success === false ? json.error.details : undefined;

  const isAuth401 =
    res.status === 401 &&
    !opts.anonymous &&
    !opts._isRetry &&
    (errCode === 'UNAUTHENTICATED' || errCode === 'TOKEN_EXPIRED');

  if (isAuth401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return coreRequest<T>(method, path, body, { ...opts, _isRetry: true });
    }
    // Definitive auth failure: clear local session + notify the app.
    tokenStore.clear();
    if (onAuthFailure) onAuthFailure();
  }

  throw new ApiError({
    code: errCode,
    message: errMessage,
    status: res.status,
    details: errDetails,
    requestId: serverRequestId,
  });
}

export const api = {
  async get<T>(path: string, opts?: RequestOptions): Promise<T> {
    const r = await coreRequest<T>('GET', path, undefined, opts);
    return r.data;
  },
  async post<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> {
    const r = await coreRequest<T>('POST', path, body ?? {}, opts);
    return r.data;
  },
  async patch<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> {
    const r = await coreRequest<T>('PATCH', path, body ?? {}, opts);
    return r.data;
  },
  async put<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T> {
    const r = await coreRequest<T>('PUT', path, body ?? {}, opts);
    return r.data;
  },
  async del<T>(path: string, opts?: RequestOptions): Promise<T> {
    const r = await coreRequest<T>('DELETE', path, undefined, opts);
    return r.data;
  },
  /**
   * Download a non-JSON response (e.g. a CSV export) as a Blob and trigger a
   * browser save. Sends the Bearer token and transparently refreshes once on a
   * 401, mirroring coreRequest — but returns bytes, not the JSON envelope.
   */
  async download(path: string, query: Query | undefined, filename: string): Promise<void> {
    const blob = await this.blob(path, query);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  /**
   * Fetch a non-JSON response as a Blob (Bearer auth + one transparent 401
   * refresh). Used for CSV exports and generated PDF documents, where the caller
   * decides whether to save or preview the bytes.
   */
  async blob(path: string, query?: Query): Promise<Blob> {
    const run = async (isRetry: boolean): Promise<Response> => {
      const headers: Record<string, string> = { 'X-Request-Id': newRequestId() };
      const token = tokenStore.get();
      if (token) headers.Authorization = `Bearer ${token}`;
      return fetch(buildUrl(path, query), { method: 'GET', headers, credentials: 'omit' }).then(async (res) => {
        if (res.status === 401 && !isRetry) {
          const newToken = await refreshAccessToken();
          if (newToken) return run(true);
        }
        return res;
      });
    };
    const res = await run(false);
    if (!res.ok) {
      throw new ApiError({ code: 'DOCUMENT_FAILED', message: `Request failed (${res.status}).`, status: res.status });
    }
    return res.blob();
  },
  /**
   * List endpoints: returns rows + pagination meta from the envelope. The
   * backend nests pagination under `meta.pagination` ({ total, page, pageSize,
   * totalPages, hasNextPage }); we also tolerate a flat `meta` and a bare array.
   */
  async list<T>(path: string, query?: Query): Promise<Paginated<T>> {
    const r = await coreRequest<T[]>('GET', path, undefined, { query });
    const rows = (r.data ?? []) as T[];
    const rawMeta = r.meta as unknown as (PageMeta & { pagination?: PageMeta }) | undefined;
    const pag = rawMeta?.pagination ?? rawMeta;
    const meta: PageMeta = pag
      ? { page: pag.page ?? 1, pageSize: pag.pageSize ?? rows.length, total: pag.total ?? rows.length }
      : { page: 1, pageSize: rows.length, total: rows.length };
    return { rows, meta };
  },
};
