# Phase 2 (Prompt 2 of 3) — Implementation Summary

**Scope:** Complete operational parity — inward/outward stock, Fresh/Faulty lifecycle,
RGP/NRGP gate passes, purchase orders + goods receipt, full parts management (part
master, model master, BOM, alternates, discontinued, e-catalogue) and the eight
reference reports, with frontend screens for all of it.

**Status: COMPLETE.** No Prompt-3 scope was started.

## What was built

### Backend (Express ESM, Controller→Service→Repository, Zod, Prisma-in-repos)
- **Inventory outward + condition actions** (extended `inventory` module): `issue-to-technician`,
  `return-from-technician`, `defective-receive`, `change-condition` — all through the shared
  append-only ledger engine with optimistic concurrency and no-negative guarantees.
- **Gate passes** (`challan` module, new): RGP/NRGP lifecycle — create (DRAFT) → dispatch
  (DISPATCHED, stock out) → receive (RGP only) → settle. Outstanding/overdue RGP tracking.
- **Purchase orders** (`purchase-order` module, new): create → submit → approve → cancel,
  and goods receipt (partial/full) that posts INWARD stock. Received/remaining derived from
  the ledger; excess receipt rejected. No fabricated vendor/price/tax (SAP owns those).
- **Parts management** (`parts` module, new): part master edit/discontinue/restore, model
  master, BOM, alternates (self/duplicate/direct-cycle rejected), e-catalogue, unified
  catalogue search.
- **Eight reference reports** (`report` module, extended): Complaint, Complaint Parts Used,
  Engineer Attendance, Engineer Issue (RGP), Inward, MSL Request, Part Pending, Transaction —
  each scope-filtered, paginated, with CSV export.
- A shared **stock ledger engine** (`stockEngine.js`) extracted so challans, PO receipts and
  direct inventory ops never diverge.

### Frontend (Next.js App Router, existing neumorphic design system)
- New routes: `/challans` (+ `/challans/[id]`), `/purchase-orders` (+ `/[id]`), `/parts`.
- Extended: `/inventory` (new stock actions + real location pickers + Fresh/Faulty), `/reports`
  (new "Operational reports" tab for the eight reports with filters + CSV export).
- New nav items (permission-gated): Parts catalogue, Gate passes, Purchase orders.
- New service clients: `challans`, `purchaseOrders`, `parts`; extended `inventory`, `reports`.
- A `download()` helper on the API client for authenticated CSV export.

## Key decisions
- **No schema change.** Every Prompt-2 workflow is supported by the existing 98-model schema.
  PO received-qty is derived from the ledger; RGP overdue from `dispatchedAt + 30d`; approval
  and cancel-reason recorded in the audit log. See `PURCHASE_ORDER_WORKFLOW.md`.
- **A real stock-integrity bug was found and fixed** by the new tests: `RETURN_FROM_TECH`
  incremented the destination but never decremented the source (stock created from nothing).
  Fixed in `stockEngine.js` (`DECREMENT_AT_FROM`).

## Verification (all executed — see `TEST_RESULTS.md`)
- Backend unit/API: **68 passed**. New DB-integration (real PostgreSQL `soms_test`): **15 passed**.
- Frontend: `tsc --noEmit` **0 errors**, ESLint **0 warnings**, `next build` **clean (35 routes)**.
- Live smoke against the running server + demo data: **14/14 endpoints OK** (incl. CSV).

## Run locally
```
# backend  (http://localhost:4000/api/v1)
cd backend && npm start
# demo data
cd backend && npm run db:seed:demo
# frontend (http://localhost:3001 — :3000 is taken by another local app)
cd frontend && npm run build && npx next start -p 3001
```
Backend CORS must allow the frontend origin: `CORS_ORIGINS=http://localhost:3000,http://localhost:3001`.
Demo logins (password `Demo@12345`): `manager@demo.local`, `support@demo.local`, `tech1@demo.local`.
