import { NextRequest, NextResponse } from 'next/server';
import { sessionCookieName } from '@/lib/env';
import {
  backendFetch,
  setRefreshCookie,
  clearRefreshCookie,
  errorResponse,
  type BackendRefreshData,
} from '../_bff';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Rotate the access token. Called by the API client's single-flight refresh
 * when a data request gets a 401. Reads + rotates the httpOnly refresh cookie
 * and returns ONLY the new access token to the browser.
 */
export async function POST(req: NextRequest) {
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

  const res = NextResponse.json({ accessToken: refreshed.data.accessToken });
  setRefreshCookie(res, refreshed.data.refreshToken);
  return res;
}
