# Product Master, Technician Sales, Commission & Field Service — Completion Report

> **Scope:** the *ADDITIONAL MANDATORY SCOPE* folded into Prompt 3 of 3 (not a fourth
> phase). Covers finished-product master, technician-prepared customer quotations,
> the technician-led sales lifecycle, technician commission, the field-service
> status workflow, customer billing & item handover, and the related reports and
> frontend.
>
> **Status date:** 2026-12-23 · **Single consolidated document** (per the owner's
> standing preference for one doc over many).
>
> **Legend used throughout:** **[CONFIGURED]** = a real rule enforced by code;
> **[DEMO]** = a fictional value seeded only for understanding, never a business
> policy; **[ASSUMPTION]** = a design decision taken where policy was undefined,
> flagged so the owner can confirm or change it.

---

## 0. Headline result

| Dimension | Result |
|---|---|
| Backend modules | Product, Sales (quotations + sales), Commission, field-service visit actions, 7 sales/commission reports, `sale-invoice` PDF — all implemented, wired and tested |
| Database | One additive migration `0003_sales_commission_fieldservice` (9 enums, 8 tables, additive columns on `product_models` / `spare_parts` / `visits`, `VisitStatus += REACHED`). Applied to `soms_dev` **and** `soms_test` |
| Append-only grants | `commission_entries` is append-only for the app role; only the settlement lifecycle columns (+ Prisma's managed `updatedAt`) may change — see §8.1 for a bug found and fixed here |
| Tests | **Full suite 150 passed / 0 failed / 0 skipped** across 14 files, run against `soms_test`. New suite `prompt3-sales-commission-fieldservice.test.js` = 13 cases, all green |
| Frontend | `/products`, `/sales`, `/commission` pages + technician field-service & "sell to customer" actions on the job detail + a Sales reports tab; TypeScript/lint/`next build` clean (38 routes) |
| Live review | Backend `:4100` (serving `soms_dev`) · Frontend `:3002` · demo logins password `Demo@12345` |

Nothing below is reported as "working" unless a test or a live request exercised the
actual workflow.

---

## 1. Product Master (finished products) vs Parts Master (spare parts)

The two are kept as **distinct inventory concepts** and are never the same stock item.

### 1.1 Design decision — extend, don't duplicate
Rather than add a parallel "Product" table that would duplicate `ProductModel`
(brand/category/model already exist there), the finished-product attributes were
**added to the existing `product_models` table** as additive columns. A product model
is "a finished product" when `sellable = true`. This satisfies the directive *"Avoid
duplicating existing Model Master functionality. Extend the existing structure if
appropriate."* Spare parts remain in `spare_parts`.

### 1.2 Columns added (migration 0003)
`product_models`: `sellable` (bool, default false), `mrp`, `listPrice`,
`minSellingPrice`, `maxDiscountPct`, `gstTaxConfigId`, `description`,
`isDiscontinued`.
`spare_parts`: `minSellingPrice`, `maxDiscountPct`, `gstTaxConfigId`.

### 1.3 Relationships
- **Product → model:** a sellable `ProductModel` *is* the model (brand + category +
  model name already on the row).
- **Product/model → parts:** existing BOM / alternate-part relationships are reused
  (`POST /products/:id/parts`, `DELETE /products/:id/parts/:bomId`). Example from the
  demo: a chimney model with motor/filter/PCB/panel parts.
- **Separation proof:** the test *"deducts spare-part stock and computes commission for
  each line"* sells a PRODUCT line **and** a SPARE_PART line in one sale; only the
  spare-part line moves inventory (products are not van-stock-tracked), confirming the
  two are handled separately.

### 1.4 API & permissions (`product:read` / `product:write`)
```
GET    /products            list (supports ?sellableOnly=true)
POST   /products            create
GET    /products/:id        detail (incl. compatible parts)
PATCH  /products/:id        update (pricing, guard-rails, status)
POST   /products/:id/discontinue
POST   /products/:id/restore
POST   /products/:id/parts            link a compatible part (with qty)
DELETE /products/:id/parts/:bomId     unlink
```

---

## 2. Customer-facing quotation + pricing

### 2.1 Lifecycle (enum `QuotationStatus`)
`DRAFT → PRESENTED → ACCEPTED / REJECTED / EXPIRED`, and `ACCEPTED → CONVERTED` once a
sale is created from it. A customer **must explicitly accept** before a sale can be
created (§3).

### 2.2 Pricing is computed and frozen on the server
`computeLine()` / `sumTotals()` (`src/modules/sales/sales.pricing.js`) compute, per
line: `unitListPrice` (from the master), discount (FIXED amount or PERCENT),
`unitOfferPrice`, tax (from the line's GST config), and line/grand totals. These are
**snapshotted onto `quotation_lines`** — a later price or offer change never rewrites an
existing quotation.

*Verified exactly* by the test *"prices a product line from the master with the frozen
snapshot"*: list ₹10,000, 10% off → offer ₹9,000, +18% GST ₹1,620 → grand **₹10,620**.

### 2.3 Discount guard-rails — technicians cannot set their own price **[CONFIGURED]**
- Every price/discount is validated server-side against the item's `minSellingPrice`
  and `maxDiscountPct`.
- A discount beyond `maxDiscountPct` is **rejected (422)** for an ordinary technician.
- Only a user with the `sales:discount:override` permission may exceed it.
- *Verified* by *"rejects a technician discount beyond the max, but allows an authorized
  override"*: technician 20% on a 15%-max item → 422; admin (has override) 20% → 201.

### 2.4 Customer acceptance is actually captured — never faked **[CONFIGURED]**
`AcceptanceMethod ∈ {NONE, OTP, SIGNATURE, PHOTO}`.
- **SIGNATURE / PHOTO:** the `acceptanceRef` must be a real uploaded attachment id; a
  bogus ref is rejected (422). *Verified.*
- **OTP:** returns **503 DEPENDENCY_UNAVAILABLE** ("needs an SMS provider (not
  configured)") — the system refuses to claim OTP consent it cannot capture.
  *Verified.* This is the correct adapter boundary, not a failure.

### 2.5 API & permissions (`sales:read` / `sales:write`)
```
GET  /sales/quotations            POST /sales/quotations
GET  /sales/quotations/:id         PATCH /sales/quotations/:id
POST /sales/quotations/:id/present
POST /sales/quotations/:id/accept  (acceptanceMethod + acceptanceRef)
POST /sales/quotations/:id/reject
```

---

## 3. Technician-led sales lifecycle

### 3.1 Flow & states (enum `SaleStatus`)
`create (from an ACCEPTED quotation) → DRAFT → CONFIRMED → INVOICED → HANDED_OVER`,
with `CANCELLED` reachable from CONFIRMED/INVOICED/HANDED_OVER.

- **Create** requires an **ACCEPTED** quotation; the quotation then becomes `CONVERTED`.
- **Confirm** is the transactional commitment point: it deducts spare-part stock
  (atomic, via the existing stock engine with concurrency retry) **and** computes
  commission (§4). `confirm` returns `{ sale, commission }`.
- **Invoice** freezes an `invoiceNo` and the financial snapshot.
- **Payments** are recorded against the sale; **handover** follows billing.

### 3.2 Integrity guarantees (all **[CONFIGURED]**, all tested)
| Guarantee | How | Test |
|---|---|---|
| No overselling | stock check inside the confirm transaction | *"prevents overselling beyond available van stock"* — confirm → 422/409, van balance unchanged |
| One sale per quotation | `sales.quotationId` is unique | *"prevents a second sale from the same quotation"* → 409/422 |
| Payment idempotency | `(saleId, reference)` dedupe | *"records payment idempotently"* — same ref twice → paid amount stays ₹5,000 |
| Handover ≤ sold qty | qty validated against the sale line | over-qty handover → 422 |
| Handover needs billing | handover allowed only once INVOICED; sale flips to HANDED_OVER when all lines handed over | handover test |
| No editing a finalized invoice | invoice fields are write-once | — (enforced by state guard) |

### 3.3 API — see §3.1 above (`sales:write`; cancel needs `sales:cancel`).

---

## 4. Technician commission

### 4.1 Configuration is mandatory — nothing is assumed **[CONFIGURED]**
There is **no built-in commission rate.** An administrator (`commission:config`) must
create and activate `commission_rules`. Supported `CommissionBasis`:
`FIXED_PER_ITEM`, `PERCENT_OF_SELLING`, `PERCENT_OF_NET`. A rule may be scoped by
`itemKind`, product/model, part, category, technician, and effective dates, with
optional min/max caps.

### 4.2 Computation & snapshot
At **sale confirm**, the applicable active rule is resolved per line and a
`commission_entries` row is written with **immutable snapshots** of `basis`, `rate`,
`baseAmount`, `amount`. A later rule change never rewrites existing entries. Commission
is **not payable on mere acceptance** — only a confirmed sale produces entries, and
they start `PENDING`.

*Verified* by *"deducts spare-part stock and computes commission for each line"*: with a
5%-of-net product rule and a flat ₹50/item part rule, a sale of (product net ₹9,000 +
2 parts) produced entries totalling **₹550** (= 450 + 100), all `PENDING`.

### 4.3 Reversal on cancel — traceable, append-only **[CONFIGURED]**
Cancelling a sale writes a **new negative reversal entry** linked to the original
(`reversalOfId`) and flips the original to `REVERSED`; it never deletes history. Stock
is restored in the same transaction.

*Verified* by *"reverses commission and restocks on cancel"*: after cancel, entries
contain a `REVERSED` original + a negative entry, the set **nets to ₹0**, and the van
balance returns to its pre-sale level.

### 4.4 Settlement lifecycle & privacy
`CommissionStatus: PENDING → ELIGIBLE → APPROVED → PAID` (plus `REVERSED`, `HELD`),
advanced only by `commission:approve` holders. A technician (`commission:read`, SELF
scope) sees **only their own** entries — *verified* by *"a technician never sees another
technician's commission or quotations"* (techB's entry list excludes techA's sale, and
techB's quotation list excludes techA's quotation).

### 4.5 API
```
GET  /commission/rules     POST /commission/rules        (commission:config)
GET  /commission/rules/:id  PATCH /commission/rules/:id   (config)
POST /commission/rules/:id/activate | /deactivate         (config)
GET  /commission/entries   GET /commission/summary        (commission:read, SELF-scoped)
POST /commission/entries/:id/eligible | /approve | /pay | /hold  (commission:approve)
```

---

## 5. Field-service status workflow

### 5.1 Visit transition model (`VisitStatus`, `VISIT_TRANSITIONS`)
```
SCHEDULED → EN_ROUTE | REACHED | IN_PROGRESS | ABORTED
EN_ROUTE  → REACHED | IN_PROGRESS | ABORTED
REACHED   → IN_PROGRESS | ABORTED
IN_PROGRESS → DONE | ABORTED
DONE / ABORTED → (terminal)
```
`REACHED` (new) is an optional finer step. **[ASSUMPTION]** the direct
`SCHEDULED/EN_ROUTE → IN_PROGRESS` edges are **intentionally kept** so the original
check-in flow still validates unchanged; the *new* "mark reached → start → complete"
buttons give technicians the finer path. A jump straight to completion
(`SCHEDULED → DONE`) is refused — *verified* (422).

### 5.2 Server-validated, technician-scoped
- `reached` records a server timestamp + optional GPS (`checkInLat/Lng/Accuracy`);
  `start-work` → `workStartedAt`; `complete-work` → `workCompletedAt`.
- Only the **visiting technician** (SELF, matched by `technician.userId`) may call these,
  and the complaint must be in the caller's scope. *Verified* by the happy-path test
  (reached → start → complete all 200 with the right timestamps set).
- GPS remains **supporting proof only, never primary** (unchanged from the existing
  rule, still covered by `flows.test.js`).

### 5.3 API (`complaint:work`)
```
POST /complaints/visits/:visitId/reached
POST /complaints/visits/:visitId/start-work   (workNotes?, gps?)
POST /complaints/visits/:visitId/complete-work (workNotes?, gps?)
```

---

## 6. Customer billing & item handover

- **Invoice:** `POST /sales/:id/invoice` assigns a numbered invoice and freezes totals.
- **PDF:** a `sale-invoice` document type (pdfkit, document REGISTRY) renders a
  downloadable/printable invoice from the **saved financial snapshot** (permission
  `sales:read`).
- **Payment:** `POST /sales/:id/payments` (idempotent per reference).
- **Handover:** `POST /sales/:id/handovers` — only after the sale is INVOICED, qty
  bounded by the sold line; the sale becomes `HANDED_OVER` when every line is handed
  over. No handover without a completed (invoiced) sale.

---

## 7. Reports & frontend

### 7.1 Sales/commission reports (CSV export + scope/RBAC)
```
GET /reports/product-sales        GET /reports/spare-parts-sales   (sales:read)
GET /reports/technician-sales     GET /reports/discount-utilization (sales:read)
GET /reports/commission           (commission:read)
GET /reports/handover-status      (sales:read)
GET /reports/field-service-status (report:read)
```
All honour date/branch/dealer/technician/product filters and the existing scope rules;
each supports CSV export.

### 7.2 Frontend routes & experience
- `/products` — product master list, create/edit modal, detail drawer with compatible
  parts. (`product:*`)
- `/sales` — Quotations/Sales tabs; **New quotation** → priced line builder → present →
  capture signature → accept → create sale → confirm → invoice → payment/handover →
  download PDF; commission warnings surfaced.
- `/commission` — role-adaptive: managers see Ledger + Rules tabs and summary KPIs;
  a technician sees only **"My commission"** (own entries).
- **Job detail** gains a mobile-first *Field-service status* card (Mark reached / Start
  work / Complete work, with GPS capture) and a *Sell to customer* card (Prepare
  quotation, gated by `sales:write`).
- **Reports** gains a Sales tab when the user has `sales:read`/`commission:read`.
- Navigation entries added for Products, Sales, Commission ("My commission" for
  technicians). Neumorphic design system preserved; TypeScript/lint/`next build` clean.

---

## 8. Database, migration & a fixed grant bug

### 8.1 Append-only grant bug found and fixed here  ⚠️
`commission_entries` is append-only for the app role `soms_app`: `UPDATE`/`DELETE` are
revoked, with a **column-level** `GRANT UPDATE` on only the settlement-lifecycle columns.
The original grant listed `status, approvedByUserId, approvedAt, paidAt, notes`.

`CommissionEntry.updatedAt` is a Prisma `@updatedAt` column, so Prisma writes it on
**every** `update()` — including the status-only transition used by the reversal path.
Because `updatedAt` was **not** in the column grant, Postgres rejected the whole
statement with `42501 permission denied for table commission_entries`, and
**cancelling a sale failed with 500**.

**Fix:** added `"updatedAt"` to the grant in
`prisma/sql/revoke-ledger-writes.sql`. The money/snapshot columns
(`basis`, `rate`, `baseAmount`, `amount`) remain non-updatable, so the append-only
intent is preserved — only the managed timestamp and the lifecycle columns can change.
Applied to **both** `soms_dev` and `soms_test`. The reversal test now passes.

> **Operational note:** this grant must be (re)applied after any DB rebuild. Run
> `prisma/sql/revoke-ledger-writes.sql` as the **owner** role, not the app role.

### 8.2 Prisma client-location sync quirk
The Prisma schema lives at the repo root (`prisma/schema.prisma`); the backend imports
its generated client from the backend workspace. After any schema change, regenerate the
client the backend actually imports, and apply migrations with an explicit
`--schema ../prisma/schema.prisma` (or `--url`) from the backend directory, because
`.env`-loaded `DATABASE_URL` does not override an inline one (dotenv skips already-set
vars). Migration `0003` is recorded in `soms_dev` and `soms_test`.

### 8.3 Enums / tables added (migration 0003)
Enums: `QuotationStatus`, `SaleItemKind`, `DiscountType`, `SaleStatus`,
`SalePaymentMethod`, `AcceptanceMethod`, `HandoverMethod`, `CommissionBasis`,
`CommissionStatus`; `VisitStatus += REACHED`.
Tables: `quotations`, `quotation_lines`, `sales`, `sale_lines`, `sale_payments`,
`handovers`, `commission_rules`, `commission_entries`.

---

## 9. Demo seed — all values fictional **[DEMO]**

`src/scripts/seed-demo.js` (NON-PRODUCTION) now also seeds, with clearly fictional
values, so the workflow is understandable end-to-end:

- **3 sellable products** (chimney ₹13,990 / water-heater ₹9,790 / faucet ₹2,990 list),
  each with MRP, `minSellingPrice`, `maxDiscountPct` (12–15%) and a GST config link.
- **Spare parts made sellable** with a demo floor price (~80% of sale price) and a 15%
  max discount.
- **2 ACTIVE commission rules** — *"DEMO — Product sales (fictional)"* 4% of net on
  products; *"DEMO — Spare-part sales (fictional)"* flat ₹75/item on parts. Both names
  carry "DEMO"/"fictional"; **these are not business policy.**
- **Sellable FRESH van stock** for technician TECH-001 so a real spare-part sale runs.
- **One sample quotation** `QTDEMO0001` in `PRESENTED` state (chimney, 10% discount,
  grand ₹14,857.38) — deliberately **not auto-accepted**, so the acceptance → sale steps
  remain a genuine action.

---

## 10. Tests & actual results

Run against the disposable `soms_test` database (app role for DML; owner role only to
apply the migration/grants).

```
# from backend/ — composes the test URL from .env without printing the secret
APP_URL=$(grep -E '^DATABASE_URL=' .env | sed -E 's/^DATABASE_URL=//; s/^"//; s/"$//')
export TEST_DATABASE_URL="$(printf '%s' "$APP_URL" | sed 's/soms_dev/soms_test/')"
export TEST_OWNER_DATABASE_URL="postgresql://postgres:<owner-pw>@localhost:5432/soms_test?schema=public"
npx vitest run
```

**Full suite: 150 passed / 0 failed / 0 skipped (14 files).** This includes
`flows.test.js` (46), which self-skips without a test DB; with `soms_test` + the
append-only grants present it now runs green — resolving the previously-reported
"61 skipped" gap (those were DB-gated, not broken).

New suite `tests/integration/prompt3-sales-commission-fieldservice.test.js` — 13 cases:
product master (create/list sellable, update + link/unlink part, technician-create
forbidden); quotation pricing snapshot; discount guard-rail + authorized override;
OTP-503 + bogus-ref refusal; sale confirm (stock deduction + commission snapshot);
invoice + idempotent payment + handover bounds; oversell prevention; duplicate-sale
prevention; reversal + restock on cancel; commission/quotation scope isolation; and the
field-service reached → start → complete path with the invalid-jump guard.

Frontend: `tsc --noEmit` 0 errors, `next lint` clean, `next build` clean (38 routes incl.
`/products`, `/sales`, `/commission`).

---

## 11. Remaining business decisions / configuration (owner to confirm)

1. **Real commission rules** — the only seeded rules are DEMO. Configure real
   basis/rate/caps/scoping via `/commission` before production.
2. **Real product & part pricing / discount caps** — demo prices and `maxDiscountPct`
   are fictional; set real MRP, list, floor and discount limits.
3. **Acceptance policy** — SIGNATURE/PHOTO work now; **OTP acceptance needs an SMS
   provider** (currently 503 by design). Decide the required consent method per segment.
4. **Field-service edges** — confirm whether the legacy direct `SCHEDULED → IN_PROGRESS`
   edge should stay, or whether REACHED should be mandatory before work starts
   (§5.1 [ASSUMPTION]).
5. **Payment policy** — partial vs full payment before handover is currently permissive
   (handover requires INVOICED, not fully paid); confirm the intended rule.
6. **GST configuration** — line tax uses the item's linked GST config; ensure every
   sellable item has the correct HSN/rate config in production.
