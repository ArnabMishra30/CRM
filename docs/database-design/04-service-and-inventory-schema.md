# 04 — Service & Inventory Schema

> Complaint/assignment/visit/evidence model + the inventory ledger + parts/BOM, with lifecycle & history design. Implements [../workflow-spec/02-module-workflows.md](../workflow-spec/02-module-workflows.md) §B/§C and [05](../workflow-spec/05-inventory-amc-workflows.md).

## 1. Complaint lifecycle & history
- **`complaints`** holds the current state (`status` enum) plus snapshots taken at creation: `warrantyStatus`, `isChargeable`, and the computed SLA due times. Snapshots matter because masters/warranty change over time.
- **`complaint_status_history`** records **every** transition (from/to, reason, actor, time) → principle #3. The complaint row shows "now"; history shows "how it got here".
- **Closure flow `Completed → Verified → Closed`** is expressed by the `ComplaintStatus` enum; `job_reports.verifiedByUserId/verifiedAt` is the manager-verification gate ([05-claims](05-amc-claims-and-financial-schema.md) requires VERIFIED before a claim line).
- **Cancellation/reopening:** handled on the **same complaint** (no duplication) — `status` → CANCELLED/REOPENED, `reopenCount` increments, history captures reason+actor. If a claim already exists, `requiresFinancialReview=true` is set (links reopening → financial review, 🧩).
- **AMC coverage:** `amcContractId?` links a complaint to an active contract, informing warranty/charge logic.

## 2. Assignment & reassignment (history preserved)
- **`assignments`** has **one row per assignment attempt**; reassignment creates a new row, old row keeps its outcome (`REJECTED`/`REASSIGNED`), `supersededById` chains them. **The single authority for the active assignment is `complaints.currentAssignmentId` (unique)** — the earlier `isCurrent` flag was removed in Prompt 3.1 so there is no second, divergeable source. The reassignment transaction marks old `REASSIGNED` → sets `supersededById` → inserts new → repoints `currentAssignmentId`. → principle #4.
- Technician accept/reject with reason: `status`, `acceptedAt`, `rejectReasonId`, `rejectNote`, `respondedAt`, `slaDueAt`.

## 3. Visits (multiple per complaint) & evidence
- **`visits`** — a complaint can have many (`@@unique([complaintId, visitNo])`); each carries **GPS check-in/out** (lat/lng/accuracy/time), delay/abort reasons, work notes, status.
- **`visit_proofs`** — multi-signal proof; `proofType` ∈ {OTP, PHOTO, SIGNATURE, GPS}, `isPrimary` flags the conclusive one. **Application rule:** a verified visit needs GPS **plus ≥1 primary** (OTP/photo/signature) — GPS alone is never conclusive (🧩 D-11). Timestamps/evidence preserved → principle #12.
- **`otp_verifications`** — hashed code, linked to a visit; proof references it via `visit_proofs.otpVerificationId`. **Hardened (Prompt 3.1):** `attempts`/`maxAttempts` (lock on too many wrong tries), `resendCount`/`maxResends`/`lastSentAt` (resend throttle), `expiresAt`, and one-time verification via `consumedAt`. At most one `PENDING` OTP per (visit, purpose) — partial unique index ([08 §8c](08-indexes-constraints-and-integrity.md)).
- **`job_reports`** — technician findings/solution + `status` (DRAFT→SUBMITTED→VERIFIED/REJECTED) + manager verification fields. `technicianId` is now a **real relation** to `technicians` (Prompt 3.1). Photos/attachments via polymorphic `attachments` (`entityType='JOB_REPORT'`).
- **`attachments`** — one polymorphic table for all files (job photos, product images, invoices, certificates, e-catalogue), carrying optional geo + `category`. Chosen over per-entity tables to avoid sprawl; integrity by app (soft link).

## 4. Parts on a job
- **`part_requests`** — the request→approval→issue→consume/return lifecycle (`PartRequestStatus`), with chargeability and `alternateOfPartId` (now a **real relation** to `spare_parts`, named `PartRequestAlternate`, Prompt 3.1) for substitutions. Actual stock effects are **always** `stock_movements` (below), keeping the ledger authoritative.

## 5. Escalation & replacement
- **`escalations`** (+ `escalation_history` timeline) — TAT tickets with reason/pending-reason/expected-closure.
- **`replacement_inquiries`** — replacement workflow with decision fields; evidence via `attachments`.

## 6. Inventory — a true ledger (not a quantity field)
Design rule: **no stock changes without a `stock_movements` row** → principle #6.
- **`stock_movements`** (append-only) is the single source of truth: `type` (INWARD/ISSUE_TO_TECH/RETURN_FROM_TECH/DEFECTIVE_RECEIVE/CHALLAN_OUT/TRANSFER_IN/OUT/RETAIL_SALE/ADJUSTMENT/RESERVE/UNRESERVE/CONSUME), `sparePartId`, `quantity`, `condition` (FRESH/FAULTY), `mode` (RGP/NRGP), `fromLocation/toLocation(+bin)`, and reference links (`complaintId`, `visitId`, `challanId`, `referenceType/Id`).
- **`stock_balances`** is a **derived cache** with `quantity` + `reservedQuantity`, maintained transactionally from movements — never edited directly. Rebuildable by replaying the ledger (integrity safety net). **Uniqueness fix (Prompt 3.1):** the plain `@@unique(location,bin,part,condition)` does not catch duplicate NULL-bin rows (PostgreSQL NULLs are distinct), so two **partial unique indexes** (bin-present / bin-null) enforce it fully, and a `version` column guards concurrent updates — see [08 §6/§8a](08-indexes-constraints-and-integrity.md).
- **`inventory_locations`** generalises branch store / **engineer stock** (1:1 with a technician) / warehouse / distributor / transit; **`storage_bins`** sit within a location.

## 7. Inventory operations → which movements
| Operation | Table(s) | Movement(s) |
|-----------|----------|-------------|
| SAP inward receive | `sap_inward_documents/_lines` | INWARD (+ bin) |
| Issue to technician (RGP/NRGP) | `part_requests` | ISSUE_TO_TECH (mode) |
| Consume on job | — | CONSUME (complaintId/visitId) |
| Return defective from tech | — | RETURN_FROM_TECH / DEFECTIVE_RECEIVE (FAULTY) |
| Challan out to CPD/WH | `challans/_lines` | CHALLAN_OUT |
| Transfer between locations | — | TRANSFER_OUT + TRANSFER_IN |
| Retail sale | `retail_sales/_lines` | RETAIL_SALE |
| Reorder/MSL | `purchase_orders/_lines` | (INWARD on receipt) |
| Reconciliation adjustment | `stock_reconciliations/_lines` | ADJUSTMENT (approved) |
| Reserve for a job | — | RESERVE / UNRESERVE (reservedQuantity) |

## 8. Parts & BOM relationships
- `spare_parts` (master) ↔ `product_models` via **`boms`**; **`alternate_parts`** (main↔alternate, self-relation); discontinued = `spare_parts.isDiscontinued` (+reason/date) — no separate table; **`warranty_policies`** give part/model warranty **history** (validity windows); **`ecatalogue_documents`** link exploded-parts PDFs.

## 9. Lifecycle & history summary (what is never overwritten)
`complaint_status_history`, `assignments` (chain), `visits` (per visit), `escalation_history`, `amc_status_history`, `stock_movements` (ledger), `audit_logs`. Current-state columns are convenience; history is the record.

## Open items
D-11 (proof combination), D-13 (SLA defaults), D-15 (parts-approval authority), D-10 (abort/reschedule limits), D-14 (reconciliation cadence/authority).
