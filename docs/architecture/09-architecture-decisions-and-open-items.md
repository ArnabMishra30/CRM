# 09 — Architecture Decisions & Open Items

> Architecture Decision Records (ADRs), proposed decisions, unresolved customer-specific items, risks/dependencies, and future-phase considerations.
> Status: **Confirmed** (owner-set / standard) · **Proposed** (our recommendation, override welcome) · **Open** (needs owner input).

## 1. Architecture Decision Records

| ID | Decision | Choice | Status | Rationale / note |
|----|----------|--------|--------|------------------|
| ADR-01 | Overall style | **Modular monolith** | Confirmed | Owner-set; simplest ops for scope; seams allow later split. |
| ADR-02 | Backend language | **Express + JS ESM, no TypeScript** | Confirmed | Owner-set; JSDoc for hints. |
| ADR-03 | Frontend | **Next.js + TypeScript**, App Router, role route-groups | Confirmed | Owner-set. |
| ADR-04 | DB & ORM | **PostgreSQL + Prisma** (schema = Prompt 3) | Confirmed | Owner-set. |
| ADR-05 | Validation | **Zod** at all boundaries | Confirmed | Owner-set. |
| ADR-06 | Module layering | **controller → service → repository**, repo-only ORM access | Proposed | Testability, decoupling. |
| ADR-07 | Inter-module comms | direct service calls + **in-process event bus** | Proposed | No broker/Redis; decoupled reactions. |
| ADR-08 | Auth | **JWT access + httpOnly refresh cookie**, rotation + revocation | Proposed | Stateless API, easy scale; session alternative noted. |
| ADR-09 | RBAC | **configurable** permissions (`module:action`) + roles as data | Confirmed | Owner-set (not hardcoded to role names). |
| ADR-10 | Record-level access | generic **scope grants** (org/branch/dealer/assigned) via repo filters | Proposed | Meets dealer/branch/technician scoping. |
| ADR-11 | Roles initially | **single Manager role** (absorbs supervisor) | Confirmed | Owner-set (D-25 resolved). |
| ADR-12 | Business rules | **policy-config registry** (versioned, effective-dated) in DB | Proposed | Keeps unknown values (SLA/SSI/tax) out of code. |
| ADR-13 | Integrations | **adapter/port pattern**, config-toggled, **outbox** for outbound | Proposed | SAP/messaging/payment swappable; stub-first. |
| ADR-14 | SAP | **model fields, no live sync initially** | Confirmed | Owner-set (D-29). |
| ADR-15 | WhatsApp/IVR | **stub adapters initially** | Confirmed | Owner-set (D-28). |
| ADR-16 | Technician app | **mobile-first PWA** (this is the app; no native) | Confirmed | Owner-set (D-27). |
| ADR-17 | File storage | **StoragePort** local→object, signed-URL access | Proposed | No public buckets. |
| ADR-18 | Infra | **no Docker/Redis initially**; PM2/systemd + nginx + managed Postgres | Confirmed | Owner-set; cost-conscious. |
| ADR-19 | Audit | **append-only**, before/after, scoped, long retention | Proposed | Owner requires auditability. |
| ADR-20 | Complaint closure | **Completed → Verified → Closed**, verification = claim gate | Proposed | Owner's proposed flow (D-05/D-07). |
| ADR-21 | Visit proof | **GPS + ≥1 of {OTP, photo, sign-off}**; GPS not sole proof | Confirmed (principle) | Owner-set (D-11); exact combo configurable. |
| ADR-22 | No customer portal | customers are subjects, OTP/notify only | Confirmed | Owner-set. |
| ADR-23 | Reporting | query/read-model in-monolith; replica later | Proposed | Avoid premature infra. |
| ADR-24 | HR | future module seam + incentive-eligibility event | Confirmed (deferred) | Owner-set (later phase). |

## 2. Unresolved customer-specific items (business → block some design detail, not the shape)
These live in the **business** decision register ([../workflow-spec/07-business-decision-register.md](../workflow-spec/07-business-decision-register.md)); repeated here as they touch architecture. 🔴 = settle before Prompt 3 (database).

| Item | Why it matters to data/architecture | P |
|------|-------------------------------------|---|
| **D-18 SSI payout matrix** dimensions/owner/versioning | shapes claims + policy-config + incentive entities | 🔴 |
| **D-01 dedupe/merge** keys & authority | customer identity model + merge/audit entities | 🔴 |
| **D-02 dealer scope** | scope model + RBAC seed | 🔴 |
| **D-05/D-07 closure/verification** gate | complaint status model + claim eligibility link | 🔴 |
| **D-06 cancel/reopen** rules (post-claim) | status model + claim adjustment link | 🔴 |
| **D-11 visit-proof** combination | visit evidence model | 🔴 |
| **D-13 SLA** definitions | policy-config + alert jobs | 🔴 |
| **D-21 RBAC catalogue** + scope rules | roles/permissions/scope seed | 🔴 |
| D-14/D-15/D-16/D-17/D-19/D-20/D-22/D-24/D-26/D-30 | reconciliation, parts approval, AMC expiry, payments, claim/invoice correction, audit retention, roles, warranty source | 🟠 |

> Architecture is designed to **absorb** any reasonable answer (policy-config + generic scope + adapters), so these block *detailed* database/API work more than the structure.

## 3. Risks & dependencies
| Risk | Impact | Mitigation |
|------|--------|-----------|
| **SSI/payout rules undefined** | can't finalise claims schema/logic | policy-config + versioned matrix; get D-18 before Prompt 3 |
| **SAP contract unknown** | integration rework if assumed | coarse `ErpPort`, model-only now; spike before enabling |
| **Offline OTP** limitation | field edge cases | photo/sign-off fallback + online OTP reconcile (D-11) |
| **GPS reliability / privacy** | proof disputes, compliance | multi-signal proof, consent, exception review, audit |
| **Scope model complexity** | over/under-restriction | generic scope grants, tested seed matrices |
| **Report load on primary DB** | performance | read-model/replica later; scope-limited queries now |
| **Policy misconfiguration** | wrong payouts/SLA | config is audited, versioned, validated (Zod), admin-only |
| **PII leakage via notifications** | privacy | minimised payloads, no third-party forwarding |

## 4. Future-phase considerations (architected for, not built)
- **HR/payroll** module (restricted) + incentive engine keyed on verified/approved service.
- **Live SAP sync** (enable `ErpPort` impl; reconciliation UI).
- **Live WhatsApp/IVR** inbound + richer outbound customer comms.
- **Payment gateway / bank-feed** auto-reconciliation.
- **Horizontal scale**: multi-instance API, managed Postgres + read replica, object storage, optional Redis/queue.
- **Advanced analytics / BI** export.
- **MFA**, SSO for internal staff.

## 5. What is NOT decided here (by instruction)
ERD, tables, relationships, indexes, Prisma schema, API endpoints/implementation — **all Prompt 3+**. This document fixes the *shape*, not the data model.
