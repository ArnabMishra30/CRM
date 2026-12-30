# 03 — Inventory & Parts Gap Analysis

> Compares SOMS inventory/parts against HSP Stock-In, Stock-Out, Inventory and Parts-Management modules (`docs/reference-audit/02-module-inventory.md`, `docs/workflow-spec/05-inventory-amc-workflows.md`). Evidence `path:line`; live results from doc 07.

## 1. What is implemented and correct

| Capability | Endpoint | Evidence | Live |
|---|---|---|---|
| Spare-part master | `POST/GET /inventory/parts` | inventory.service.js:247,255 | — |
| Locations (branch/engineer/warehouse/transit/distributor) | `POST /inventory/locations` | :238; createLocationSchema types | seeded |
| Inward (receipt) +bin, condition, mode | `POST /inventory/inward` | :127 | **TEST04 PASS** (+5 to bin) |
| Transfer (one ledger row, both ends) | `POST /inventory/transfer` | :138, type TRANSFER_OUT :144 | code-verified |
| Adjust (increase/decrease) | `POST /inventory/adjust` | :151 | TEST05 |
| Consume (issue approved part to complaint) | `POST /inventory/part-requests/:id/consume` | :177; PARTS_PENDING→IN_PROGRESS :201-205 | **TEST03 PASS** |
| Balances (per location/bin/condition) | `GET /inventory/balances` | :213; key=(location,bin,part,condition) adjustBalance:31-40 | probe-verified |
| Movements ledger (immutable) | `GET /inventory/movements` | :223; append-only (DB revoke) | — |
| Reconciliation (open/count/close→ADJUSTMENT) | `POST /inventory/reconciliations[...]` | :269,279,302; posts ADJUSTMENT per variance :310-324 | **TEST04 PASS** |

### Correctness guarantees (verified)
- **Negative-stock protection**: `adjustBalance` throws `RuleViolationError` on no-balance deduct (:38) and `newQty<0` (:46-48). Live TEST05 failure message: *"Insufficient stock: have 0, need 19"*.
- **Optimistic concurrency**: `updateBalanceVersioned(id, version, qty)` → `ConcurrencyError` on version mismatch (:49-53), retried by `withConcurrencyRetry` (:102-116).
- **No oversell under concurrency** (live **TEST05 PASS**): two simultaneous full-quantity DECREASE requests → **exactly one succeeded, balance floored at 0, never negative**; the loser was rejected by the **`movementNo` unique constraint (409)** — a second independent safety net alongside the version guard.
- **Immutable ledger**: `stock_movements` has UPDATE/DELETE revoked from the app DB role (revoke-ledger-writes.sql); balances are maintained-state mutated transactionally per movement (not recomputed on read).

## 2. MovementType: schema vs reachable

Schema enum = 12 types (schema.prisma:196-209). **Only 4 are emitted by an endpoint**: `INWARD`, `TRANSFER_OUT`, `ADJUSTMENT`, `CONSUME`. The other 8 are schema-only / direction-pre-wired but **unreachable**:

| Type | HSP feature it backs | Status |
|---|---|---|
| `ISSUE_TO_TECH` | #28 Issue To Engineer (RGP/NRGP) | direction wired (service:94), **no endpoint** (issue happens via CONSUME instead) |
| `RETURN_FROM_TECH` | #25 Stock Return From Engineer | **MISSING endpoint** |
| `DEFECTIVE_RECEIVE` | #24 Defective Receiving | **MISSING endpoint** |
| `CHALLAN_OUT` | #26 Defective Spare Challan + dispatch | **MISSING endpoint** (Challan model schema-only) |
| `RETAIL_SALE` | #27 HSP Retail Sale | **MISSING endpoint** |
| `TRANSFER_IN` | paired transfer | folded into single TRANSFER_OUT row |
| `RESERVE`/`UNRESERVE` | soft allocation | **MISSING endpoint** |

## 3. Fresh/Faulty and RGP/NRGP — the honest picture

- **Fresh/Faulty**: `StockCondition` (FRESH/FAULTY) is a real **balance dimension** — accepted on inward/transfer/adjust/consume/count, keyed into the balance row (adjustBalance:31-33). **But there is no fresh↔faulty conversion workflow and no defective-receive endpoint.** → **PARTIAL** (#19).
- **RGP/NRGP**: `MovementMode` (RGP/NRGP/NONE) is accepted on inward/transfer and **persisted on the movement row only** (`mode: input.mode ?? 'NONE'` service:70). **No RGP/NRGP business logic** (no returnable-gate-pass tracking, no outstanding-RGP report). → recorded, not enforced.

## 4. Gaps vs HSP (ranked)

| # | HSP feature | Class | Why it matters | Layer |
|---|---|---|---|---|
| 24 | Defective Receiving from technician | MISSING | closes the faulty-return loop; feeds claims/SAP | BE endpoint (DB ready) |
| 25 | Stock Return From Engineer + RGP | MISSING | reconciles engineer van-stock; RGP compliance | BE endpoint |
| 26 | Defective Spare Challan + Dispatch | MISSING | physical dispatch doc to HSP/DSC | BE + DB (Challan schema-only) + print |
| 27 | HSP Retail Sale | MISSING | chargeable counter sale | BE endpoint |
| 28 | Issue To Engineer (RGP/NRGP) | PARTIAL | standalone issue (not tied to a complaint) + RGP gate pass | BE endpoint + logic |
| 29 | BOM Master (spare↔model) | MISSING | drives part selection/alternates | BE + DB + FE |
| 32 | MSL PO + request view | MISSING | min-stock replenishment | BE (PurchaseOrder schema-only) + FE |
| 33 | SAP Receiving Data | PARTIAL | auto-receive from SAP GRN | integration |
| 36a | Model Master CRUD + warranty validity | PARTIAL | currently read-only config | BE write + FE |
| 36b | Alternate / Discontinued / E-Catalogue | MISSING | parts catalogue depth | BE + DB + FE |

## 5. Frontend coverage (from doc 06)
`/inventory` has real tabs Parts/Balances/Movements/Reconciliation, stock-action modals (inward/transfer/adjust gated by `inventory:write`/`issue`/`adjust`), and two honest notices: *"No reconciliation history list"* (missing `GET /inventory/reconciliations`, `/locations`, `/part-requests`) and a permission-gated reconciliation panel. No mock data.

## 6. Verdict
Inventory **core** (receive, transfer, adjust, consume-to-complaint, balances, reconciliation, concurrency, immutability) is **MATCH/ENHANCED and production-credible**. HSP's **breadth** of stock-movement document types (challan, RGP issue/return, defective receive, retail) and the **parts catalogue** (BOM/alternate/discontinued/e-catalogue, model-master CRUD) are the principal gaps — mostly "schema exists, endpoint missing", so they are additive build work, not redesign.
