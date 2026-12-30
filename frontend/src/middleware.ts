import { NextResponse, type NextRequest } from 'next/server';

/**
 * Edge route gate (defense-in-depth + avoids flashing the app shell to signed-out
 * users). Presence of the httpOnly session cookie is a coarse signal only — the
 * real checks are session restoration (AuthGuard) and backend authorization on
 * every request. This never reads the token value, only whether one exists.
 */
const COOKIE = process.env.SESSION_COOKIE_NAME || 'soms_session';

// Paths that do not require a session. '/feedback' is the public, tokenised
// customer feedback page (opened from a QR with no login).
const PUBLIC_PREFIXES = ['/login', '/403', '/feedback'];

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = Boolean(req.cookies.get(COOKIE)?.value);
  const isPublic = PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));

  // Signed-in user hitting /login → send to the app.
  if (hasSession && pathname === '/login') {
    return NextResponse.redirect(new URL('/dashboard', req.url));
  }

  // Signed-out user hitting a protected route → send to login with a return path.
  if (!hasSession && !isPublic) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Run on app routes only; skip API routes, static assets and Next internals.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|robots.txt).*)'],
};
