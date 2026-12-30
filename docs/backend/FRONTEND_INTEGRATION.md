# Frontend Integration Reference

> Written for: frontend engineers consuming the SOMS API.

Base URL: `/api/v1` (host/port per environment; local dev `http://localhost:4000`).
All examples below match the actual implementation verified by the integration
suite — none are invented.

## Response envelope

Every response is one of two shapes:

```jsonc
// success
{ "success": true, "data": { /* payload */ }, "meta": { /* pagination, optional */ }, "requestId": "..." }
// error
{ "success": false, "error": { "code": "...", "message": "...", "details": { } }, "requestId": "..." }
```

`requestId` also appears as the `X-Request-Id` response header — log it and quote
it in bug reports. Error codes and their HTTP statuses are in
[ERROR_HANDLING.md](ERROR_HANDLING.md).

## Authentication

JWT with a short-lived **access token** and a rotating **refresh token**.

### Login
```
POST /api/v1/auth/login
{ "email": "user@example.com", "password": "..." }

200 → { success:true, data:{
  accessToken, refreshToken, mustResetPwd,
  user:{ id, email, fullName, status, principalType, ... },  // never includes passwordHash
  roles:[ "manager" ], permissions:[ "complaint:read", ... ]
}, requestId }

401 INVALID_CREDENTIALS  // same message for wrong password and unknown email
401 ACCOUNT_LOCKED       // after repeated failures, or admin lock
401 ACCOUNT_INACTIVE     // PENDING/INACTIVE account
```
Send the access token on every request: `Authorization: Bearer <accessToken>`.
The refresh token is also set as an httpOnly cookie (`soms_rt`); browser clients
can rely on the cookie, non-browser clients use the body value.

### Refresh (rotation)
```
POST /api/v1/auth/refresh           // body { refreshToken } OR the soms_rt cookie
200 → { success:true, data:{ accessToken, refreshToken, user } }
401 TOKEN_INVALID    // token already rotated/reused → the whole session family is revoked
401 TOKEN_EXPIRED
```
Each refresh returns a **new** refresh token and invalidates the old one. Store
and replace it. Reusing an old refresh token is treated as theft and logs the
session family out.

### Logout / password
```
POST /api/v1/auth/logout            // revokes the session server-side → 204
POST /api/v1/auth/logout-all        // (auth) revokes all sessions
POST /api/v1/auth/change-password   // (auth) { currentPassword, newPassword } → revokes sessions
POST /api/v1/auth/forgot-password   // { email } → always 200 (no enumeration); non-prod returns { token }
POST /api/v1/auth/reset-password    // { token, newPassword } → activates a PENDING user
GET  /api/v1/auth/me                // (auth) → { user, roles, permissions, scopes }
```

## Authorization model

- **Permissions** are strings like `module:action` (e.g. `complaint:write`), with
  wildcards `module:*` and `*`. A user's permissions are the **union** across all
  their roles. A missing permission → **403 `FORBIDDEN`**.
- **Scopes** are record-level: `GLOBAL`, `BRANCH`, `DEALER`, `SELF`,
  `PRODUCT_DIVISION`, also unioned. Accessing a record outside scope → **403
  `OUT_OF_SCOPE`**. This is enforced server-side on every read and write; the
  frontend should treat `OUT_OF_SCOPE` as "not visible to this user".
- Permission/role/scope changes take effect on the **next request** (no re-login
  needed) because authority is loaded fresh per request.

`GET /api/v1/auth/me` returns the current user's `roles`, `permissions` and
`scopes` — use it to drive menu/visibility in the UI (but never as the security
boundary; the server enforces it).

## Pagination, filtering, sorting

List endpoints accept query params and return `meta`:
```
GET /api/v1/customers?page=1&pageSize=25&sortBy=createdAt&sortDir=desc&search=...&status=ACTIVE
200 → { success:true, data:[ ... ], meta:{ page, pageSize, total }, requestId }
```
- `page` ≥ 1, `pageSize` ≤ 100 (default 25).
- `sortBy` must be an allowed field for that endpoint (otherwise the default is
  used — the server never sorts by an arbitrary column).
- Filters vary per endpoint (e.g. complaints accept `status`, `priority`,
  `branchId`, `customerId`, `breached`, `search`).

## Endpoint map (by module)

Full per-route permissions are in [API_OVERVIEW.md](API_OVERVIEW.md). Summary:

| Prefix | Purpose | Representative permissions |
|---|---|---|
| `/auth/*` | login, refresh, logout, reset, me | public (login/refresh/reset) / authenticated |
| `/rbac/*` | roles, permissions, scope grants | `rbac:read`, `rbac:manage` |
| `/customers/*` | customers, addresses, products, **merge** | `customer:read/write/merge` |
| `/complaints/*` | lifecycle, assign, visits, OTP, verify, parts, close | `complaint:read/write/validate/assign/work/verify/parts/close/...` |
| `/technicians/*` | technicians, skills, attendance | `technician:read/write/manage` |
| `/inventory/*` | movements, balances, reconciliation | `inventory:read/write/issue/adjust` |
| `/amc/*` | plans, orders, contracts | `amc:read/write` |
| `/claims/*` | eligibility, submit/approve, invoices, payments | `claim:read/write/approve`, `finance:read/write` |
| `/reports/*` | summaries | `report:read`, `finance:read` |
| `/hr/*` | employees, leave, **salary/payslips (sensitive)** | `hr:read/write`, `hr:salary:read/write` |
| `/health`, `/ready` | liveness / readiness | public |

## Error handling checklist for the UI

- `VALIDATION_ERROR` (400): `error.details` maps fields → messages; show inline.
- `UNAUTHENTICATED` (401): token missing/expired → run the refresh flow, else send
  the user to login.
- `FORBIDDEN` (403) / `OUT_OF_SCOPE` (403): hide or disable the action.
- `CONFLICT` (409) / `CONCURRENCY_CONFLICT` (409): reload and retry; the latter is
  safe to retry automatically after reloading the record.
- `RULE_VIOLATION` (422) / `INVALID_STATE_TRANSITION` (422): deterministic — show
  the message; don't auto-retry.
- `RATE_LIMITED` (429): back off.
- `DEPENDENCY_UNAVAILABLE` (503): an external provider (SMS/email/SAP) is not
  wired yet — surface as "temporarily unavailable".

## Notes

- Money is returned as decimal strings (e.g. `"500.00"`); don't use floats.
- Timestamps are ISO-8601 UTC.
- OTP codes are delivered out of band in production; the API returns a code in the
  response **only** in non-production for testing.
