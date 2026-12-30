# 06 — Security & Audit Architecture

> Authentication security, authorization enforcement, data-access restriction, audit logging, file-access security, sensitive HR/financial data, and GPS/customer-evidence handling.

## 1. Authentication security
- Passwords hashed with **argon2id** (per-user salt; tuned cost). Never logged, never returned.
- **Access token (JWT, short TTL)** + **refresh token (httpOnly, Secure, SameSite=strict cookie)**; refresh **rotation** + server-side **revocation** (logout, compromise, role change).
- Login **rate-limiting + lockout**; generic failure messages (no account enumeration).
- Password policy, expiry/reset flows, optional **MFA for Admin/Finance** (toggle).
- All traffic over **HTTPS/TLS**; HSTS; secure headers (CSP, X-Frame-Options, etc.).
- Technician PWA uses the same scheme with a field-tuned refresh lifetime; re-auth on token theft signals.

## 2. Authorization enforcement (defence in depth)
Five layers (from [03](03-user-access-architecture.md)):
1. **Authn middleware** → valid session.
2. **Permission middleware** → `module:action` present.
3. **Scope filter (repository)** → record within user's org/branch/dealer/assigned scope; list queries pre-filtered, single-record writes re-verified.
4. **Service invariants** → business gates (e.g., only Manager-verified complaints are claimable).
5. **UI** → hides unauthorised controls (convenience only).
- **Deny by default**; new modules/permissions start locked.
- **No trust in the client**: every request is independently authorized server-side.

## 3. Data-access restrictions
- **Record-level scoping** applied uniformly through repositories (not ad-hoc per query).
- **Field-level masking** for sensitive fields (customer PII, salary) based on permission.
- **Tenant/branch isolation**: a branch user cannot read another branch's records absent an explicit cross-scope grant.
- **Export controls**: report/CSV export honours the same scope + permission; large exports audited.

## 4. Audit logging
- **Append-only** audit store; entries are **immutable** (no update/delete via app; DB-level restriction + optional hash-chaining for tamper-evidence 💡).
- **Captured:** actor (user/role), action, module, entity + id, **before/after** (for changes), scope context, source (web/PWA/adapter), timestamp, request id, outcome (allowed/denied).
- **Audited operations (at least):** status transitions; assignments & accept/reject; **manager verification**; closure/cancel/reopen; all **stock movements & adjustments**; parts approvals; **claim/SSI/PI/invoice/credit-note/payment**; AMC sale/renewal; **permission & role changes**; HR/payroll actions (later); customer **merge**; login/logout & failed logins; integration pushes/pulls.
- **Retention:** financial/statutory ≥ **7 years**; operational configurable (❓D-22).
- **Access:** audit is itself permissioned (Admin full; Manager branch-scoped; Finance financial).
- Audit writes ride the same transaction as the business change where feasible (no silent gaps).

## 5. File-access security
- No public buckets; access via **short-lived signed URLs** issued only after a permission + scope check on the owning entity.
- Upload validation: type allow-list, size caps, content sniffing, optional AV scan.
- Evidence files (job photos, GPS snaps, reports) inherit the service-request's scope — a technician sees their own; a Manager sees their branch's.
- Certificates/invoices are generated server-side and stored with restricted access; PII-bearing PDFs are not cached by CDNs.

## 6. Sensitive HR / financial data
- Classed **sensitive**: salary, payroll, deductions, incentive amounts, bank/tax identifiers, full customer PII, GPS traces.
- Dedicated permissions (`hr:view_salary`, `finance:view_payments`, `customers:view_pii`) + scope + **extra audit**.
- **Dual-control (toggle)** for payroll release and invoice cancellation.
- HR module (later) is isolated so that even Admins need an explicit HR permission to see salary; **least privilege** by default.

## 7. GPS & customer-evidence handling (owner-critical)
- **GPS is never sole proof.** A verified visit requires **GPS + at least one of {customer OTP, geotagged photo, customer sign-off}** (❓D-11).
- Capture: coordinates, accuracy, timestamp, device id, and the paired proof; stored as **visit evidence** with the visit's scope.
- **Consent & minimisation:** location captured only during an active visit (check-in/out), not continuous tracking; documented purpose.
- **Legitimate exceptions** (no signal, permission denied, customer unreachable): allowed **with a reason** and **authorized (Manager) review** — not silently; flagged for verification.
- Evidence is **immutable once submitted**; corrections are new records linked to the original (audited).
- Tamper-resistance: server timestamps authoritative; client-supplied times recorded but not trusted.

## 8. General hardening
- Input validation with **Zod** at every boundary; parameterised queries via Prisma (no raw string SQL).
- Rate-limiting on sensitive endpoints; CSRF protection for cookie-based flows; CORS locked to known frontends.
- Secrets in environment/secret store, never in code or repo ([08](08-deployment-and-environment-architecture.md)).
- Structured error handling — no stack traces/PII to clients.
- Dependency and config review as part of release.

## 9. Security decisions
D-11 (GPS proof pairing 🔴), D-21 (RBAC/scope 🔴), D-22 (audit retention 🟠), D-24 (financial approver), plus ADR-AUTH (token vs session) in [09](09-architecture-decisions-and-open-items.md).
