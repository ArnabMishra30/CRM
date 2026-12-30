# Authentication

> Written for: engineers working on auth or clients that consume it.

## Tokens

Two JWTs, signed with **separate secrets** so a leaked access secret cannot mint
refresh tokens:

- **Access token** (`JWT_ACCESS_TTL`, default 15m): sent as
  `Authorization: Bearer …` on every protected request. Carries only identifiers
  (`sub`, `sid`) — never permissions. Authority is loaded fresh from the database
  on each request, so a revoked role or locked account takes effect immediately.
- **Refresh token** (`JWT_REFRESH_TTL`, default 30d): used only at `/auth/refresh`.
  Returned in the JSON body and also set as an httpOnly, `SameSite=strict` cookie
  (`soms_rt`, path `/api/v1/auth`). Only a SHA-256 **hash** of it is stored server
  side (table `refresh_tokens`), so a database leak cannot reconstruct a token.

## Login — `POST /auth/login`

Body `{ email, password }`. On success returns `{ accessToken, refreshToken,
mustResetPwd, user, roles, permissions }` and sets the refresh cookie.

- Passwords are verified with constant-time **scrypt** (`lib/password.js`); the
  plaintext is never stored or logged.
- **Lockout**: after `LOGIN_MAX_ATTEMPTS` failed logins for an email within
  `LOGIN_LOCK_MINUTES`, further attempts are rejected (`ACCOUNT_LOCKED`) until the
  window passes. Failed attempts are counted from the append-only audit log
  (`auth.login.failed`) — there is no separate counter to get out of sync. A
  separate admin `status = LOCKED` is a permanent gate.
- **No account enumeration**: a wrong email and a wrong password return the same
  `INVALID_CREDENTIALS` response.
- `PENDING`/`INACTIVE`/`LOCKED` accounts cannot log in.

## Refresh & rotation — `POST /auth/refresh`

Reads the refresh token from the body or the cookie. On success the presented
token is **revoked** and a **new pair** is issued (rotation). Presenting an
already-revoked token is treated as **theft**: all of the user's sessions are
revoked and the attempt is audited (`auth.refresh.reuse_detected`).

## Logout

- `POST /auth/logout` — revokes the presented refresh token and clears the cookie.
- `POST /auth/logout-all` — revokes every active session for the user.
- `GET /auth/sessions` — lists the user's active sessions (device/ip/created).

## Passwords

- `POST /auth/change-password` (authenticated) — verifies the current password,
  enforces the strength policy, then **revokes all sessions** (re-login required).
- `POST /auth/forgot-password` — always returns a generic success (no
  enumeration). Creates a one-hour reset token (hash stored). No SMS/email
  provider is wired in this build, so outside production the raw token is returned
  in the response for testing; in production it is delivered out of band.
- `POST /auth/reset-password` — consumes a valid, unused, unexpired token, sets
  the new password, revokes all sessions, and **activates** a `PENDING` account
  (account activation reuses the reset flow).

## `GET /auth/me`

Returns the profile plus the resolved `roles`, `permissions` (flattened), and
`scopes` (global/self/branchIds/dealerIds/refIds) for the current user.

## Password strength

Minimum length `PASSWORD_MIN_LENGTH` (default 10) plus lower/upper/digit
(`lib/password.js describePasswordWeakness`). Tune per deployment.
