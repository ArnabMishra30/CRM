# 10 — Database Review Checklist

> Self-review of the Prompt-3 database design against the workflow spec, the architecture, and the critical modelling principles. Use this to approve or request changes before Prompt 4.

## 1. Workflow coverage ([../workflow-spec/](../workflow-spec/))
| Workflow area | Covered by | ✓ |
|---------------|-----------|---|
| Customer identity, dedup, **merge preserving history** | `customers`, `customer_merges` (sole merge link, `mergedCustomerId @unique`), no FK repoint | ✅ |
| Complaint lifecycle **Completed→Verified→Closed** | `ComplaintStatus` enum, `complaint_status_history`, `job_reports.verified*` | ✅ |
| Assignment / reassignment history | `assignments` chain + `supersededById` + `currentAssignmentId` | ✅ |
| Multiple visits + **GPS-not-sole-proof** | `visits`, `visit_proofs(isPrimary)`, `otp_verifications` | ✅ |
| Parts request→approve→issue→consume/return | `part_requests` + `stock_movements` | ✅ |
| Inventory as a ledger | `stock_movements` (append-only) → `stock_balances` (derived) | ✅ |
| AMC sale→contract→expiry→renewal | `amc_*` + `amc_status_history` + `renewedFromId` | ✅ |
| **Claim→PI→tax invoice→payment**, reopen-after-claim | `claim_lines(@unique complaintId)`, `proforma_invoices`, `tax_invoices`, `payments`, `requiresFinancialReview` | ✅ |
| SSI payout **configurable + versioned + snapshot** | `payout_matrices`/`_rules`, `appliedPayoutAmount` | ✅ |
| Escalation / replacement | `escalations`+`escalation_history`, `replacement_inquiries` | ✅ |
| Reports | derived from above + indexes; no fabricated aggregates | ✅ |
| Access control (one Manager role), audit | `roles`/`permissions`/`scope_grants`, `audit_logs` | ✅ |
| HR/payroll (future) | `employees`…`incentive_records`, marked FUTURE | ✅ (design-only) |

## 2. Architecture coverage ([../architecture/](../architecture/))
- **Configurable RBAC** (module/action/record scope) → `permissions` + `role_permissions` + `scope_grants`. ✅
- **Audit logging** everywhere → polymorphic `audit_logs`, append-only. ✅
- **Integration via adapters, SAP modelled-only, no broker/Redis** → `integration_configs`, `integration_logs`, `outbox_events`, `external_references`, `sap_inward_*`. ✅
- **Technician PWA** needs → offline-friendly ids (cuid), visit/proof/stock on-hand (`inventory_locations` as engineer stock), attendance. ✅
- **Policy registry keeps unknowns out of code** → `business_policies`, `sla_policies`, `gst_tax_configs`, `company_codes`, `reason_codes`, `number_sequences`. ✅

## 3. Critical modelling principles (Prompt-3 brief) — compliance
1. Append-only ledgers/history, no destructive edits — ✅ (`stock_movements`, `*_status_history`, `audit_logs`, financial rows immutable).
2. Snapshots so past records don't change — ✅ (`appliedPayoutAmount`, `tax_invoice_lines`, complaint warranty/SLA snapshots).
3. Full status history — ✅ (dedicated history tables).
4. Reassignment preserves prior assignments — ✅.
5. Money as `Decimal`, never float — ✅ (`Decimal(14,2)`/`(6,3)`).
6. No stock change without a movement — ✅.
7. Partial payments / TDS / adjustments — ✅ (`payments` many-per-invoice).
8. One claim per verified complaint — ✅ (`@unique`).
9. Payout matrix versioned/configurable — ✅.
10. Timestamps in UTC `Timestamptz`, calendar-only `Date` — ✅.
11. Everything important audited — ✅.
12. Evidence/timestamps preserved — ✅.
13. HR accommodated without reshaping identity — ✅ (`technicians.employeeId` nullable 1:1).
14. Customer-specific values configurable, nothing real hardcoded — ✅ (registry + seed plan ships no real rates/codes/prices).

## 4. Data-integrity risks & how they're handled
| Risk | Mitigation |
|------|-----------|
| Soft FKs could orphan actor/config refs | optional DB-level FK constraints at migration ([08 §3](08-indexes-constraints-and-integrity.md)); app-layer validation |
| Derived `stock_balances` drift | transactional upsert + rebuildable from ledger |
| Double status transition / double assignment | conditional updates + `@unique` current-assignment |
| Code collisions under concurrency | `number_sequences` row lock in-txn |
| Tax/rate changes altering history | effective-dated configs + line snapshots |
| PII exposure | no PII in repo; sensitive HR tables gated by explicit permissions; audit on access |

## 5. Known gaps / things that need owner input before implementation
These are **design-complete but value-/policy-pending** (schema absorbs any answer): D-06/D-20 (reopen-after-claim + invoice revise policy), D-11 (proof combination rule), D-13 (SLA defaults), D-16 (AMC expiry/renewal rules), D-17/D-19 (payment + PI-rejection specifics), D-18 (payout dimensions/values/owner), D-22 (retention + audit tamper-evidence level), D-26 (company codes), D-28/D-29 (integration enablement), D-30 (warranty source). None **block** the schema; all are captured in the registers and routed to configuration.

## 6. Prompt 3.1 review corrections (applied)
All findings from the schema review were addressed without redesigning the system. Full change log + SQL in [08 §8/§9](08-indexes-constraints-and-integrity.md).
| Area | Resolution | ✓ |
|------|-----------|---|
| Tax-invoice revisions | many revisions per PI, one ACTIVE via partial unique; `revisedFromId` chain preserves history | ✅ |
| Claims | `claim_status_history` (append-only) + `submittedAt`/`resubmitCount` + SUBMITTED/RESUBMITTED; **one payout per complaint kept** → no duplicates | ✅ |
| Stock balances | `version` + two partial unique indexes (bin-present / bin-null) documented | ✅ |
| Assignments | single source = `complaints.currentAssignmentId`; `isCurrent` removed | ✅ |
| Customer merge | single authority = `customer_merges`; self-link removed; refs preserved | ✅ |
| Soft FKs | 8 promoted to real relations; actor/high-fan-in refs + polymorphic kept intentionally | ✅ |
| OTP | expiry, `maxAttempts`, resend throttle, one-time `consumedAt`, one-PENDING partial unique | ✅ |
| RBAC | multi-role permission union + scope-grant union semantics documented ([03](03-identity-rbac-schema.md)) | ✅ |
| Inventory integrity/concurrency | `version` + FOR UPDATE/optimistic update; immutable ledger via REVOKE | ✅ |
| Audit protection | REVOKE UPDATE/DELETE + optional hash chain (`rowHash`/`prevHash`) | ✅ |
| Outbox idempotency | `dedupeKey @unique` + consumer dedupe note | ✅ |
| SSI payout overlap | dimension `@@unique` + COALESCE expression index | ✅ |
| SLA snapshot | `complaints.slaPolicyId` relation + due-time snapshots | ✅ |
| AMC order | `status` (fulfilment) split from `paymentStatus` | ✅ |
| HR status strings | replaced by `LeaveStatus`/`PayrollStatus`/`PayslipStatus`/`IncentiveStatus`; general employee attendance | ✅ |
| Technician skills | `skills` + `technician_skills` (M:N, `SkillLevel`) replace free-form text | ✅ |

## 7. Readiness for implementation (Prompt 4)
- Schema is **structurally complete** across all current-phase modules + future HR (design-only). ✅
- No migrations run, no DB connected, no seed/code written — as required. ✅
- All named relations pair exactly twice; every promoted relation has its back-reference (manually audited). ✅
- `prisma format` / `prisma validate` **not run** — Prisma CLI is not installed locally (no `node_modules`/`package.json`) and the task forbids installing. **First action in Prompt 4:** `npm i`, then `prisma format` + `prisma validate` before any migration. ⬜
- The PostgreSQL-only constraints in [08 §8](08-indexes-constraints-and-integrity.md) must be added as **raw SQL** in the first migration (Prisma cannot generate partial/expression unique indexes or REVOKE). ⬜
- Default role→permission mapping and SLA/number-format placeholders to be **confirmed with the owner** at onboarding, not before. ⬜

**Verdict:** ready for implementation review. On approval, Prompt 4 can scaffold the backend and generate the first migration from this schema (adding the §8 raw SQL) — no schema redesign anticipated for current-phase modules.
