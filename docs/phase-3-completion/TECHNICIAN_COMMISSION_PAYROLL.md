# Technician Earnings, Commission & Monthly Payroll

**Module status:** implemented, migrated (0007), tested (165/165 backend), live on
backend `:4100` + frontend `:3002`. Part of Prompt 3 of 3. All rates, salaries,
advances, deductions and incentive targets are **administrator-configured** — this
module ships **no** hardcoded commission rate, salary, statutory deduction (PF/ESI/
TDS) or payout value. Demo values are fictional placeholders.

> This extends the existing commission machinery (`PRODUCT_SALES_COMMISSION_FIELDSERVICE.md`)
> into a single central earnings ledger. It does **not** introduce a second ledger or a
> parallel calculation path.

---

## 1. Central technician earnings ledger

A single append-only table — `commission_entries` — is the authority for every rupee a
technician earns. It was generalized from the sale-only commission table into a ledger
that records nine earning categories:

| Category | Source | Rule family |
|---|---|---|
| `SERVICE_COMMISSION` | a verified service job's service charge | SERVICE |
| `PRODUCT_COMMISSION` | a finished-product sale line | SALE |
| `SPARE_PARTS_COMMISSION` | a spare-part sale line | SALE |
| `AMC_COMMISSION` | a paid AMC contract | AMC |
| `CUSTOMER_FEEDBACK_INCENTIVE` | a qualifying customer rating | FEEDBACK |
| `MONTHLY_INCENTIVE` | an achieved sales-incentive target | (incentive run) |
| `PERFORMANCE_BONUS` | manual admin award | (manual) |
| `SPECIAL_BONUS` | manual admin award | (manual) |
| `OTHER_EARNINGS` | manual admin award | (manual) |

**Append-only & immutable snapshots.** The `soms_app` role has INSERT/SELECT only, plus a
column-scoped UPDATE whitelist (`status, approvedAt, approvedByUserId, paidAt,
payrollStatementId, notes, updatedAt`). The `basis`, `rate`, `baseAmount` and `amount` of an
entry are frozen at creation; a later rule change never rewrites history. Correcting a
calculation is done with a **reversal entry**, never by editing or deleting the original.

**Idempotency.** Every entry carries a unique `transactionRef` keyed to its source event
(`SALE:<lineId>`, `SVC:<complaintId>`, `AMC:<contractId>`, `FB:<complaintId>`,
`INC:<targetId>:<techId>:<yyyymm>`, `REV:<originalId>`). The same source event can never
create a duplicate earning — the second attempt no-ops.

**Period authority.** `earnedAt` decides which payroll period an earning belongs to.

---

## 2. Rule families & the selection engine

`commission_rules` gained a `ruleType` (`SALE | SERVICE | AMC | FEEDBACK`). The engine
selects within one family at a time using family-specific dimensions (NULL = "any"):

- **SALE** — `itemKind, productModelId, sparePartId, categoryId, technicianId`
- **SERVICE** — `categoryId` (serviced product category), `technicianId`
- **AMC** — `amcPlanId, isRenewal, technicianId`
- **FEEDBACK** — `technicianId` + a `minRating` gate (1–5)

Most-specific match wins; an unresolvable tie is refused as **AMBIGUOUS** (fails safe, never
guesses). Amount is computed by `basis`: `FIXED_PER_ITEM`, `PERCENT_OF_SELLING`,
`PERCENT_OF_NET`, with optional `minAmount`/`maxAmount` clamp.

---

## 3. When each earning is generated (triggers)

| Earning | Trigger | Notes |
|---|---|---|
| Service commission | **manager VERIFIES** the completed job | the existing approval gate; reads the complaint's service charge |
| Product / spare-part commission | sale is recorded | per sale line |
| AMC commission | AMC `paymentStatus` → `COMPLETED` | seller is mapped to a technician; **if the seller is a dealer/office user, no technician commission is created** (never misattributed) |
| Feedback incentive | customer submits feedback | only if the rating meets the rule's `minRating` |
| Monthly incentive | admin runs incentive targets for a period | one earning per technician who achieved their target |
| Performance / special / other bonus | admin records it manually | |

Returns / refunds create a **reversal** earning (negative amount). If the reversed earning
was already paid in a **locked** payroll statement, the clawback is raised as a
`COMMISSION_CLAWBACK` deduction on a future statement — locked history is never recomputed.

---

## 4. Monthly payroll

**Fixed salary.** `technician_salary_structures` hold a dated monthly amount per technician
(effective-from / effective-to). No statutory components are assumed.

**Advances & deductions.** `technician_advances` (OUTSTANDING → CLEARED) support a scheduled
`perPeriodAmount` recovery. `technician_deductions` are PENDING → APPLIED, with a free-text
category label (e.g. `ADVANCE_RECOVERY`, `OTHER`, `COMMISSION_CLAWBACK`).

**Statement lifecycle** (`technician_payroll_statements`, unique per period+technician):

```
DRAFT ──approve──► APPROVED ──pay──► PAID ──lock──► LOCKED
  ▲                                                   │
  └───────────────────── reopen ─────────────────────┘  (audited, with reason)
```

- `generate()` builds/refreshes a **DRAFT preview**: fixed salary + APPROVED unconsolidated
  earnings in the period − PENDING deductions (+ scheduled advance recovery). It **never**
  touches the ledger.
- `lock()` is authoritative: it stamps each consolidated earning with the statement id and
  `PAID`, marks deductions `APPLIED`, advances the advance recovery (→ `CLEARED` when fully
  recovered), and **freezes a JSON snapshot** of the whole breakdown. A locked statement's
  approved values never change.

**Salary slip.** A `salary-slip` PDF (document engine) renders earnings grouped by category,
deductions, and net in words — scoped so a technician can only download their own.

---

## 5. RBAC

New permissions: `payroll:read`, `payroll:config`, `payroll:process`. `commission:read`
covers self-service earnings. Technicians see only their own earnings and statements
(SELF scope); managers/admins see all within scope. Admin is superuser (`*`).

Every state transition (rule create, earning reversal, statement approve/pay/lock/reopen,
incentive run) writes an audit record.

---

## 6. API surface

```
GET    /commission/earnings            earnings summary by category (+ from/to filters)
POST   /commission/earnings            record a manual bonus (commission:config)
GET    /commission/entries             ledger entries (category/ruleType/complaint/amc/date filters)
...    /commission/rules               rule CRUD with ruleType families
GET/POST /payroll/salary               salary structures
GET/POST /payroll/advances  · cancel
GET/POST /payroll/deductions · cancel
GET/POST /payroll/targets   · activate · POST /payroll/incentives/run
GET    /payroll/periods
POST   /payroll/statements/generate
GET    /payroll/statements · GET /payroll/statements/:id
POST   /payroll/statements/:id/approve · /pay · /lock · /reopen
GET    /documents/salary-slip/:statementId   (PDF)
```

## 7. Frontend routes

- **`/commission`** — earnings-by-type strip, category + rule-family filters, "Record bonus",
  rule families (SERVICE/AMC/FEEDBACK), and a technician self-service "My commission" panel
  with salary-slip download.
- **`/payroll`** (Administration → Payroll) — tabs: Statements · Salary · Advances ·
  Deductions · Incentives; statement drawer with approve/pay/lock/reopen + slip.

## 8. Database (migration 0007)

New enums `EarningCategory`, `EarningRuleType`, `EarningSourceType`, `TechPayrollStatus`,
`AdvanceStatus`. `CommissionRule` extended (`ruleType`, `amcPlanId`, `isRenewal`, `minRating`).
`CommissionEntry` extended into the ledger (`saleId` now nullable, + category/provenance/
`transactionRef`/`earnedAt`/`payrollStatementId`). New tables:
`technician_salary_structures`, `technician_advances`, `technician_deductions`,
`technician_payroll_statements`, `sales_incentive_targets`. Applied to `soms_dev` and
`soms_test`. `ALTER DEFAULT PRIVILEGES` auto-grants DML on the new tables to `soms_app`; the
only explicit grant added was the `payrollStatementId` column-update on `commission_entries`.

## 9. Tests

`tests/integration/payroll.test.js` (7) — service/AMC/feedback commission generation +
idempotency, manual bonus, payroll generate→approve→pay→lock with consolidation + frozen
snapshot + no-recompute, advance recovery, achievement-based incentive run + idempotency.
Full suite: **165/165** (requires both `TEST_DATABASE_URL` = `soms_app` and
`TEST_OWNER_DATABASE_URL` = owner, the latter only for `resetDatabase` TRUNCATE).

## 10. Demo data

`npm run db:seed:earnings-demo` (after the base + demo seeds) populates: SERVICE/AMC/FEEDBACK
rules, 3 salary structures, 10 earnings across 7 categories, 1 advance, 1 deduction, 1
incentive target, and DRAFT statements for the current period. All values fictional.

## 11. Remaining configuration decisions (for the operator)

- Real commission rates per family, salary amounts, advance recovery schedules, and incentive
  targets/thresholds — all configured in-app; none are shipped.
- Statutory payroll components (PF/ESI/TDS/gratuity) are **not** modelled and are not implied
  by this module.
- No payment provider is connected: a statement's `PAID`/payment reference is an audited
  manual action, not a gateway settlement.
