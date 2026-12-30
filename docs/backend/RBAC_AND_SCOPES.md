# RBAC & Scopes

> Written for: engineers reasoning about who can do what, and operators
> configuring roles.

Authorization has two independent layers; **both** must pass:

1. **Permission** (the action) — does the user hold the `module:action`
   permission? Checked by route middleware (`requirePermission`).
2. **Scope** (the record) — is *this* row within the user's branch/dealer/self
   reach? Checked in the service via `lib/scope.js`.

The application never checks a role **name**. It only asks "does this user hold
permission X / is this record in scope?". Roles are data.

## Permissions

A permission is `module:action`, e.g. `complaint:assign`, `hr:salary:read`. Some
are flagged **sensitive** (HR salary, finance writes, claim approval, customer
merge, inventory adjust).

**Wildcard grammar** (`permissionSatisfies`):
- `*` — superuser, satisfies everything.
- `module:*` — all actions in that module (e.g. `complaint:*`).
- exact — `customer:read` satisfies only `customer:read`.

Holding `complaint:*` satisfies a required `complaint:verify`; it does **not**
satisfy `customer:read`.

## Roles

A role is a named, editable bundle of permissions (`roles`, `role_permissions`).
A user may hold **several** roles; their effective permissions are the **union**.
`isSystem` roles are seeded and protected from deletion; `isAssignable` controls
whether a role can be granted to users.

### Seed templates (starting points, fully editable)

| Role | Gist | Permissions (summary) |
|---|---|---|
| `admin` | everything | `*` |
| `manager` | operational + financial oversight | `customer:* complaint:* inventory:* amc:* claim:* finance:* technician:* report:* rbac:read hr:read` |
| `support` | desk: log/triage/assign | `customer:read/write complaint:read/write/validate/assign/escalate amc:read report:read` |
| `dealer` | dealer-scoped logging | `customer:read/write complaint:read/write amc:read` |
| `technician` | field work | `complaint:read complaint:work inventory:read` |

Edit them after seeding via `/api/v1/rbac` — they are not referenced by name
anywhere in the code.

## Scopes (record-level)

`ScopeType`: `GLOBAL`, `BRANCH`, `DEALER`, `SELF`, `PRODUCT_DIVISION`. A user may
hold **several** grants; access is the **union** (a record is visible if it
matches *any* grant). `GLOBAL` short-circuits to unrestricted. A `DEALER`
principal implicitly gains its own dealer's scope.

Two surfaces (`lib/scope.js`):
- `buildScopeWhere(user, mapping)` → a Prisma `where` fragment for list/read, so
  out-of-scope rows are never even returned. No applicable grant yields a
  never-match guard.
- `assertInScope(user, record)` → guards a single loaded record on write/transition
  endpoints, throwing `OUT_OF_SCOPE` (403) when it does not match.

`mapping` names the resource's scope dimensions, e.g. complaints map
`branchField: 'branchId'`, `dealerField: 'dealerId'`, and a self predicate
(logged-by user OR assigned technician). A resource without a dimension simply
omits it.

## Administration API

`/api/v1/rbac` (needs `rbac:read` / `rbac:manage`): list roles & permissions,
create a role, set a role's permissions, assign/remove a role on a user, grant/
revoke a scope on a user. Every mutation is audited.

## Technician self-access

Technician endpoints and complaint work actions additionally verify the acting
user **is** the relevant technician (e.g. only the assigned technician accepts an
assignment or checks into its visit), independent of permissions.
