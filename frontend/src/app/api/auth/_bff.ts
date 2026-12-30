import { NextResponse } from 'next/server';
import { serverApiBaseUrl, sessionCookieName, sessionCookieSecure } from '@/lib/env';

/**
 * Backend-for-Frontend helpers shared by the /api/auth/* route handlers.
 *
 * These run ONLY on the Next.js server. They hold the rotating refresh token in
 * an httpOnly cookie (never exposed to browser JS) and forward identity + a
 * short-lived access token to the client.
 */

const REFRESH_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

interface BackendResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: { code: string; message: string; details?: Record<string, unknown> } | null;
}

export async function backendFetch<T>(
  path: string,
  init: { method: string; body?: unknown; accessToken?: string } = { method: 'GET' },
): Promise<BackendResult<T>> {
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    if (init.accessToken) headers.Authorization = `Bearer ${init.accessToken}`;
    const res = await fetch(serverApiBaseUrl() + path, {
      method: init.method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
    });
    if (res.status === 204) return { ok: true, status: 204, data: null, error: null };
    const json = await res.json().catch(() => null);
    if (json && json.success === true) {
      return { ok: true, status: res.status, data: json.data as T, error: null };
    }
    return {
      ok: false,
      status: res.status,
      data: null,
      error: json?.error ?? { code: 'INTERNAL_ERROR', message: `Backend error (${res.status}).` },
    };
  } catch {
    return {
      ok: false,
      status: 502,
      data: null,
      error: { code: 'DEPENDENCY_UNAVAILABLE', message: 'The service is temporarily unavailable.' },
    };
  }
}

export function setRefreshCookie(res: NextResponse, refreshToken: string): void {
  res.cookies.set({
    name: sessionCookieName(),
    value: refreshToken,
    httpOnly: true,
    sameSite: 'lax',
    secure: sessionCookieSecure(),
    // Path '/' so Next middleware can detect session presence for route gating.
    // The value stays httpOnly (never readable by JS) and same-origin only.
    path: '/',
    maxAge: REFRESH_MAX_AGE,
  });
}

export function clearRefreshCookie(res: NextResponse): void {
  res.cookies.set({
    name: sessionCookieName(),
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: sessionCookieSecure(),
    path: '/',
    maxAge: 0,
  });
}

export function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

/** Backend login payload shape. */
export interface BackendLoginData {
  accessToken: string;
  refreshToken: string;
  mustResetPwd: boolean;
  user: Record<string, unknown>;
  roles: string[];
  permissions: string[];
}

/** Resolved scopes as /auth/me returns them (flags + id lists, not a grant list). */
export interface BackendScopes {
  global: boolean;
  self: boolean;
  branchIds: string[];
  dealerIds: string[];
  refIds: string[];
}

/** Safe empty scopes default when /auth/me is unavailable. */
export const EMPTY_SCOPES: BackendScopes = {
  global: false,
  self: false,
  branchIds: [],
  dealerIds: [],
  refIds: [],
};

/** Backend /auth/me payload shape. */
export interface BackendMeData {
  user: Record<string, unknown>;
  roles: string[];
  permissions: string[];
  scopes: BackendScopes;
}

/** Backend refresh payload shape. */
export interface BackendRefreshData {
  accessToken: string;
  refreshToken: string;
  user: Record<string, unknown>;
}
