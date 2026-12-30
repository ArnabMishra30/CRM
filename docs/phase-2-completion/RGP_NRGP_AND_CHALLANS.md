# Gate Passes — RGP / NRGP / Challans

Module: `src/modules/challan/`. A challan is a real business document with its own lifecycle,
not a relabelled stock issue. Scope is by the source location's branch.

## Model
`Challan { challanNo, type(DEFECTIVE_OUT|ISSUE|TRANSFER|RETURN), mode(RGP|NRGP|NONE),
status(DRAFT|PENDING_DISPATCH|DISPATCHED|RECEIVED|SETTLED), fromLocationId, toLocationId,
dispatchedAt, receivedAt, courier/lrNo/transporter, lines[] }`

## Endpoints
| Method | Path | Perm | Effect |
|---|---|---|---|
| GET | `/challans` | `inventory:read` | list (status/type/mode/fromLocation filters) |
| GET | `/challans/outstanding-rgp` | `inventory:read` | dispatched RGPs not yet returned |
| POST | `/challans` | `inventory:write` | create → DRAFT (no stock moved) |
| GET | `/challans/:id` | `inventory:read` | detail (+ decorated outstanding/overdue/expectedReturnBy) |
| POST | `/challans/:id/dispatch` | `inventory:write` | DRAFT → DISPATCHED, posts CHALLAN_OUT (stock leaves source) |
| POST | `/challans/:id/receive` | `inventory:write` | **RGP only** DISPATCHED → RECEIVED, books returned stock |
| POST | `/challans/:id/settle` | `inventory:write` | RECEIVED → SETTLED, or NRGP DISPATCHED → SETTLED |

## RGP (Returnable Gate Pass)
- Full lifecycle: create → dispatch → **receive** (returned) → settle.
- `outstanding` = dispatched quantity not yet received; `overdue` = `now > dispatchedAt + 30d`
  (`RGP_RETURN_WINDOW_DAYS`, a constant — no schema column needed).
- `outstanding-rgp` lists everything still awaiting return, with the overdue flag.

## NRGP (Non-Returnable Gate Pass)
- No return leg. `receive` is **rejected** for NRGP. It settles directly from DISPATCHED → SETTLED.
- Used for defective scrap-out and other one-way movements.

## Integrity
- Dispatch/return states cannot become inconsistent: receive is gated to RGP+DISPATCHED, settle
  to RECEIVED (or NRGP+DISPATCHED); each transition is a single audited step.
- All stock effects go through the same ledger engine as direct inventory ops — a gate pass can
  never create or destroy stock.

## Verified
Integration tests run an RGP create→dispatch→receive (asserting the source balance drops on
dispatch and it appears in outstanding-rgp) and an NRGP dispatch→settle (asserting receive is
rejected). Live smoke shows 2 demo challans (1 RGP, 1 NRGP) and the outstanding-rgp endpoint.
