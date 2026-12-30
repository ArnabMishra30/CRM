# 03 — User & Access Architecture

> Authentication, configurable RBAC, record-level (scope) access, role-specific experiences, sensitive-data handling.
> Owner constraints honoured: **one Manager role initially** (no separate Supervisor); **permissions configurable, not hardcoded to role names**; least privilege; no universal access.

## 1. Authentication
- **Mechanism:** email/username + password; passwords hashed with **argon2id** (bcrypt acceptable fallback). No plaintext, ever.
- **Session model:** short-lived **access token (JWT)** + **refresh token in httpOnly, Secure, SameSite cookie**; refresh rotation + server-side revocation list. (Alternative: server sessions — ADR-AUTH, [09](09-architecture-decisions-and-open-items.md).)
- **Technician PWA:** same auth; longer refresh lifetime tuned for field use; token refresh on reconnect.
- **Protections:** rate-limited login, lockout after repeated failures, password policy, forced reset, optional MFA for Admin/Finance (future toggle).
- **OTP** (customer visit confirmation) is a **separate, purpose-scoped** one-time code — not an auth credential. ([07](07-technician-pwa-architecture.md))
- No customer logins (no portal).

## 2. RBAC model (configurable)
Permissions are **data, not code**. Roles are templates of permissions; both are editable in the Admin console and seeded with sensible defaults.

```mermaid
flowchart LR
    U[User] -->|assigned| R[Role]
    R -->|grants| P["Permission = module : action"]
    U -->|assigned| SC["Scope grant(s)"]
    SC --> OU["Org unit / branch / dealer / 'assigned-to-me'"]
    P & SC --> DEC{"Access decision<br/>can(user, action, resource, scope)"}
```

- **Permission** = `module:action` (e.g. `complaints:assign`, `claims:approve`, `inventory:adjust`, `hr:view_salary`).
- **Role** = named set of permissions (configurable). Default roles: Admin, Manager, Operations, Dealer, Technician, Finance, (HR later) — but checks are against **permissions**, never role names.
- **User** → one or more roles + one or more **scope grants**.
- **Decision** = permission present **AND** resource within the user's scope.

### Default role → permission sketch (seed, fully editable)
| Capability (examples) | Admin | Manager | Operations | Dealer | Technician | Finance |
|---|---|---|---|---|---|---|
| Configure RBAC/policies | ✔ | – | – | – | – | – |
| Register customer | ✔ | ✔ | ✔ | ✔ (own) | – | – |
| Log/triage service request | ✔ | ✔ | ✔ | ✔ (own) | – | – |
| Assign/reassign technician | ✔ | ✔ | ✔ | – | – | – |
| Accept/reject assignment | – | – | – | – | ✔ (own) | – |
| Visit / GPS / OTP / job report | – | – | – | – | ✔ (own) | – |
| **Verify job report** | – | **✔** | – | – | – | – |
| Close / cancel / reopen | ✔ | ✔ | ✔ | – | – | – |
| Inventory movements | ✔ | ✔ | ✔ | – | request only | – |
| Stock adjustment/reconcile approve | ✔ | ✔ | – | – | – | – |
| SSI/PI approve | – | ✔? | – | – | – | **✔** |
| Issue/cancel GST invoice | – | – | – | – | – | **✔** |
| View salary / payroll (later) | restricted | – | – | – | – | – |
| View audit log | ✔ | ✔ (scoped) | – | – | – | ✔ (financial) |

> "✔?" = depends on D-24 (whether Manager also approves claims or only Finance). Configurable either way.

## 3. Record-level (scope) access
Not everyone sees every record. Each user carries **scope grants**; repositories apply a **scope filter** to every list/read/write.

| Scope type | Who | Effect |
|-----------|-----|--------|
| **Org unit / Branch** | Manager, Operations | see records of their branch(es)/region |
| **Dealer** | Dealer user | only customers/service requests they created (or their dealer org) |
| **Assigned-to-me** | Technician | only their assignments/visits |
| **Global** | Admin | all (still audited) |
| **Financial** | Finance | claims/invoices in their remit |

- Scope is **resolved at query time** (repository adds `WHERE` scope conditions), not filtered in the UI only.
- A resource may support **multiple scope dimensions** (branch + assigned-to); the strictest applicable set applies.
- Scope types are **extensible** (add "product division", "customer segment" later) without schema upheaval — represented as a generic scope model (detailed entities in Prompt 3).

## 4. Enforcement points (defence in depth)
1. **Route middleware** — authenticated? permission present?
2. **Scope middleware/repository** — is the target within scope? (list queries pre-filtered; single-record writes re-checked).
3. **Service rules** — business invariants (e.g., only Manager-verified → claimable).
4. **UI** — hides unauthorised nav/actions (convenience only; never the security boundary).
5. **Audit** — every sensitive decision/attempt logged.

## 5. Role-specific experiences (same backend)
| Role | Lands on | Sees |
|------|----------|------|
| **Admin** | Admin dashboard | config, RBAC, policies, masters, integrations, audit |
| **Manager** | Management dashboard | verification queue, approvals, SLA/technician/inventory/claim oversight, reports (branch-scoped) |
| **Operations/Dealer** | Operations workspace | customers, service requests, assignment, inventory, AMC, escalations (scope-limited) |
| **Technician** | PWA "Today" | my assignments, visits, parts, reports |
| **Finance** | Finance dashboard | claims, PIs, invoices, payments, financial audit |

## 6. Sensitive data access
- **HR/salary, financial records, customer PII, GPS evidence** are classed **sensitive** → dedicated permissions + record scope + extra audit.
- **Field-level masking**: e.g., customer phone partly masked for roles without `customers:view_pii`; salary hidden without `hr:view_salary`.
- **Dual-control (future toggle)** for the most sensitive actions (payroll release, invoice cancellation).
- **Deny by default**: absence of a permission = no access; new modules start locked.

## 7. Decisions this depends on
D-21 (role catalogue + scope rules, 🔴), D-02 (dealer scope, 🔴), D-24 (CPD vs Finance split), D-25 (**resolved: single Manager role per owner**), D-18 (who approves SSI/incentives). See [09](09-architecture-decisions-and-open-items.md) / [../workflow-spec/07-business-decision-register.md](../workflow-spec/07-business-decision-register.md).
