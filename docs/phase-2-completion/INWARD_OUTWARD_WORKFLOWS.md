# Inward / Outward Stock & Fresh/Faulty Workflows

All stock changes are append-only `StockMovement` rows; balances are derived state updated
**only** inside `src/modules/inventory/stockEngine.js` under optimistic concurrency
(`StockBalance.version`) with a hard no-negative guard. Nothing mutates balances directly.

## Inward
- **Endpoint:** `POST /inventory/inward` (`inventory:write`)
- **Body:** `toLocationId`, `sparePartId`, `quantity` (>0), `condition` (FRESH|FAULTY, default FRESH),
  `mode?`, `referenceType?`, `referenceId?`, `toBinId?`, `note?`
- Posts an `INWARD` movement and raises the balance at the destination/condition.

## Outward
| Action | Endpoint | Perm | Movement | Effect |
|---|---|---|---|---|
| Transfer | `POST /inventory/transfer` | `inventory:issue` | TRANSFER_OUT/IN | − from, + to |
| Issue to technician | `POST /inventory/issue-to-technician` | `inventory:issue` | ISSUE_TO_TECH | − store, + van |
| Return from technician | `POST /inventory/return-from-technician` | `inventory:issue` | RETURN_FROM_TECH | − van, + store |
| Receive defective | `POST /inventory/defective-receive` | `inventory:write` | DEFECTIVE_RECEIVE | + (FAULTY) |
| Adjust | `POST /inventory/adjust` | `inventory:adjust` | ADJUSTMENT | ± (needs `direction` INCREASE/DECREASE) |
| Change condition | `POST /inventory/change-condition` | `inventory:adjust` | paired ADJUSTMENT | − fromCondition, + toCondition |

Issue-to-technician requires an `ENGINEER`-type destination (a technician van). Return is its
mirror. All moves validate available quantity, respect FRESH/FAULTY and location/bin, and are
audited.

## Fresh / Faulty lifecycle
- FRESH and FAULTY are **separate balances** at the same (location, bin, part).
- Faulty stock is **never** auto-converted to fresh. The only way to re-classify is
  `change-condition`, which requires `inventory:adjust`, a differing from/to condition, and a
  reason; it posts two paired ADJUSTMENT movements (remove at fromCondition, add at toCondition)
  so the ledger stays balanced and auditable.
- Negative stock is impossible (the engine throws `RULE_VIOLATION` before a balance can go < 0).
- Concurrent issues cannot oversell: the versioned balance update makes exactly one of two
  racing deductions win; the other retries then fails cleanly. (Proved by an integration test.)

## Corrections
Finalized ledger movements are never edited or deleted (the DB also REVOKEs UPDATE/DELETE on
`stock_movements` from the app role). A mistake is corrected with a reversing ADJUSTMENT, not an edit.
