import { NextRequest, NextResponse } from 'next/server';
import { sessionCookieName } from '@/lib/env';
import {
  backendFetch,
  setRefreshCookie,
  clearRefreshCookie,
  errorResponse,
  EMPTY_SCOPES,
  type BackendMeData,
  type BackendRefreshData,
} from '../_bff';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Session restoration. Uses the httpOnly refresh cookie to mint a fresh access
 * token, rotates the cookie, then loads the authority context from /auth/me.
 */
export async function GET(req: NextRequest) {
  const cookie = req.cookies.get(sessionCookieName())?.value;
  if (!cookie) return errorResponse(401, 'UNAUTHENTICATED', 'No active session.');

  const refreshed = await backendFetch<BackendRefreshData>('/auth/refresh', {
    method: 'POST',
    body: { refreshToken: cookie },
  });
  if (!refreshed.ok || !refreshed.data) {
    const res = errorResponse(401, refreshed.error?.code || 'TOKEN_INVALID', 'Your session has expired.');
    clearRefreshCookie(res);
    return res;
  }

  const { accessToken, refreshToken } = refreshed.data;
  const me = await backendFetch<BackendMeData>('/auth/me', { method: 'GET', accessToken });
  if (!me.ok || !me.data) {
    const res = errorResponse(401, 'UNAUTHENTICATED', 'Unable to restore session.');
    clearRefreshCookie(res);
    return res;
  }

  const res = NextResponse.json({
    accessToken,
    user: me.data.user,
    roles: me.data.roles,
    permissions: me.data.permissions,
    scopes: me.data.scopes ?? EMPTY_SCOPES,
    mustResetPwd: false,
  });
  setRefreshCookie(res, refreshToken);
  return res;
}
