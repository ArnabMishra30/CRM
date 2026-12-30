# 03 — Identity & RBAC Schema

> Users, roles, permissions, scope grants, and the record-level authorization model. Implements [../architecture/03-user-access-architecture.md](../architecture/03-user-access-architecture.md).

## 1. Identity model
- **`users`** — one row per login. `principalType` (INTERNAL / DEALER / TECHNICIAN / SYSTEM) classifies the account; `dealerId` links dealer users; `homeBranchId` is the default branch; `technician`/`employee` are optional 1:1 extensions.
- A **technician** is a `users` row + a `technicians` row (1:1). An internal staff member may later also have an `employees` row (1:1). Identity is never duplicated — RBAC + scope decide what each sees.
- Auth: `passwordHash` (argon2id), `refresh_tokens` (rotation + revocation), `password_reset_tokens`. OTP is **not** here (it's visit proof — [04](04-service-and-inventory-schema.md)).

## 2. RBAC model (configurable — permissions are data)
```
users ──< user_roles >── roles ──< role_permissions >── permissions
users ──< scope_grants
```
- **`permissions`** = catalogue of `module:action` keys (`complaint:create`, `complaint:assign`, `complaint:verify`, `inventory:issue`, `claims:approve`, `hr:salary:read`, …). `isSensitive` marks HR/financial/PII permissions.
- **`roles`** = configurable bundles (`isSystem` protects seeded ones from deletion; `isAssignable` controls visibility). **Application code checks permission keys, never role names** — so roles can be renamed/re-scoped without code changes.
- **`role_permissions`** / **`user_roles`** = M:N. **A user may hold multiple roles** (`user_roles` PK is composite) — effective permissions = **union** of all roles' permissions. A sensitive permission ([§5](#5-sensitive-data-access)) is only effective if at least one held role grants it; roles never subtract.

## 3. Record-level scope
- **`scope_grants`** gives a user one or more scopes:
  | scopeType | fields used | meaning |
  |-----------|-------------|---------|
  | GLOBAL | — | all records (Admin) |
  | BRANCH | branchId | records of that branch (+children via hierarchy) |
  | DEALER | dealerId | records owned by that dealer |
  | SELF | — | records assigned to the user (technician) |
  | PRODUCT_DIVISION | refId | future: by division |
- The **repository layer** adds scope predicates to every query (list pre-filter, single-record re-check). `scope_grants` is extensible: new scope types reuse `refId` without schema change.
- **Dealer access:** a DEALER-scoped user sees only `customers`/`complaints` where `dealerId` matches — enforced by scope filter + the `dealerId` columns on those tables.
- **Technician access:** SELF scope → `assignments.technicianId` / `visits.technicianId` = their technician id.
- **Multiple scope grants (Prompt 3.1 clarification):** a user may hold several `scope_grants`; the record filter is the **union** (OR) of them — e.g. BRANCH(A) + BRANCH(B) sees both branches; GLOBAL short-circuits to all. BRANCH includes child branches via the `branches` hierarchy. A permission the user has is only exercisable on records inside their combined scope, so **permission ∧ scope** both gate every operation. The precedence is fixed (most-permissive union); it is not role-ordered, so multi-role users get deterministic access.

## 4. Example permission mappings (seed defaults — fully editable)
| Role (key) | Representative permissions |
|------------|----------------------------|
| `admin` | `*` incl. `rbac:manage`, `policy:manage`, `integration:manage`, `audit:read` |
| `manager` | `complaint:read/assign/verify/close/reopen`, `visit:read`, `inventory:read/adjust:approve`, `claims:review`, `report:read`, `audit:read:branch` |
| `operations` | `customer:create/read`, `complaint:create/read/assign`, `inventory:issue/receive`, `amc:manage`, `escalation:respond` |
| `dealer` | `customer:create:own`, `complaint:create:own/read:own` |
| `technician` | `assignment:respond:self`, `visit:manage:self`, `partrequest:create:self`, `jobreport:submit:self` |
| `finance` | `claims:approve`, `invoice:issue/cancel`, `payment:record`, `audit:read:financial` |

(`:own`/`:self`/`:branch` suffixes are illustrative — enforced by **scope_grants**, not baked into the permission string; the string names the action, scope decides the records.)

## 5. Sensitive-data access
- `permissions.isSensitive = true` for `hr:salary:*`, `finance:payment:*`, `customer:pii:read`, `audit:read`.
- HR salary/payslip tables ([07](07-hr-future-schema.md)) require an explicit sensitive permission even for Admin.
- Field masking (e.g., customer phone, salary) is applied in the service/serialization layer based on the permission — the DB stores full values; exposure is gated.

## 6. Design guarantees
- **Multi-role** supported. **Permissions never hardcoded** to role names. **Scope to the record** via a generic, extensible model. **One Manager role** initially (no Supervisor) — just a seeded `roles` row; splitting later is additive.
- Actor references across the schema (`...ByUserId`) are **soft FKs** to `users.id` to avoid dozens of back-relations on `users` ([00 §6](00-database-overview.md)).

## Open items → [09](09-seed-data-and-initialisation-plan.md)/[decision register](../workflow-spec/07-business-decision-register.md)
D-21 (final permission catalogue), D-02 (exact dealer scope), D-24 (finance vs manager approver split).
