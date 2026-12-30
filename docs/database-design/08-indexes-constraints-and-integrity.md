# 08 — Indexes, Constraints & Integrity

> Index strategy, unique constraints, FK strategy, transaction boundaries, soft vs hard delete, concurrency, and retention.

## 1. Index strategy
- **Every FK that is queried** is indexed (Prisma `@@index`). Examples: `complaints(customerId, branchId, status, complaintTypeId, createdAt)`, `stock_movements(sparePartId, type, (referenceType,referenceId), complaintId, occurredAt)`, `claim_lines(status, (claimPeriodYear,claimPeriodMonth))`, `audit_logs((entityType,entityId), actorUserId, module, createdAt)`.
- **Status columns** are indexed where list screens filter by them (complaints, assignments, visits, challans, PIs, invoices, AMC).
- **Lookup columns** for search: `customers(normalizedPhone)`, `customer_products(serialNumber)`, `spare_parts(sapCode, isDiscontinued)`, `amc_contracts(endDate)` (expiry scans).
- **Composite indexes** match real query shapes (period roll-ups, per-user notifications `(userId,status)`), avoiding redundant single-column duplicates.
- Add more only from real query plans later — avoid speculative indexing (write cost).

## 2. Unique constraints (business integrity)
- **Business identifiers:** `customerCode`, `complaintNo`, `escalationNo`, `inquiryNo`, `challanNo`, `poNo`, `saleNo`, `reconNo`, `piNo`, `invoiceNo`, `creditNoteNo`, `contractNo`, `leadNo`, `orderNo`, part/model/brand codes, role/permission keys, user email.
- **Relationship uniqueness:** `boms(modelId,partId)`, `alternate_parts(mainPartId,alternatePartId)`, `role_permissions`, `user_roles`, `scope_grants(...)`, `stock_balances(location,bin,part,condition)`, `attendances(technicianId,date)`, `amc_stock_balances(branchId,amcPlanId)`, `proforma_invoices(branchId,year,month)`, `payslips(period,employee)`.
- **One-to-one guards:** `complaints.currentAssignmentId`, `assignments.supersededById`, `claim_lines.complaintId`, `tax_invoices.proformaInvoiceId`, `tax_invoices.revisedFromId`, `amc_contracts.renewedFromId`, `technicians.userId/employeeId`, `customer_merges.mergedCustomerId`.

## 3. Foreign-key strategy
- **Hard relations (Prisma):** the domain spine — ownership, parent/child, line-items, history-to-parent, assignment/visit/claim links. Default referential action is restrict/`NoAction`; explicit `onDelete: Cascade` only on dependent join/auth rows (`role_permissions`, `user_roles`, `scope_grants`, `refresh_tokens`, `technician_skills`).
- **Promoted to real relations in Prompt 3.1** (were soft FKs, are genuine domain relationships): `job_reports.technicianId`, `stock_reconciliations.locationId`, `purchase_orders.branchId`/`locationId`, `amc_stock_balances.branchId`, `amc_stock_movements.branchId`, `employees.branchId`, `part_requests.alternateOfPartId`, `complaints.slaPolicyId`.
- **Soft FKs kept (scalar `*Id`, no relation):** actor/audit fields (`...ByUserId`, `performedByUserId`, `changedByUserId`) and high-fan-in config refs (`companyCodeId`, `reasonCodeId`, `divisionId`, `payoutMatrixId` on history, `adjustmentMovementId`). Rationale in [00 §6](00-database-overview.md) — they were **not** promoted on purpose: promoting them would hang dozens of back-relations off `User`/`ReasonCode`/`CompanyCode` with no query value. **Integrity at migration time:** add DB-level FK constraints for the important soft FKs (e.g., `*ByUserId → users.id ON DELETE SET NULL`) even though Prisma doesn't model the relation — Prisma tolerates extra DB constraints. This keeps the model lean *and* the data safe.
- **Polymorphic references retained deliberately:** `audit_logs`, `attachments`, `external_references`, `integration_logs`, `outbox_events`, `notifications` keep `entityType`+`entityId` (no FK) — they genuinely span many entity types.
- **No orphan stock/financial rows:** movements/lines always reference their parent via hard relations.

## 4. Transaction boundaries (service-layer rules; documented for implementation)
- **Stock:** a `stock_movements` insert + the matching `stock_balances` upsert happen in **one transaction**; transfers write two movements (OUT+IN) atomically. Never one without the other (principle #6).
- **Complaint transitions:** status change + `complaint_status_history` + any side effect (assignment row, claim eligibility) in one transaction, with an `audit_logs` write.
- **Claims:** PI generation links claim lines + totals atomically; invoice issue reads the PI snapshot; payout snapshot is written when the line is priced.
- **Customer merge:** set merged row `status=MERGED`, write the `customer_merges` snapshot (the **sole** merge link: survivor ← merged, `mergedCustomerId @unique`), write audit — one transaction; **references are preserved** (no FK repoint), app resolves to survivor via `customer_merges`.
- **Business-code generation:** `number_sequences` increment inside the creating transaction (row-level lock) for gap-tolerant uniqueness.

## 5. Soft-delete vs hard-delete
- **Soft delete (`deletedAt`)** on master/identity entities that may be referenced historically: `users`, `customers`, (and conceptually masters — add `deletedAt` where needed). Queries filter `deletedAt IS NULL`.
- **No delete (immutable)** on ledger/history/financial: `stock_movements`, `*_status_history`, `audit_logs`, `claim_lines`, `proforma_invoices`, `tax_invoices`, `payments`, `credit_notes`. Corrections are new rows (credit note, adjustment movement, reopen) — principle #1.
- **Hard delete** only for transient/auth rows (`refresh_tokens`, expired `password_reset_tokens`, dispatched `outbox_events` after retention).
- **Config** entities use `isActive` to retire without deleting (preserves references).

## 6. Concurrency
- **Derived balances:** `stock_balances` now carries a `version Int` column. Updates use either `SELECT … FOR UPDATE` on the balance row inside the movement transaction, or an optimistic `UPDATE … SET quantity=?, version=version+1 WHERE id=? AND version=?` (retry on 0 rows). Combined with the unique key this prevents lost updates and duplicate balance rows under concurrent movements.
- **State machines:** guard status transitions with a conditional update (`WHERE status = expectedFrom`) so two actors can't double-transition; `updatedAt` enables optimistic concurrency.
- **Sequences:** row lock on `number_sequences`.
- **One current assignment (single source):** `complaints.currentAssignmentId @unique` is the **only** authority (the former `assignments.isCurrent` flag was removed in Prompt 3.1). The reassignment transaction: mark old `REASSIGNED` → set `supersededById` → insert new → repoint `currentAssignmentId`.
- **OTP:** at most one `PENDING` OTP per (visit, purpose) — partial unique index (§8); verification is one-time (`consumedAt`), attempt- and resend-limited (`maxAttempts`/`maxResends`).

## 7. Data retention
- **Financial/audit:** retain long (≥7 years) — `audit_logs`, invoices, payments, claims (❓D-22).
- **Operational:** complaints/visits/stock history retained per policy; archival strategy (partition/cold storage) is a later concern, not a schema change.
- **Transient:** prune expired tokens and dispatched outbox events on a schedule.
- **GPS/evidence:** retained with the visit per privacy policy ([06-security](../architecture/06-security-and-audit-architecture.md)); purge rules configurable.

## 8. PostgreSQL constraints Prisma cannot express (apply in migration)
Prisma's `@@unique` cannot carry a `WHERE` clause or a function, and treats `NULL`s as distinct. The following are added as **raw SQL** appended to the first migration (`prisma/migrations/0001_init/migration.sql`), and are the authoritative integrity guarantees for the cases noted.

> **Column casing (F-H1):** the schema maps models to snake_case tables (`@@map`) but leaves **columns in camelCase** (no `@map`), so PostgreSQL stores them as mixed-case identifiers that must be **double-quoted** in raw SQL. All identifiers below are quoted to match the generated DDL exactly.

```sql
-- (a) Stock balances: the one partial unique the plain @@unique cannot express
--     (PostgreSQL treats NULL bins as distinct, so rows with NULL "storageBinId"
--     would otherwise duplicate). The bin-present case is already covered by the
--     Prisma @@unique on (inventoryLocationId, storageBinId, sparePartId, condition);
--     no second partial index is added for it (F-M1/F-M2: avoid redundant indexes).
CREATE UNIQUE INDEX stock_balances_nobin_uq
  ON stock_balances ("inventoryLocationId", "sparePartId", "condition")
  WHERE "storageBinId" IS NULL;

-- (b) Tax invoices: many revisions per proforma, but only ONE active (ISSUED).
CREATE UNIQUE INDEX tax_invoices_active_pi_uq
  ON tax_invoices ("proformaInvoiceId")
  WHERE "status" = 'ISSUED';

-- (c) OTP: at most one PENDING code per visit+purpose.
CREATE UNIQUE INDEX otp_pending_uq
  ON otp_verifications ("visitId", "purpose")
  WHERE "status" = 'PENDING';

-- (d) Payout rules: full overlap/duplicate guard across nullable dimensions
--     (COALESCE sentinels make NULLs comparable). Complements the Prisma @@unique.
CREATE UNIQUE INDEX payout_rule_dims_uq ON payout_matrix_rules (
  "payoutMatrixId",
  COALESCE("complaintTypeId",''), "warrantyStatus",
  COALESCE("productCategoryId",''), COALESCE("companyCodeId",''),
  COALESCE("locationId",'')
);

-- (d2) Scope grants: one grant per (user, scopeType, dimension tuple) with NULLs
--      treated as equal. scopeType is NOT NULL; branchId/dealerId/refId are the
--      nullable dimensions. The plain Prisma @@unique cannot enforce this (NULLs
--      are distinct in a btree unique), so a duplicate GLOBAL grant would slip
--      through. Shipped as its own migration (0002_scope_grant_dims_uq).
CREATE UNIQUE INDEX scope_grants_dims_uq ON scope_grants (
  "userId", "scopeType",
  COALESCE("branchId",''), COALESCE("dealerId",''), COALESCE("refId",'')
);

-- (e) Append-only ledgers/audit: block UPDATE/DELETE at the DB for the application
--     role. Sequenced to a SEPARATE post-migration script because it fails if the
--     role does not yet exist; see prisma/sql/revoke-ledger-writes.sql. Left
--     COMMENTED in migration.sql so `prisma migrate` never aborts on a missing role.
-- REVOKE UPDATE, DELETE ON stock_movements, audit_logs, complaint_status_history,
--   escalation_history, amc_status_history, claim_status_history,
--   tax_invoices, tax_invoice_lines, payments, credit_notes FROM soms_app;
-- (financial rows are corrected forward via credit_note / new revision, never edited.)
```

**Attendance uniqueness** is expressed in the Prisma schema itself via two `@@unique` constraints on `attendances` — `(technicianId, date)` and `(employeeId, date)` — so no raw partial index is needed here; the "exactly one of technician/employee" rule is enforced in the application layer and may optionally be backed by a DB `CHECK`. An active (non-cancelled) payout matrix is unique per effective window (app-enforced).

## 9. Prompt 3.1 correction log (what changed and why)
| # | Change | Reason |
|---|--------|--------|
| 1 | `tax_invoices.proformaInvoiceId` no longer `@unique`; `ProformaInvoice.taxInvoices[]`; partial unique on active invoice (§8b) | allow invoice history / multiple revisions per PI while keeping one active |
| 2 | New `claim_status_history`; `ClaimLine.resubmitCount`/`submittedAt`; `ClaimStatus` adds `SUBMITTED`/`RESUBMITTED` | preserve every claim decision + amount; still one payout per complaint (`complaintId @unique`) → no duplicate payouts |
| 3 | `stock_balances.version` + partial unique indexes (§8a) | fix nullable-bin uniqueness + concurrent-update safety |
| 4 | Removed `assignments.isCurrent`; `complaints.currentAssignmentId` is sole authority | one current-assignment source |
| 5 | Removed `customers.mergedIntoCustomerId` self-link; `customer_merges` is sole authority | one merge relationship; references preserved |
| 6 | 8 soft FKs promoted to real relations (§3) | genuine domain relationships |
| 7 | OTP `maxAttempts`/`resendCount`/`maxResends`/`lastSentAt`/`consumedAt` + partial unique (§8c) | expiry, attempt/resend limits, one-time verification |
| 8 | `outbox_events.dedupeKey @unique` + `maxAttempts`/`lastError` | producer idempotency; consumers idempotent downstream |
| 9 | `audit_logs.rowHash`/`prevHash` + REVOKE (§8f) | tamper-evidence/retention (level per D-22) |
| 10 | `payout_matrix_rules` dimension `@@unique` + expression index (§8d) | SSI rule overlap/duplicate prevention |
| 11 | `complaints.slaPolicyId` relation (+ due-time snapshots already present) | SLA policy reference/snapshot on complaint |
| 12 | `amc_orders.status`→`AmcOrderStatus`, added `paymentStatus` | separate fulfilment from payment |
| 13 | HR statuses → enums (`LeaveStatus`/`PayrollStatus`/`PayslipStatus`/`IncentiveStatus`); `attendances` generalised to employee | remove free-form strings; general attendance |
| 14 | `skills` + `technician_skills` replace `technician.skills` text; `SkillLevel` enum | queryable/assignable skills |

## Open items
D-22 (retention + tamper-evidence enforcement level — whether hash-chaining is turned on at go-live), DB-D1 (status enum vs lookup if customer-defined statuses are needed), which soft FKs get DB-level constraints (recommend: all `*ByUserId`, `companyCodeId`, `reasonCodeId`, `payoutMatrixId`).
