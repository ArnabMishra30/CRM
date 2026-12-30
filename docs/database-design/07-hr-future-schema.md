# 07 — HR & Payroll Schema (FUTURE PHASE)

> **Design only — not built now.** These tables are in the schema (clearly marked FUTURE) so HR plugs in later without reshaping identity (principle #13). Sensitive data is logically separated and RBAC-restricted.

## 1. Why model it now
The owner requires HR/payroll to be **accommodated architecturally**. Modelling the key entities + their links to the existing identity and claim models now means the later phase is **additive migrations**, not a redesign. We keep them lean.

## 2. Entities
| Table | Purpose | Sensitivity |
|-------|---------|-------------|
| `employees` | HR record; `userId?` (1:1 to login), `branchId`, designation, joining/exit, `status` (ACTIVE/TRANSFERRED/INACTIVE) | normal |
| `leave_types` | configurable leave catalogue | normal |
| `leave_requests` | leave workflow (status, approver) | normal |
| `salary_structures` | pay components (JSON), effective-dated | **sensitive** |
| `payroll_periods` | monthly run (year/month, status) | normal |
| `payslips` | per-employee payslip (gross/deduction/net, breakdown JSON) | **sensitive** |
| `incentive_rules` | configurable, versioned incentive config | normal |
| `incentive_records` | earned incentive per employee; links to source service/claim | **sensitive (amounts)** |

## 2a. Prompt 3.1 refinements
- **Status enums instead of free-form strings:** `leave_requests.status → LeaveStatus`, `payroll_periods.status → PayrollStatus`, `payslips.status → PayslipStatus`, `incentive_records.status → IncentiveStatus`. Prevents typo'd/ambiguous states before the module is even built.
- **General employee attendance:** `attendances` now carries an optional `employeeId` **real relation** alongside the active `technicianId` (exactly one subject per row). Technician attendance works today; employee attendance plugs in for the HR phase with no reshape. Per-subject-per-day uniqueness is enforced by two partial unique indexes ([08 §8e](08-indexes-constraints-and-integrity.md)).
- **`employees.branchId`** is now a real relation to `branches`.

## 3. Links to the existing model (no identity redesign)
- **`technicians.employeeId` (1:1, nullable now)** — a technician becomes linked to an `employees` row when HR arrives; the login (`users`) stays the same. Identity model is untouched.
- **`employees.userId` (1:1, nullable)** — internal staff login link.
- **`incentive_records.complaintId` / `claimLineId`** (soft FKs) — an incentive is tied to the **verified/approved service** that earned it (🧩: "released only after service verified and approved"). Status flow (`IncentiveStatus`) `PENDING → ELIGIBLE → APPROVED → RELEASED / HELD`.

## 4. Sensitive-data separation & protection
- Salary/payslip/incentive tables are **separate tables**, gated by **sensitive permissions** (`hr:salary:read`, `hr:payroll:*`) — even Admin needs the explicit grant ([03](03-identity-rbac-schema.md)).
- Component detail stored in JSON on `salary_structures`/`payslips` (non-relational by nature) and masked in serialization unless permitted.
- Payroll actions are audited; dual-control (toggle) recommended for release.

## 5. What is deliberately deferred
- Statutory payroll math (PF/ESI/tax slabs), attendance-to-payroll integration detail, and incentive formulas are **not finalised** here — `incentive_rules.criteria` / `salary_structures.components` are JSON placeholders to be specified in the HR phase. No fabricated values.

## Open items
HR-phase business rules (leave policy, payroll calendar, statutory config, incentive formula) — all future; none block the current build. Incentive eligibility rule depends on D-18 (payout/verification model).
