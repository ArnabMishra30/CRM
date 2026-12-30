# API Overview

> Written for: engineers integrating with or extending the SOMS API.

## Conventions

- Base path: **`/api/v1`**. All paths below are relative to it.
- **Auth**: `Authorization: Bearer <accessToken>` on every route except health,
  login, refresh, forgot/reset password.
- **Content type**: JSON. Bodies are validated with Zod; unknown fields are
  stripped, types coerced.
- **Response envelope** (see [ERROR_HANDLING.md](./ERROR_HANDLING.md)):
  - success: `{ "success": true, "data": …, "meta"?: …, "requestId": "…" }`
  - error: `{ "success": false, "error": { "code", "message", "details"? }, "requestId": "…" }`
- **Pagination** (list endpoints): query `page` (1-based), `pageSize` (≤100),
  `sortBy`, `sortDir` (`asc`/`desc`). Meta carries
  `pagination { total, page, pageSize, totalPages, hasNextPage }`.
- **Correlation**: every response carries `X-Request-Id` (echoes an inbound one);
  the same id appears in server logs and in the error envelope.
- **Permissions**: each route requires a `module:action` permission; record-level
  **scope** (branch/dealer/self) is enforced in the service. See
  [RBAC_AND_SCOPES.md](./RBAC_AND_SCOPES.md).

## Health
| Method | Path | Auth |
|---|---|---|
| GET | `/health` | none — liveness |
| GET | `/ready` | none — checks database, 503 if down |

## Auth (`/auth`) — see AUTHENTICATION.md
`POST /login` · `POST /refresh` · `POST /logout` · `POST /forgot-password` ·
`POST /reset-password` · `GET /me` · `GET /sessions` · `POST /logout-all` ·
`POST /change-password`

## RBAC (`/rbac`) — permissions: `rbac:read`, `rbac:manage`
`GET /roles` · `GET /permissions` · `POST /roles` ·
`PUT /roles/:roleKey/permissions` · `POST /users/:userId/roles` ·
`DELETE /users/:userId/roles/:roleKey` · `POST /users/:userId/scopes` ·
`DELETE /users/:userId/scopes/:scopeGrantId`

## Customers (`/customers`) — `customer:read|write|merge`
`GET /` · `POST /` · `GET /:id` · `PATCH /:id` · `GET /duplicates?phone=` ·
`POST /merge` · `POST /:id/addresses` · `POST /:id/contacts` · `POST /:id/products`

The merge endpoint requires the distinct `customer:merge` permission; it records
one authoritative `CustomerMerge` and marks the merged customer `MERGED` while
preserving all references.

## Complaints (`/complaints`) — `complaint:*`
Core: `GET /` · `POST /` · `GET /:id` · `GET /:id/history` ·
`POST /:id/validate` · `POST /:id/cancel` · `POST /:id/reopen` · `POST /:id/close`

Assignment: `GET /:id/assignments` · `POST /:id/assign` · `POST /:id/reassign` ·
`POST /:id/respond` (technician ACCEPT/REJECT)

Visits & OTP: `POST /:id/visits` · `POST /visits/:visitId/check-in` ·
`POST /visits/:visitId/check-out` · `POST /visits/:visitId/abort` ·
`POST /visits/:visitId/proofs` · `POST /visits/:visitId/otp` ·
`POST /visits/:visitId/otp/resend` · `POST /visits/:visitId/otp/verify`

Job reports: `POST /:id/reports` · `POST /reports/:reportId/submit` (→ COMPLETED)
· `POST /reports/:reportId/verify` (→ VERIFIED) · `POST /reports/:reportId/reject`

Parts: `GET /:id/parts` · `POST /:id/parts` · `POST /parts/:partRequestId/approve`
· `POST /parts/:partRequestId/reject`

Escalations: `POST /:id/escalations` · `POST /escalations/:escalationId/transition`

## Technicians (`/technicians`) — `technician:read|write|manage`
`GET /skills` · `POST /skills` · `GET /` · `POST /` · `GET /:id` · `PATCH /:id` ·
`POST /:id/skills` · `DELETE /:id/skills/:skillId` · `POST /:id/attendance` ·
`GET /:id/attendance` · `POST /:id/signals`

## Inventory (`/inventory`) — `inventory:read|write|issue|adjust`
`POST /locations` · `GET /parts` · `POST /parts` · `POST /inward` ·
`POST /transfer` · `POST /adjust` ·
`POST /part-requests/:partRequestId/consume` · `GET /balances` · `GET /movements`
· `POST /reconciliations` · `POST /reconciliations/:id/counts` ·
`POST /reconciliations/:id/close`

## AMC (`/amc`) — `amc:read|write`
`GET /plans` · `POST /leads` · `POST /leads/:leadId/status` · `POST /orders` ·
`POST /orders/:orderId/transition` · `POST /orders/:orderId/payment` (separate
from order status) · `GET /contracts` · `POST /contracts` · `GET /contracts/:id` ·
`POST /contracts/:id/transition` · `POST /contracts/:id/payment` ·
`POST /contracts/:id/renew`

## Claims & Finance (`/claims`) — `claim:read|write|approve`, `finance:read|write`
Claims: `GET /` · `POST /` (create eligible — one per complaint) · `GET /:id` ·
`POST /:id/submit` · `POST /:id/resubmit` · `POST /:id/exclude` ·
`POST /:id/ssi-approve` · `POST /:id/ssi-reject` · `POST /:id/mark-claimed`

Finance: `POST /proformas` · `POST /proformas/:proformaInvoiceId/invoice` ·
`GET /invoices/:taxInvoiceId` · `POST /invoices/:taxInvoiceId/revise` ·
`POST /invoices/:taxInvoiceId/credit-notes` ·
`POST /invoices/:taxInvoiceId/payments`

## Reports (`/reports`) — `report:read`, `finance:read`
`GET /complaints/summary` · `GET /claims/summary` · `GET /inventory/summary` ·
`GET /technicians/performance` · `GET /amc/summary`

## HR (`/hr`) — `hr:read|write`, `hr:salary:read|write` (sensitive)
`GET /leave-types` · `POST /leave-types` ·
`POST /leave-requests/:leaveRequestId/decide` · `GET /payslips` *(sensitive)* ·
`POST /payslips` *(sensitive)* · `GET /employees` · `POST /employees` ·
`GET /employees/:id` · `PATCH /employees/:id` · `POST /employees/:id/leave` ·
`GET /employees/:id/leave` · `POST /employees/:id/salary` *(sensitive)* ·
`GET /employees/:id/salary` *(sensitive)*

## Config / reference (`/config`) — any authenticated user (read-only)
Non-sensitive master-data lists for UI pickers/filters. No writes.
`GET /branches` *(scope-filtered: GLOBAL users see all active branches; others
only their granted branches)* · `GET /service-categories` ·
`GET /complaint-types` · `GET /product-models` *(optional `?q=` search, max 500)*
· `GET /sla-policies`

> Added to support complaint creation (which requires a `branchId`) and to turn
> free-text id fields in the UI into proper pickers. Scope-filtering for branches
> lives in `config.service.listBranches`.
