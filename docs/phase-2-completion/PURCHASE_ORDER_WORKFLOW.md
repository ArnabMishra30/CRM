# Purchase Order & Goods Receipt Workflow

Module: `src/modules/purchase-order/`. Scope is by branch.

## Lifecycle
```
DRAFT ──submit──▶ SUBMITTED ──approve──▶ APPROVED ──receive(full)──▶ RECEIVED
  │                   │                      │
  └───────────── cancel (any non-terminal) ──┘ ──▶ CANCELLED
```

| Method | Path | Perm | Notes |
|---|---|---|---|
| GET | `/purchase-orders` | `inventory:read` | list (status/type/branch filters) |
| POST | `/purchase-orders` | `inventory:write` | create → DRAFT; `type`(MSL/REORDER/MANUAL), `locationId`, `lines[]` |
| GET | `/purchase-orders/:id` | `inventory:read` | detail with per-line received/remaining/fullyReceived |
| POST | `/purchase-orders/:id/submit` | `inventory:write` | DRAFT → SUBMITTED |
| POST | `/purchase-orders/:id/approve` | `inventory:adjust` | SUBMITTED → APPROVED (approver recorded in audit) |
| POST | `/purchase-orders/:id/cancel` | `inventory:adjust` | not from RECEIVED/CANCELLED; reason recorded in audit |
| POST | `/purchase-orders/:id/receive` | `inventory:write` | goods receipt; posts INWARD stock |

## PO → Goods Receipt → Stock → Balance
- Receipt lines post `INWARD` movements (`referenceType='PO'`, `referenceId=poId`) to the PO's
  location, through the same ledger engine — so a receipt raises stock balances exactly like any
  other inward.
- **Received quantity per line is derived from the ledger** (sum of PO-referenced INWARD
  movements), not stored on the line. `remaining = ordered − received`.
- **Excess receipt is rejected:** receiving more than a line's remaining throws `RULE_VIOLATION`.
- Receiving every line to its full ordered quantity flips the PO to `RECEIVED` (computed inside
  the receipt transaction); partial receipts leave it `APPROVED`.

## Why no vendor / price / tax
The reference HSP purchase order is a replenishment/MSL document; partner, pricing and tax are
owned by SAP, not this system. We therefore **do not fabricate** a vendor, unit price, tax rate
or company code. `paymentTerm` is a free-text note. This is why no additive schema column was
needed for Prompt 2.

## Verified
An integration test runs create → submit → approve → receive, asserts an **excess receipt is
rejected**, then does a partial (4) + full (6) receipt of a 10-unit line, asserts the PO becomes
`RECEIVED` and that the goods receipt raised the store balance by the full 10.
