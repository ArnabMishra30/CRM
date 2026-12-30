import { NextRequest, NextResponse } from 'next/server';
import { sessionCookieName } from '@/lib/env';
import { backendFetch, clearRefreshCookie } from '../_bff';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Revoke the session server-side (best-effort) and clear the refresh cookie. */
export async function POST(req: NextRequest) {
  const cookie = req.cookies.get(sessionCookieName())?.value;
  if (cookie) {
    await backendFetch('/auth/logout', { method: 'POST', body: { refreshToken: cookie } });
  }
  const res = new NextResponse(null, { status: 204 });
  clearRefreshCookie(res);
  return res;
}
