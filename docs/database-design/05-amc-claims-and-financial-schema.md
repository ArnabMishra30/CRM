# 05 — AMC, Claims & Financial Schema

> AMC entities, SSI payout configuration, the claim→PI→invoice→payment chain, versioning, and financial-audit considerations. Implements [../workflow-spec/06-claims-financial-workflow.md](../workflow-spec/06-claims-financial-workflow.md).

## 1. AMC
- **`amc_plans`** — configurable pack/slab catalogue (duration, price placeholder, division/company). No real Hindware prices seeded.
- **`amc_leads`** — pipeline (`AmcLeadStatus`), optional `customerId`.
- **`amc_contracts`** — the contract: `startDate/endDate`, `price` (Decimal 14,2), `paymentStatus`, `renewedFromId` (self-relation for renewal chains), `certificateAttId` (soft link to `attachments`). Status `ACTIVE→EXPIRING→EXPIRED→RENEWED/LAPSED/CANCELLED` with **`amc_status_history`**.
- **`amc_contract_products`** — covered products (model/serial).
- **Slab stock:** **`amc_stock_balances`** (per branch/plan) kept from **`amc_stock_movements`** (IN on purchase, OUT on sale) — same ledger discipline as spares; both now carry a **real `branch` relation** (Prompt 3.1). **`amc_orders`/`_lines`** record purchases (SAP doc/invoice fields modelled); the order's **fulfilment `status` (`AmcOrderStatus`) is now separate from its `paymentStatus` (`PaymentStatus`)** (Prompt 3.1) — an order can be CONFIRMED yet unpaid, or paid before fulfilment.
- **Expiry/renewal** (❓D-16): `endDate` is indexed so a scheduled job can flag EXPIRING/EXPIRED and spawn renewal leads; a complaint under an expired AMC resolves to chargeable per policy.

## 2. SSI payout configuration — configurable & versioned (principle #9)
- **`payout_matrices`** = a **version** (status DRAFT/ACTIVE/ARCHIVED, effective dates, approver). Only one effective ACTIVE version per period (enforced in service).
- **`payout_matrix_rules`** = rules across the required dimensions: **complaintType (service-call type) × warrantyStatus × productCategory × companyCode × (optional) location** → `payoutAmount` (Decimal 14,2). No observed rate is seeded as real (❓D-18). **Overlap/duplicate prevention (Prompt 3.1):** a composite `@@unique` on all dimensions within a matrix version, plus a COALESCE-based expression unique index for the nullable-dimension case + app-side overlap validation ([08 §8d](08-indexes-constraints-and-integrity.md)).
- **Why versioned:** a claim records `payoutMatrixId` + `payoutMatrixRuleId` **and** snapshots `appliedPayoutAmount` — so **changing rates later never alters previously calculated claims**.

## 3. Claim → PI → Tax invoice → Payment
```mermaid
flowchart LR
  C["complaints (VERIFIED+CLOSED)"] --> CL["claim_lines (ELIGIBLE)"]
  CL -->|SSI review| CL2["SSI_APPROVED (snapshot amount)"]
  CL2 --> PI["proforma_invoices (monthly)"]
  PI -->|approve| TI["tax_invoices (GST)"]
  TI --> P["payments (partial/TDS)"]
  TI --> CN["credit_notes (cancel/revise)"]
```
- **`claim_lines`** — exactly **one per verified complaint** (`complaintId @unique` → **no duplicate payouts, ever**), linked to the eligible service (principle #8). Carries `status` (ELIGIBLE/**SUBMITTED**/**RESUBMITTED**/SSI_APPROVED/SSI_REJECTED/CLAIMED/UNDER_REVIEW/EXCLUDED), `claimPeriodYear/Month`, the **snapshot** `appliedPayoutAmount`, `submittedAt`, `resubmitCount`, and the matrix/rule used. `UNDER_REVIEW` supports the reopen-after-claim financial-review path.
- **`claim_status_history`** (new, Prompt 3.1) — **append-only** record of every claim decision (submit → approve/reject → resubmit…), snapshotting the `appliedPayoutAmount` and matrix version **in force at each step** plus actor and reason. The live `claim_lines` row stays single (one payout); this table is the audit trail of how it got there, so **original decisions and amounts are never lost** on resubmission.
- **`proforma_invoices`** — monthly roll-up per branch (`@@unique(branchId, year, month)`): `totalAmount`, `callCount`, `status` (GENERATED→SUBMITTED→APPROVED/REJECTED→INVOICED→CANCELLED), `accepted` flag.
- **`tax_invoices`** — **many per PI over time (revisions), with exactly one ACTIVE** (Prompt 3.1 fix: `proformaInvoiceId` is no longer `@unique`; `ProformaInvoice.taxInvoices[]`; a **partial unique index** `WHERE status='ISSUED'` enforces the single active invoice — [08 §8b](08-indexes-constraints-and-integrity.md)). `revisedFromId` chains each revision to the invoice it supersedes, so **invoice history is preserved**. Carries `billingEntityId` (Principal), GST breakup (CGST/SGST/IGST amounts), `signedBy/signedAt/docUid` (e-sign modelled). **`tax_invoice_lines`** hold HSN + rates + taxable + line total — rate values come from `gst_tax_configs`, not hardcoded.
- **`credit_notes`** — for cancellation/revision (GST-correct), reason-coded.
- **`payments`** — **many per invoice** (partial payments), with `tdsAmount` + `adjustmentAmount` → principle #7; invoice "paid" status derived from payments.

## 4. Precision & currency
- All money = `Decimal(14,2)`; tax rates = `Decimal(6,3)`; currency column on payout rules (default INR). No floats for money (principle #7).

## 5. Financial audit considerations
- Immutable snapshots (`appliedPayoutAmount`, `tax_invoice_lines`) + append-only `credit_notes`/`payments` + `audit_logs` for every claim/PI/invoice/payment action = a defensible financial trail.
- Reopen-after-claim: `complaints.requiresFinancialReview` + `claim_lines.status=UNDER_REVIEW` flag the case; resolution is audited. (Rule 🧩; exact handling ❓D-06/D-20.)
- `gst_tax_configs` and `company_codes` are effective-dated/configurable so tax changes are forward-only and historical invoices keep their original lines.

## Open items
D-18 (payout dimensions/owner/versioning specifics), D-17 (payment granularity: partial/TDS confirm), D-19 (SSI/PI rejection reasons+window), D-20 (invoice cancel/revise + credit-note policy), D-16 (AMC expiry/renewal rules), D-26 (company codes), D-30 (warranty source).
