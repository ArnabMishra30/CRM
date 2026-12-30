# API Changes — Phase 1

All additions follow existing conventions: `authenticate` middleware, granular
`requirePermission`, record-level scope, Zod query/param validation, pagination where
appropriate, and the standard `sendSuccess/sendCreated` envelope with `meta.pagination`.
**No database schema change and no migration** were made.

## New modules
| Module | Mount | Notes |
|---|---|---|
| `finance-config` | `/finance-config` | billing entities, GST configs, payout matrix + rules (see `FINANCIAL_CONFIGURATION.md`) |
| `attachment` | `/attachments` | evidence upload/list/meta/content (see `FILE_UPLOAD_ARCHITECTURE.md`) |
| `notification` | `/notifications` | in-app notifications, user-scoped |
| `audit` | `/audit` | append-only audit-log reader (`audit:read`) |

## New read endpoints
| Method | Path | Perm | Returns |
|---|---|---|---|
| GET | `/complaints/:id/visits` | `complaint:read` | `{ visits: [...] }` |
| GET | `/complaints/:id/reports` | `complaint:read` | `{ reports: [...] }` |
| GET | `/attachments?entityType&entityId` | `complaint:read` | `{ attachments: [...] }` |
| GET | `/attachments/:id` | `complaint:read` | attachment meta |
| GET | `/attachments/:id/content` | `complaint:read` | file bytes (authenticated) |
| GET | `/notifications` | authenticated (self-scoped) | bare array + `meta.pagination` |
| GET | `/notifications/unread-count` | authenticated (self-scoped) | `{ unread: n }` |
| GET | `/audit` | `audit:read` | paginated audit entries |
| GET | `/inventory/locations` | `inventory:read` | branch-scoped locations |
| GET | `/inventory/part-requests` | `inventory:read` | scoped via complaint |
| GET | `/inventory/reconciliations` | `inventory:read` | scoped via location |
| GET | `/technicians/:id/signals` | `technician:read` | performance signals |
| GET | `/rbac/users` | `rbac:read` | user directory (identity + roles/scopes, **never** password) |

## New write endpoints
| Method | Path | Perm |
|---|---|---|
| POST | `/attachments` | `complaint:work` |
| POST | `/notifications/:id/read` | authenticated (self-scoped) |
| POST | `/notifications/read-all` | authenticated (self-scoped) |
| (finance-config writes) | see `FINANCIAL_CONFIGURATION.md` | write / activate |

## Changed endpoints (behavior/shape fixes, no contract break for consumers)
- **`GET /notifications`** — now returns a **bare array** in `data` (with `meta.pagination`) to
  match the paginated-list convention used across the API (e.g. `GET /complaints`), so the
  client's `api.list()` consumes it uniformly. (Route added this phase; aligned before release.)
- **`claim.routes.js`** — moved literal list routes `GET /claims/proformas` and `GET /claims/invoices`
  **above** `GET /:id`, which was previously capturing them (they returned 404).
- **`amc` list orders** — `orderBy` corrected from a non-existent `createdAt` to `orderedAt`
  (`AmcOrder` has no `createdAt`), fixing a 500.

## Permission seed additions
`seed.js` now seeds concrete permissions `finance:config:read|write|activate` and `audit:read`,
adds `audit` to the module list, and grants `audit:read` to the manager role template.

## Missing backend endpoints (still gaps — surfaced honestly in the UI, not faked)
- No server-side **config editor** endpoint for general business/SLA config beyond finance-config
  (the Admin "Configuration" tab points users to `/finance-config`).
- No **integration status** endpoint (SAP/SMS/email) — Admin shows an explicit "not available"
  panel.
- No complaint-list filter by `technicianId` — the technician "assigned jobs" view relies on
  SELF scope instead; a dedicated filter is a future enhancement.
- No standalone **payslip** list endpoint beyond the permissioned HR panel's own source.
