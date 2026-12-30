# API Changes — Phase 2

All new endpoints follow the existing conventions: `authenticate` + `requirePermission`, Zod
validation (`req.validatedQuery` for queries), the standard `{success,data,meta,requestId}`
envelope, repository-layer Prisma access, and record-level scope. **No endpoints were removed or
changed in a breaking way.** No database schema change, no migration.

## New routers (mounted in `src/routes/index.js`)
- `/challans` → `challanRouter`
- `/purchase-orders` → `purchaseOrderRouter`
- `/parts` → `partsRouter`

## Inventory (existing router, added routes)
- `POST /inventory/issue-to-technician` (`inventory:issue`)
- `POST /inventory/return-from-technician` (`inventory:issue`)
- `POST /inventory/defective-receive` (`inventory:write`)
- `POST /inventory/change-condition` (`inventory:adjust`)

## Challans (`/challans`)
`GET /` · `GET /outstanding-rgp` · `POST /` · `GET /:id` · `POST /:id/dispatch` ·
`POST /:id/receive` · `POST /:id/settle`

## Purchase orders (`/purchase-orders`)
`GET /` · `POST /` · `GET /:id` · `POST /:id/submit` · `POST /:id/approve` ·
`POST /:id/cancel` · `POST /:id/receive`

## Parts (`/parts`)
`GET /catalogue` · `GET|POST /models` · `GET|PATCH /models/:id` · `GET|POST /models/:id/bom` ·
`GET|POST /models/:id/ecatalogue` · `DELETE /bom/:bomId` · `DELETE /alternates/:altId` ·
`GET|PATCH /:id` · `POST /:id/discontinue` · `POST /:id/restore` · `GET|POST /:id/alternates`

## Reports (existing router, added routes — all `report:read`)
`GET /reports/complaint-list` · `/parts-used` · `/engineer-attendance` · `/engineer-issue` ·
`/inward` · `/msl-requests` · `/part-pending` · `/transactions`
Each accepts pagination + report-specific filters and `?format=csv`.

## Response-shape notes (for the frontend)
- Paginated list endpoints return a **bare array** in `data` with `meta.pagination` → use `api.list`.
- Sub-collections are **wrapped**: `{ bom:[…] }`, `{ alternates:[…] }`, `{ documents:[…] }`,
  `{ challans:[…] }` (outstanding-rgp), `{ balances:[…] }`, `{ locations:[…] }` → use `pluckArray`.
- Detail reads return a bare object.

## Code change (non-API) worth flagging
`src/modules/inventory/stockEngine.js`: `RETURN_FROM_TECH` added to `DECREMENT_AT_FROM` so a
return correctly removes stock from the technician van (previously it only added to the store).
Covered by a regression test.
