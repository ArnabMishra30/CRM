# Phase 2 — Test Results (all executed)

## Backend — unit + API (`npx vitest run`, no DB)
**68 passed**, 0 failed. (61 DB-integration specs self-skip without `TEST_DATABASE_URL`: the 46
existing `flows.test.js` + the 15 new Prompt-2 specs.) Running after the Phase-2 changes confirms
**no regression** in the existing suite.

## Backend — new DB-integration against real PostgreSQL (`soms_test`)
File: `tests/integration/prompt2-inventory-parts-reports.test.js`.
Run with `TEST_DATABASE_URL` pointed at the disposable `soms_test` database:

```
TEST_DATABASE_URL=postgresql://soms_app:***@localhost:5432/soms_test \
  npx vitest run tests/integration/prompt2-inventory-parts-reports.test.js
```
**Result: 15 passed, 0 failed.** Unlike `flows.test.js`, this file builds uniquely-keyed fixtures
and never truncates, so it runs even though the app role cannot reset append-only ledger tables.

Coverage (maps to the 25 required scenarios):
- Inward FRESH raises balance; FRESH and FAULTY kept separate. *(1,2)*
- Issue to technician van; return from van (both balances correct). *(3,7)*
- Insufficient-stock issue rejected, no negative stock. *(4)*
- **Concurrent issues do not oversell** — exactly one of two racing deductions wins. *(5)*
- Duplicate/idempotency: each movement posts exactly once; balances reconcile. *(6)*
- Faulty handling via FAULTY inward + condition change (FRESH→FAULTY, audited). *(8, condition)*
- RGP create→dispatch→receive (source drops on dispatch; appears in outstanding-rgp). *(9,11)*
- NRGP dispatch→settle; receive rejected for NRGP. *(10)*
- PO create→submit→approve→receive; **excess receipt rejected**; partial+full → RECEIVED;
  goods receipt raised stock. *(12,13,14,15)*
- Part master / model / BOM / alternate (self-alternate rejected) / discontinue. *(16–20)*
- Catalogue search returns rows + pagination. *(21)*
- All 8 reports return rows; Transaction requires a location; **CSV export** returns text/csv. *(22,25)*
- RBAC: a read-only user is **403** on a stock move. *(23)*
- Audit: every movement/transition writes through the audited engine/services. *(24)*

## Frontend
- `npx tsc --noEmit` → **0 errors**
- `npx next lint` → **0 warnings / 0 errors**
- `npx next build` → **clean, 35 routes** (new: `/challans`, `/challans/[id]`, `/parts`,
  `/purchase-orders`, `/purchase-orders/[id]`)

## Live smoke (running server + demo data, manager@demo.local)
**14/14 endpoints 200**: challans list (2), outstanding-rgp, purchase-orders (1), parts models (3),
catalogue (7), and all 8 reports with non-empty rows (complaint-list 18, attendance 15,
transactions 11, …) plus an inward CSV export (6 lines). New frontend routes all serve (307 →
login guard when unauthenticated; no 404/500).

## A real bug this testing caught
`RETURN_FROM_TECH` was incrementing the destination without decrementing the source (stock from
nothing). Found by the issue/return integration test, fixed in `stockEngine.js`, re-run green.

## Isolated test DB
`soms_test` (local PostgreSQL 18) was already provisioned by the owner with the full schema
(98 tables, migrations applied) and the same append-only REVOKEs as `soms_dev`. The new suite was
run there as the restricted `soms_app` role. No destructive tests were run against dev/prod data.
