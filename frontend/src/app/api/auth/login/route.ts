import { NextRequest, NextResponse } from 'next/server';
import {
  backendFetch,
  setRefreshCookie,
  errorResponse,
  EMPTY_SCOPES,
  type BackendLoginData,
  type BackendMeData,
} from '../_bff';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, 'VALIDATION_ERROR', 'Invalid request body.');
  }
  const email = body?.email?.trim();
  const password = body?.password;
  if (!email || !password) {
    return errorResponse(400, 'VALIDATION_ERROR', 'Email and password are required.');
  }

  const login = await backendFetch<BackendLoginData>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  if (!login.ok || !login.data) {
    return errorResponse(
      login.status || 401,
      login.error?.code || 'INVALID_CREDENTIALS',
      login.error?.message || 'Invalid email or password.',
    );
  }

  const d = login.data;

  // The login response carries roles + permissions but not record scopes;
  // /auth/me is the authoritative source for the full authority context.
  const me = await backendFetch<BackendMeData>('/auth/me', { method: 'GET', accessToken: d.accessToken });
  const user = me.ok && me.data ? me.data.user : d.user;
  const roles = me.ok && me.data ? me.data.roles : d.roles;
  const permissions = me.ok && me.data ? me.data.permissions : d.permissions;
  const scopes = (me.ok && me.data ? me.data.scopes : null) ?? EMPTY_SCOPES;

  const res = NextResponse.json({
    accessToken: d.accessToken,
    user,
    roles,
    permissions,
    scopes,
    mustResetPwd: d.mustResetPwd,
  });
  setRefreshCookie(res, d.refreshToken);
  return res;
}
