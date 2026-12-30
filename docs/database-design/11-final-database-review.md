# 11 — Final Database Design Review (Prompt 3.2, read-only)

> Independent review of the **actual** `prisma/schema.prisma` (98 models) and `docs/database-design/` against the approved `reference-audit/`, `workflow-spec/`, and `architecture/` documents. Nothing was modified. Line numbers refer to `prisma/schema.prisma` as reviewed; doc section refs are given for documentation findings. No Prisma command was run and no database was touched.

## 1. Executive assessment
The Prompt 3.1 corrections are **genuinely present in the schema** — every one was verified against the actual model/field/constraint, not the completion report. The model is relationally consistent (programmatic audit: 98 models, 272 relation fields, **0 unpaired relations**, every named relation paired exactly twice, 0 duplicate field names). Snapshots, append-only history, ledger discipline, one-payout-per-complaint, and the single-source fixes for current-assignment and customer-merge all hold.

Two classes of issue remain, none of which require a redesign:
- **One HIGH item** — the hand-written PostgreSQL in [08 §8](08-indexes-constraints-and-integrity.md) uses **snake_case column names**, but the schema uses Prisma's **default camelCase column names** (no `@map` on columns). The SQL would fail or silently mis-target if applied verbatim in the first migration.
- **A cluster of MEDIUM items** — a few redundant/mis-guided raw indexes, a handful of missing FK indexes on scope- and roll-up-critical columns, one workflow status (`Handover`) not represented in the enum, and delete-behaviour left implicit on financial/historical relations.

**Verdict: READY WITH CONDITIONS** (conditions in §9). The schema is sound; the conditions are migration-SQL corrections and a short list of additive index/enum/`onDelete` decisions to settle at the top of Prompt 4.

## 2. Prompt 3.1 correction verification matrix
| # | Correction claimed | Verified in schema | Status |
|---|--------------------|--------------------|--------|
| 1 | Tax-invoice revision chain + one-active | `TaxInvoice.proformaInvoiceId` is **not** `@unique` (L1792); `ProformaInvoice.taxInvoices TaxInvoice[]` (L1778); `revisedFromId @unique` self-rel (L1806); `@@index([proformaInvoiceId])` (L1820); one-active via partial unique [08 §8b] | ✅ (see F-H1 on the SQL) |
| 2 | Claim history + one-payout protection | `ClaimLine.complaintId @unique` (L1708); `submittedAt` (L1719), `resubmitCount` (L1723); `ClaimStatusHistory` append-only (L1741) with amount+matrix snapshot; `ClaimStatus` has `SUBMITTED`/`RESUBMITTED` (L112) | ✅ |
| 3 | Stock-balance nullable-bin uniqueness + version | `StockBalance.version` (L1208); plain `@@unique(loc,bin,part,condition)` (L1220) + partial indexes [08 §8a] | ✅ (see F-M1) |
| 4 | Single current-assignment source | `assignments.isCurrent` **removed**; `Complaint.currentAssignmentId @unique` (L847) is sole authority; doc comment (L908–912) | ✅ |
| 5 | Customer merge single authority | `customers.mergedIntoCustomerId` **removed**; `CustomerMerge.mergedCustomerId @unique` (L811) is the only merge link | ✅ |
| 6 | Promoted core FKs | real relations present: `JobReport.technician`, `StockReconciliation.location`, `PurchaseOrder.branch`/`location`, `AmcStockBalance.branch`, `AmcStockMovement.branch`, `Employee.branch`, `PartRequest.alternateOfPart`, `Complaint.slaPolicy` | ✅ |
| 7 | OTP controls | `maxAttempts` (L1005), `resendCount` (L1006), `maxResends` (L1007), `lastSentAt` (L1008), `consumedAt` (L1011); one-PENDING partial unique [08 §8c]; `@@index([visitId,status])` (L1018) | ✅ (see F-H1) |
| 8 | Multi-role / multi-scope RBAC | documented: [03 §2](03-identity-rbac-schema.md) (permission union) + [03 §3](03-identity-rbac-schema.md) (scope-grant union) | ✅ (doc-level; app-enforced) |
| 9 | Inventory ledger immutability + concurrency | `StockMovement` append-only; `StockBalance.version`; REVOKE UPDATE/DELETE [08 §8f] | ✅ (DB immutability via REVOKE only) |
| 10 | Audit hash chain + protection | `AuditLog.rowHash`/`prevHash` (L2002–2003); REVOKE [08 §8f] | ✅ (optional/app-computed; see F-M5 note) |
| 11 | Outbox deduplication | `OutboxEvent.dedupeKey @unique` (L1953) + `maxAttempts`/`lastError` | ✅ |
| 12 | SSI rule overlap protection | `PayoutMatrixRule` dimension `@@unique` (L1700) + COALESCE expr index [08 §8d] | ✅ (see F-H1) |
| 13 | SLA policy snapshot | `Complaint.slaPolicyId` + `slaPolicy` relation (L848, L870); due-time snapshots already present | ✅ (see F-L1 — unindexed) |
| 14 | General employee attendance | `Attendance.employeeId` + `employee` relation (L2051, L2061); `@@unique([employeeId,date])` (L2064) | ✅ (see F-M2) |
| 15 | AMC order/payment separation | `AmcOrder.status AmcOrderStatus` (enum L136) + `paymentStatus PaymentStatus` (L1620) | ✅ |
| 16 | HR enums + technician skills | `LeaveStatus`/`PayrollStatus`/`PayslipStatus`/`IncentiveStatus` (L139–142); `Skill` (L2088) + `TechnicianSkill` (L2101, `SkillLevel`) | ✅ |

**All 16 claimed corrections are present and correctly implemented in the schema.** Residual issues are about the *migration SQL* and *tuning*, not the corrections themselves.

## 3. Cross-domain consistency findings
Checked the schema against `workflow-spec/` and `architecture/`.

- **Complaint lifecycle** — `ComplaintStatus` (L49–62) covers PENDING, VALIDATED, ASSIGNED, ACCEPTED, IN_PROGRESS, PARTS_PENDING, ON_HOLD_REPLACEMENT, COMPLETED, VERIFIED, CLOSED, CANCELLED, REOPENED. Matches [workflow-spec/04-status-transitions.md](../workflow-spec/04-status-transitions.md) **except `Handover`** (workflow-spec 04 L30/L53) — **see F-M3**.
- **Completed → Verified → Closed** closure model is faithfully represented (`COMPLETED`/`VERIFIED`/`CLOSED` + `JobReport.verifiedByUserId/verifiedAt`). Consistent with workflow-spec 02/04 and architecture.
- **Manager verification gates claim eligibility** — the gate (`JobReport` VERIFIED + complaint VERIFIED → `ClaimLine`) is **application-enforced, not DB-enforced**. This is the correct boundary (a CHECK across tables is impractical) and matches [workflow-spec/06](../workflow-spec/06-claims-financial-workflow.md). No contradiction; noted as an app responsibility.
- **Assignment / visit history** — `Assignment` chain (`supersededById`) + `Complaint.currentAssignmentId` + multiple `Visit` per complaint with `VisitProof`/`OtpVerification`. Consistent with workflow-spec 02 §B/04.
- **Dealer/branch access** — `scope_grants` + `dealerId`/`branchId` columns on `customers`/`complaints` match [03](03-identity-rbac-schema.md) and [architecture/03](../architecture/03-user-access-architecture.md). **But `complaints.dealerId` is unindexed** — see F-M4.
- **Customer merge & historical references** — references preserved (no repoint); survivor resolved via `customer_merges`. Consistent with workflow-spec Customer module and principle #1.
- **Inventory inward/outward + reconciliation** — single `StockMovement` ledger + `StockReconciliation`/`adjustmentMovementId`. Consistent with workflow-spec 05.
- **AMC order/stock/renewal** — `AmcOrder`/`AmcStockMovement`/`AmcStockBalance` + `AmcContract.renewedFromId`. Consistent.
- **Claims / payout / snapshot** — versioned `PayoutMatrix` + `ClaimLine.appliedPayoutAmount` snapshot + `ClaimStatusHistory`. Consistent with workflow-spec 06 and principle #9.
- **Tax-invoice revisions / financial history** — consistent (§2 #1).
- **Employee/technician/HR** — `technicians.employeeId` 1:1 nullable; HR models future-flagged. Consistent with architecture HR seam.
- **Role terminology (informational, F-L4):** `workflow-spec/` still says "**Supervisor/Manager**" (e.g. 02 L71/L93/L134, 03 L15, D-25 at 07 L52), whereas `architecture/` (ADR-11) and the schema use a **single configurable Manager role**. Because `roles` is data-driven (no hardcoded role), this is **not a schema contradiction** — the workflow-spec simply predates the consolidation. No edit made (approved document).

No schema-vs-approved-document contradiction was found other than the `Handover` enum gap (F-M3), which is itself tied to an unresolved decision (D-05).

## 4. Findings by severity
> None are CRITICAL (no data-loss/corruption defect in the schema itself).

### HIGH
- **F-H1 — §8 raw SQL uses snake_case column names; Prisma columns are camelCase.** [08 §8 (a)–(d)](08-indexes-constraints-and-integrity.md). The schema sets no `@map` on columns and no datasource naming convention, so Prisma creates **camelCase, quoted** columns (`"storageBinId"`, `"inventoryLocationId"`, `"sparePartId"`, `"proformaInvoiceId"`, `"visitId"`, `"purpose"`→lowercase ok, `"payoutMatrixId"`, `"complaintTypeId"`, `"warrantyStatus"`, `"productCategoryId"`, `"companyCodeId"`, `"locationId"`, `"technicianId"`, `"employeeId"`). The SQL references `storage_bin_id`, `inventory_location_id`, `proforma_invoice_id`, etc., which **do not exist**. **Table** names are correct (they come from `@@map`). *Effect:* every §8a–§8d statement would error at migration time. *Fix:* rewrite the SQL with double-quoted camelCase identifiers (e.g. `("inventoryLocationId","storageBinId","sparePartId","condition") WHERE "storageBinId" IS NOT NULL`), or add `@map("snake_case")` to the referenced columns so the SQL matches. The REVOKE in §8f is fine (table-level, names from `@@map`).

### MEDIUM
- **F-M1 — §8a over-specifies and the "drop the plain unique" note conflicts with Prisma.** [08 §8a, L55–61]. The Prisma-generated plain `@@unique(loc,bin,part,condition)` **already** enforces uniqueness for bin-present rows (PostgreSQL NULLs are distinct, so it only effectively constrains non-NULL bins). Therefore the **bin-present partial index is redundant**, and only the **bin-NULL** partial (`stock_balances_nobin_uq`) is actually needed. The comment "drop the Prisma-generated plain unique" is impractical because `prisma migrate` **regenerates** it each time. *Fix:* keep the Prisma `@@unique`, add **only** `stock_balances_nobin_uq`; delete the bin-present partial and the "drop" note.
- **F-M2 — §8e attendance partial indexes are redundant.** [08 §8e, L82–84]. The Prisma `@@unique([technicianId,date])` and `@@unique([employeeId,date])` (L2063–2064) already give exactly the intended behaviour (one row per non-NULL subject per day; NULL-subject rows unconstrained, which is correct since each row has exactly one subject). The two partial indexes duplicate them. *Fix:* drop §8e; rely on the Prisma uniques. (The exactly-one-of-two-subjects rule still belongs in app + optional CHECK, as already noted at [08 §8 end].)
- **F-M3 — `Handover` complaint state not represented.** `ComplaintStatus` (L49–62) has no `HANDOVER`, but [workflow-spec/04](../workflow-spec/04-status-transitions.md) L30/L53 shows `Verified → Handover` (transfer to another HSP/CPD). This is acceptable **today** because the meaning of Handover is unresolved (**D-05**), but it is a latent gap: once D-05 is decided, either add a `HANDOVER` enum value or model it as a transfer record. *Action:* resolve D-05, then extend (additive).
- **F-M4 — missing indexes on scope/roll-up-critical FKs.**
  - `Complaint.dealerId` (model `Complaint`) — used by **dealer record-scope** filtering; `complaints` indexes (L883–887) omit it (`customers.dealerId` **is** indexed at L739). Add `@@index([dealerId])`.
  - `ClaimLine.proformaInvoiceId` (model `ClaimLine`) — PI assembly queries claim lines by this FK; not indexed (ClaimLine indexes L1732–1733). Add `@@index([proformaInvoiceId])`.
  - `PartRequest.sparePartId` (model `PartRequest`) — parts-consumption reporting by part; not indexed (L1090–1091). Add `@@index([sparePartId])`.
- **F-M5 — delete behaviour left implicit on financial/historical relations.** Only auth/join rows and `TechnicianSkill` declare `onDelete: Cascade` (L293–346, L2107–2108). All domain/financial/historical relations rely on Prisma defaults (required → `Restrict`, optional → `SetNull`). This is mostly safe, but for append-only/financial parents it should be **explicit `Restrict`** to prevent accidental `SetNull`/orphaning — e.g. `ClaimStatusHistory.claimLine`, `TaxInvoice.proformaInvoice`, `TaxInvoiceLine.taxInvoice`, `Payment.taxInvoice`, `CreditNote.taxInvoice`, `ComplaintStatusHistory.complaint`, `StockMovement` parents. *Action:* add explicit `onDelete: Restrict` (schema edit, out of scope here).

### LOW
- **F-L1 — unindexed secondary FKs.** `Complaint.slaPolicyId` (L848) and `PurchaseOrder.locationId` (relation present, only `branchId`/`status` indexed at L1329–1330). Low selectivity / low query frequency; add indexes only if reports need them.
- **F-L2 — §8f REVOKE targets a placeholder role `app_role`.** [08 §8f, L87–89]. Fine, but the runtime DB role name is environment-specific; document that the grantee must match the app's connection role.
- **F-L3 (nit) — calendar-ish fields typed `Timestamptz` not `Date`.** `CustomerProduct.purchaseDate`/`warrantyStart`/`warrantyEnd`, `AmcContract.startDate`/`endDate`. Defensible (instant semantics), but if these are pure calendar dates, `@db.Date` would avoid timezone ambiguity. No correctness impact.

### INFORMATIONAL
- **F-L4 — workflow-spec role terminology** predates the single-Manager consolidation (see §3). No schema impact; left unedited per the read-only constraint.

## 5. PostgreSQL SQL review ([08 §8](08-indexes-constraints-and-integrity.md))
| Statement | Purpose documented? | Logic sound? | Names match schema? | Safe to apply as-is? |
|-----------|---------------------|--------------|---------------------|----------------------|
| §8a bin-present partial unique | yes | redundant with Prisma `@@unique` (F-M1) | table ✅ / **columns ✗ (snake_case)** | **No** — fix casing + drop as redundant |
| §8a bin-NULL partial unique | yes | **necessary & correct** | table ✅ / **columns ✗** | No — fix casing, then keep |
| §8b tax-invoice one-active | yes | correct (`WHERE "status"='ISSUED'`) | table ✅ / **columns ✗** | No — fix casing |
| §8c OTP one-PENDING | yes | correct | table ✅ / columns: `visit_id` ✗, `purpose` ok | No — fix `visit_id`→`"visitId"` |
| §8d payout overlap (COALESCE) | yes | correct; `warrantyStatus` non-null so COALESCE not needed on it | table ✅ / **columns ✗** | No — fix casing |
| §8e attendance partials | yes | **redundant** with Prisma uniques (F-M2) | table ✅ / columns ✗ | No — drop |
| §8f REVOKE UPDATE/DELETE | yes | correct & valuable | table names ✅; role `app_role` placeholder (F-L2) | **Yes** (adjust role name) |

Enum-literal comparisons (`'ISSUED'`, `'PENDING'`) are valid against Postgres enum columns. Overall the **intent and logic are sound**; the blocker is uniform column-name casing (F-H1) plus removing the two redundant index groups (F-M1/F-M2). After those edits the SQL is safe for the first migration.

## 6. Prisma validation limitations
- `prisma format` / `prisma validate` were **not run**: no Prisma CLI, no `node_modules`, no `package.json` locally, and this task forbids installing or running Prisma.
- **Substitute performed:** a programmatic parse of the live schema — 98 models, 272 relation fields, **0 unpaired relations**, all named relations paired exactly twice, 0 duplicate field names.
- **Not machine-verified (requires `prisma validate`):** correctness of every `@relation(fields/references)` target column, native-type attribute legality, enum-default legality, and that no two `@@unique`/`@@index` collide. These were authored carefully but should be confirmed by `prisma validate` as the first step of Prompt 4.

## 7. Remaining onboarding decisions (unchanged by this review; none block the schema)
D-02 (dealer scope detail) · D-05 (Handover meaning + closure — now also gates F-M3) · D-07 (verification authority) · D-11 (visit-proof combination) · D-13 (SLA defaults) · D-18 (payout dimensions/values/owner) · D-21 (role→permission catalogue) · D-22 (audit retention + whether hash-chaining is enabled) · D-26 (company codes) · D-30 (warranty source). All are value/policy inputs the schema already absorbs via its config registry.

## 8. Exact recommended next actions
Before the first migration in Prompt 4 (small, surgical — **not** this read-only step):
1. **Fix F-H1:** rewrite [08 §8a–§8d](08-indexes-constraints-and-integrity.md) with double-quoted camelCase column identifiers (or add `@map` to the referenced columns). This is mandatory for the migration to run.
2. **Fix F-M1/F-M2:** keep only `stock_balances_nobin_uq`; delete the redundant bin-present partial and the "drop the plain unique" note; delete the two §8e attendance partials.
3. **Fix F-M4:** add `@@index([dealerId])` to `Complaint`, `@@index([proformaInvoiceId])` to `ClaimLine`, `@@index([sparePartId])` to `PartRequest`.
4. **Fix F-M5:** add explicit `onDelete: Restrict` to the financial/historical relations listed.
5. **Decide D-05** then extend `ComplaintStatus` (or add a transfer record) for Handover (F-M3).
6. **Start of Prompt 4:** `npm install`, then `prisma format` + `prisma validate`; only then generate the first migration and append the corrected §8 raw SQL.

Items 1–5 are schema/doc edits and are **out of scope for this read-only review**; they are listed for approval as a short Prompt 3.3 (or the opening of Prompt 4).

## 9. Final readiness verdict
**READY WITH CONDITIONS.**

The schema correctly implements all Prompt 3.1 corrections, is relationally consistent, and is faithful to the approved workflow and architecture — fit to proceed to implementation review. The conditions are bounded and additive: (a) correct the §8 migration SQL (column casing — HIGH), (b) remove the two redundant index groups and add three FK indexes, (c) make `onDelete` explicit on financial/historical relations, (d) settle D-05 before relying on a Handover state, and (e) run `prisma validate` as the first action of Prompt 4. None imply a redesign.
