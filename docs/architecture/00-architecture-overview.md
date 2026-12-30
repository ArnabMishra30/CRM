# 00 — Architecture Overview

> **Prompt 2 deliverable. Architecture only — no code, no Prisma schema, no APIs.**
> Baselines (preserved, not modified): [../reference-audit/](../reference-audit/) (what the reference portal does) and [../workflow-spec/](../workflow-spec/) (what our system must do).
> Confidence tags carried through: ✅[V] verified · 🧩[O] owner-confirmed · 💡[P] proposed · ❓[U] unconfirmed (→ [../workflow-spec/07-business-decision-register.md](../workflow-spec/07-business-decision-register.md)).

## 1. System objectives
Build **SOMS — a Service Operations Management System** for a new customer: a single application that runs end-to-end field-service operations — customers, service requests, technicians, inventory, service contracts (AMC), claims/finance, reporting — with granular access control and auditability.

It takes its **capability set** from the studied reference portal but is **not a clone**: new clean terminology, a modern UX, and the owner's additional accountability requirements (technician accept/reject, SLA/GPS/OTP proof, manager verification, configurable payouts, RBAC + audit, HR later).

**Explicitly in scope now:** Customer · Complaint/Service · Technician (PWA) · Inventory · AMC · Claims/Finance · Reports · RBAC/Audit · Dashboards · integration **boundaries** (stubs).
**Deferred (architected for, not built):** HR/payroll, live SAP sync, live WhatsApp/IVR, native mobile.
**Never:** customer-facing portal.

## 2. Architectural principles
1. **Modular monolith, not microservices.** One backend, clear domain modules, in-process communication. Avoid premature infrastructure.
2. **Clean separation per module:** `controller → service → repository`; only repositories touch the ORM.
3. **Configurable business policy over hardcoding.** SLA, SSI payout matrix, thresholds, windows, company codes, tax = versioned, effective-dated config — **no observed reference value is treated as a real business rate.**
4. **Security first.** Secure auth; **granular RBAC** (module + action + record-level); least privilege; deny by default.
5. **Everything important is audited.** Status changes, approvals, stock moves, financial actions, permission/HR changes → append-only audit log.
6. **Evidence, not a single signal.** Visit proof combines GPS + (OTP / photo / sign-off); GPS alone is never conclusive.
7. **Integrations behind adapters.** SAP, messaging, payment, notifications, storage are interfaces with swappable implementations; start stubbed.
8. **Three experiences, one backend.** Management/Admin, Support & Operations, Technician PWA — same API, scoped by permission.
9. **Preserve every audited capability.** No HSP capability is silently dropped (coverage proven in [10](10-architecture-review-checklist.md)).
10. **Future-proofing without over-build.** HR and heavier integrations slot in as new modules without restructuring.

## 3. High-level architecture

```mermaid
flowchart TB
    subgraph Clients
      A1["Admin / Management<br/>(Next.js web)"]
      A2["Support & Operations<br/>(Next.js web)"]
      A3["Technician<br/>(Next.js PWA, mobile-first)"]
    end
    subgraph Frontend["Frontend (Next.js + TypeScript)"]
      FE["App Router · role-based layouts · API client · auth context"]
    end
    subgraph Backend["Backend (Express.js, JS ESM — modular monolith)"]
      API["HTTP API · auth + RBAC middleware"]
      MODS["Domain modules<br/>(controller→service→repository)"]
      SHARED["Shared services<br/>RBAC/policy · audit · notifications · policy-config · events · storage"]
      ADAPT["Integration adapters<br/>SAP · messaging · payment · email/SMS"]
    end
    DB[("PostgreSQL<br/>(Prisma — schema in Prompt 3)")]
    FILES[("File / image storage")]
    EXT["External systems<br/>SAP · WhatsApp/IVR · SMS/Email · payment (stubbed)"]

    A1 & A2 & A3 --> FE --> API --> MODS --> SHARED
    MODS --> DB
    SHARED --> DB
    MODS --> ADAPT --> EXT
    SHARED --> FILES
```

## 4. Major components (one line each)
| Component | Role |
|-----------|------|
| **Next.js frontend** | Three role-based experiences; SSR/CSR; PWA for technicians; typed API client. |
| **Express backend (JS ESM)** | Modular monolith; auth + RBAC gate; domain modules; shared services; adapters. |
| **Domain modules** | Customer, Complaint, Visit, Technician, Inventory, AMC, Claims, Reports, (HR later). |
| **Shared services** | RBAC/policy engine, audit logger, notification dispatcher, **business-policy config registry**, in-process event bus, file-storage abstraction. |
| **Integration adapters** | SAP (model only), messaging (WhatsApp/IVR stub), payment/invoice, email/SMS. |
| **PostgreSQL + Prisma** | Single relational store (schema designed in Prompt 3). |
| **File storage** | Job photos, reports, certificates, e-catalogue docs — behind an abstraction. |

## 5. Terminology mapping (reference → SOMS generic)
Capabilities preserved; names modernised so this is **not** a Hindware clone.
| Reference term | SOMS term |
|---|---|
| HSP / service-partner location | **Service Branch** (internal org unit) / **Service Partner** (external org) |
| Engineer | **Technician** |
| Complaint | **Service Request** (a.k.a. ticket) |
| CPD / BPD division | **Product Division** |
| SSI payout / labour claim | **Service Payout** / **Labour Claim** |
| Proforma Invoice (PI) | **Proforma Invoice** (kept — generic) |
| Hintastica (billing counterparty) | **Principal / Billing Entity** |
| RGP / NRGP | **Returnable / Non-returnable movement** |
| MSL PO | **Reorder / Min-stock PO** |
| WRN | **Warranty Registration** |
| "Important Note!" banner, portal chrome | *(dropped — new UX)* |

## 6. Document set
[01 system context](01-system-context.md) · [02 application architecture](02-application-architecture.md) · [03 user & access](03-user-access-architecture.md) · [04 business modules](04-business-module-architecture.md) · [05 integrations](05-integration-architecture.md) · [06 security & audit](06-security-and-audit-architecture.md) · [07 technician PWA](07-technician-pwa-architecture.md) · [08 deployment](08-deployment-and-environment-architecture.md) · [09 decisions & open items](09-architecture-decisions-and-open-items.md) · [10 review checklist](10-architecture-review-checklist.md).
