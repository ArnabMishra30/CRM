# API Integration & Auth Architecture

> Written for: engineers wiring SOMS pages to the backend.

The backend is the **source of truth**. Shapes here mirror the verified contract
in [../backend/FRONTEND_INTEGRATION.md](../backend/FRONTEND_INTEGRATION.md);
nothing is invented.

## Centralized API client

[`src/lib/api-client.ts`](../../frontend/src/lib/api-client.ts) is the only place
that talks to the backend for data. It provides `api.get/post/patch/put/del` and
`api.list` and handles:

- **Base URL** from `NEXT_PUBLIC_API_BASE_URL` (never a hardcoded hostname).
- **Bearer auth** from the in-memory token store.
- **Envelope unwrapping** — success `{ success, data, meta }` → returns `data`
  (and `meta` for `list`); failure → throws a typed [`ApiError`](../../frontend/src/lib/api-error.ts)
  carrying `code`, `status`, `details`, `requestId`.
- **Timeout** via `AbortController` (`NEXT_PUBLIC_API_TIMEOUT_MS`).
- **Request correlation** — sends `X-Request-Id` on every call.
- **Transparent refresh** — on a 401 (`UNAUTHENTICATED`/`TOKEN_EXPIRED`) it calls
  the BFF refresh once and retries the original request; a definitive failure
  clears the session and triggers the global logout/redirect.

Consume it through the typed services in
[`src/services`](../../frontend/src/services): `authService`, `reportsService`,
`complaintsService`, `customersService`, `techniciansService`,
`inventoryService`, `amcService`, `claimsService`, `hrService`, `rbacService`.
Phase-1 additions: `financeConfigService`, `attachmentsService`,
`notificationsService`, `auditService` (see `docs/phase-1-completion/`).
UI never calls `fetch` directly.

### Two backend response conventions (important)

The backend uses **two different shapes** for collections; the client normalizes
both so services always expose clean types:

1. **Paginated lists** (`GET /complaints`, `/customers`, …) return `data: [...]`
   with pagination nested under **`meta.pagination`** (`{ total, page, pageSize,
   totalPages, hasNextPage }`). `api.list` reads `meta.pagination` (falling back
   to a flat `meta`) and returns `{ rows, meta: { page, pageSize, total } }`.
2. **Non-paginated collections** (`/rbac/roles`, `/rbac/permissions`,
   `/amc/plans`, `/inventory/balances`, `/technicians/skills`, `/hr/leave-types`,
   `/hr/payslips`, and the complaint sub-resources `/:id/history|assignments|parts`)
   wrap their array in a **named key** inside `data` (e.g. `{ roles: [...] }`).
   Services unwrap these with [`pluckArray`](../../frontend/src/lib/unwrap.ts),
   which tolerates a bare array, the named key, or any single array-valued field.

Both behaviours were confirmed by a live smoke test against the running backend.

### Data & list hooks

- `useApiResource(fetcher, deps)` — wraps a call with `{ data, error, loading,
  reload }`, aborts stale requests, normalizes errors to `ApiError`.
- `useListController(fetcher, opts)` — drives server-backed lists: page / pageSize
  / sort / debounced search / filters → query, consumed by `<ResourceList>`.
- `useMutation(fn, opts)` — write/action calls with loading, success toast, and
  `ApiError` surfaced for inline field errors.

## Authentication — BFF proxy (token security)

The backend returns a short-lived **access token** and a rotating **refresh
token**. The frontend uses a **Backend-for-Frontend** pattern (Next.js route
handlers under `/api/auth/*`) to keep the refresh token out of JavaScript:

```
Browser ──login/session/refresh/logout──► Next BFF (/api/auth/*) ──► Backend /api/v1/auth/*
            (access token in JS memory)      (refresh token in an httpOnly cookie)
Browser ──data (Bearer access token)──────────────────────────────► Backend /api/v1/*
```

| Route handler | Does |
|---|---|
| `POST /api/auth/login` | Calls backend login + `/auth/me`; sets the httpOnly refresh cookie; returns `{ accessToken, user, roles, permissions, scopes, mustResetPwd }` (**no refresh token**). |
| `GET /api/auth/session` | Restores on reload: reads the cookie → backend refresh (rotates cookie) → `/auth/me` → returns a fresh access token + identity. |
| `POST /api/auth/refresh` | Rotates the access token (used by the client's single-flight refresh). Returns only `{ accessToken }`. |
| `POST /api/auth/logout` | Best-effort backend revoke + clears the cookie → 204. |

### Token-security properties

- **Access token:** kept only in a module-level variable
  ([`token-store.ts`](../../frontend/src/lib/token-store.ts)) — never in
  `localStorage`/`sessionStorage` or a JS-readable cookie. Lost on reload and
  re-minted via session restore.
- **Refresh token:** lives only in an `httpOnly`, `SameSite=Lax` cookie set by
  the BFF (same-origin). It is **never** exposed to browser JavaScript and never
  returned in an API body to the client (verified in testing).
- **Rotation-race safety (both refresh paths):** the backend rotates the refresh
  token on every `/auth/refresh` and treats a *reused* token as theft — it then
  revokes the whole token family. Two refresh paths exist and are **each**
  single-flight: the client data-refresh (`POST /api/auth/refresh`) and
  session-restore (`GET /api/auth/session`, deduped in `auth.service.restore()`).
  The `AuthProvider` mount effect is also ref-guarded, so React Strict Mode's
  dev double-invoke can't fire two concurrent restores. **This fixed a
  "logged-out on every refresh" bug**: Strict Mode double-fired restore → two
  concurrent `/auth/refresh` with the same cookie → reuse detection → family
  revoked. Protected content is gated on auth status, so no early 401 can race
  restore either.
- **Definitive failure:** clears the in-memory token and redirects to
  `/login?reason=expired`.
- Set `SESSION_COOKIE_SECURE=true` in production so the cookie is TLS-only.

## Error handling in the UI

Branch on `ApiError.code` / `.status`:

| Code / status | UI behavior |
|---|---|
| `VALIDATION_ERROR` (400) | Show `error.fieldErrors` inline on the form. |
| `UNAUTHENTICATED` / 401 | Auto-refresh; on failure → login. |
| `FORBIDDEN` / `OUT_OF_SCOPE` (403) | Hide/disable, or show the "no access" state. |
| `CONFLICT` / `CONCURRENCY_CONFLICT` (409) | Reload the record and retry. |
| `RULE_VIOLATION` / `INVALID_STATE_TRANSITION` (422) | Show the message; no auto-retry. |
| `RATE_LIMITED` (429) | Back off. |
| `DEPENDENCY_UNAVAILABLE` (503) | "Temporarily unavailable." |
| `NETWORK_ERROR` / `TIMEOUT` | Retry affordance. |

## Endpoints consumed (F2)

Every service method maps 1:1 to a real route in
[../backend/API_OVERVIEW.md](../backend/API_OVERVIEW.md); none are invented. In
brief, by module: Customers (`/customers*`, incl. `/duplicates`, `/merge`),
Complaints (`/complaints*` — full lifecycle: validate/assign/respond/visits/otp/
reports/parts/escalations/close/reopen/cancel), Technicians (`/technicians*`),
Inventory (`/inventory*`), AMC (`/amc*`), Claims & Finance (`/claims*`), Reports
(`/reports/*` — 5 summaries), HR (`/hr*`), RBAC (`/rbac*`), and reference lists
(`/config/*`).

### `/config/*` — reference lists (the one backend addition)

Creating a complaint **requires** a `branchId`, but no branch directory endpoint
existed, so the branch picker was unusable for global-scoped users. A small
**read-only** backend module ([`backend/src/modules/config`](../../backend/src/modules/config))
was added — the smallest change the approved design required — exposing:

| Endpoint | Returns | Notes |
|---|---|---|
| `GET /config/branches` | active branches | **scope-filtered**: GLOBAL users see all; others only their granted branches |
| `GET /config/service-categories` | active service categories | |
| `GET /config/complaint-types` | active complaint types | |
| `GET /config/product-models` | active product models | optional `?q=` search, capped at 500 |
| `GET /config/sla-policies` | active SLA policies | |

All are `GET`, authenticated, no writes — non-sensitive master data to populate
pickers/filters. Consumed via [`config.service.ts`](../../frontend/src/services/config.service.ts)
and `useBranchOptions`.

Where the UI needs an operation the API does not provide, the page shows an
honest `UnavailableNotice` and the gap is listed in
[FRONTEND_COMPLETION_REPORT.md](FRONTEND_COMPLETION_REPORT.md) — nothing is faked.

Money is rendered from decimal strings (never float math); timestamps are ISO
UTC. New backend enum values degrade gracefully (`StatusBadge` → neutral).
