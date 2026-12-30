# 02 — Application Architecture

> Frontend, backend, the modular-monolith layout, module responsibilities, shared services, and the dependency diagram. Structure is illustrative (folder names), **not code**.

## 1. Repository layout (two separate projects)
```
soms/
├─ frontend/        # Next.js + TypeScript
└─ backend/         # Express.js + JavaScript (ESM, no TypeScript)
```
Separate deploys, separate dependency trees, a shared **API contract** (documented; validated with Zod on the backend, typed on the frontend). A small `shared-contracts/` of JSON/TS types may be generated from Zod later (optional, not required for build).

---

## 2. Frontend architecture (Next.js + TypeScript)

### Principles
- **App Router** with **route groups per experience**; role decides which group loads.
- Server components for data-heavy reads; client components for interactive/stateful screens and the PWA.
- One **typed API client** (fetch wrapper) with auth, error normalisation, and permission-aware calls.
- **Permission-aware UI**: navigation and actions render from the user's permission set (never trust the client — backend re-checks).
- Mobile-first, accessible, clean design system (own tokens/components — not Hindware styling).

### Structure (illustrative)
```
frontend/src/
├─ app/
│  ├─ (auth)/login, forgot-password
│  ├─ (admin)/dashboard, rbac, policies, masters, integrations, audit
│  ├─ (ops)/customers, service-requests, assignments, inventory, amc, escalations
│  ├─ (manage)/verification-queue, approvals, claims, reports
│  └─ (technician)/   # PWA: today, assignment/[id], visit/[id], parts, reports
├─ components/        # design system + shared widgets (tables, filters, forms)
├─ features/          # per-domain UI logic (customers, complaints, …)
├─ lib/               # api-client, auth, rbac-ui, hooks, formatting
├─ providers/         # auth, theme, query cache, offline (PWA)
└─ public/ + app/manifest + service worker  # PWA assets
```

### Three experiences, one app
| Experience | Route group | Audience | Nature |
|-----------|-------------|----------|--------|
| **Admin / Management** | `(admin)`, `(manage)` | Admin, Manager, Finance | desktop-first, config + oversight + approvals |
| **Support & Operations** | `(ops)` | Ops/Care Desk, Dealer (scoped) | desktop-first, high-volume data entry |
| **Technician** | `(technician)` | Technicians | **PWA, mobile-first, offline-aware** ([07](07-technician-pwa-architecture.md)) |

Shared design system across all three; the technician group adds PWA behaviour.

---

## 3. Backend architecture (Express.js, JavaScript ESM)

### Layering (every module)
```
Request → Route → [auth → RBAC → scope → validation(Zod)] middleware
        → Controller (HTTP shape only)
        → Service (business rules, transactions, events, policy lookups)
        → Repository (the ONLY layer touching Prisma)
        → PostgreSQL
```
- **Controller**: parse/shape request & response; no business logic.
- **Service**: business rules, orchestration, transactions, emits domain events, reads **business-policy config**.
- **Repository**: data access via Prisma; encapsulates queries incl. scope filters.
- **Validation**: Zod schemas per endpoint (input) + at module boundaries.
- **No TypeScript** in backend; use JSDoc for editor hints where helpful.

### Structure (illustrative)
```
backend/src/
├─ app.js                # express app, middleware chain
├─ server.js             # bootstrap
├─ shared/
│  ├─ db/                # prisma client singleton
│  ├─ middleware/        # auth, rbac, scope, validate, error, audit-context
│  ├─ rbac/              # permission + policy engine
│  ├─ policy-config/     # business-policy registry (SLA, SSI matrix, thresholds…)
│  ├─ audit/             # audit logger
│  ├─ notifications/     # dispatcher (email/sms/push/in-app)
│  ├─ events/            # in-process event bus
│  ├─ storage/           # file-storage abstraction
│  ├─ errors/ , config/ , utils/
├─ modules/
│  ├─ auth/              # login, sessions/tokens, password
│  ├─ users/             # users, org units, scope assignments
│  ├─ rbac/              # roles, permissions, grants (configurable)
│  ├─ customers/
│  ├─ complaints/        # service requests
│  ├─ visits/            # child of complaints (multi-visit)
│  ├─ technicians/
│  ├─ inventory/         # stock, parts, masters, movements, reconciliation
│  ├─ amc/
│  ├─ claims/            # eligibility, SSI, PI, invoice, payment
│  ├─ reports/
│  ├─ dashboard/
│  ├─ hr/                # placeholder (later phase)
│  └─ integrations/      # adapters: sap, messaging, payment, gst
└─ tests/
```

### Cross-module communication
- **Direct service calls** for synchronous needs (e.g., complaints service asks inventory service to reserve a part).
- **In-process event bus** for decoupled reactions (e.g., `ComplaintClosedVerified` → claims creates eligibility; `VisitCompleted` → notifications; `StockMoved` → reports cache). Keeps modules loosely coupled and makes later extraction (if ever) feasible — but **no message broker / Redis** now.
- A module exposes a **service interface** to others; it never reaches into another module's repository.

---

## 4. Module responsibilities
| Module | Owns | Key interactions |
|--------|------|------------------|
| **auth** | login, sessions/JWT, password reset | users, rbac |
| **users** | user accounts, **org units** (region/branch), scope assignments | rbac, all (identity) |
| **rbac** | roles, permissions, grants, policy evaluation | every module (gate) |
| **customers** | customer profile, addresses/service locations, dedupe/merge | complaints, amc |
| **complaints** | service request lifecycle, warranty/AMC determination, escalation, closure | customers, technicians, visits, inventory, claims |
| **visits** | scheduled visits, GPS check-in/out, OTP/photo proof, per-visit parts | complaints, technicians, inventory |
| **technicians** | profiles, availability/attendance, eligibility, performance | complaints, visits, hr(later) |
| **inventory** | stock (fresh/faulty/bins), masters, movements (RGP/NRGP/challan/retail), reconciliation | complaints, visits, claims(part-used) |
| **amc** | leads, contracts, certificates, slabs/orders, expiry/renewal | customers, inventory, claims |
| **claims** | eligibility, **SSI payout (config)**, PI, GST invoice, cancel/revise, payment | complaints, policy-config, finance |
| **reports** | report queries across modules; export | all (read) |
| **dashboard** | role-specific aggregates | all (read) |
| **notifications** | dispatch via adapters, OTP | all |
| **audit** | append-only log of important ops | all |
| **policy-config** | versioned business policies | claims, complaints, visits, technicians |
| **integrations** | SAP/messaging/payment/gst adapters | inventory, amc, claims, complaints, notifications |
| **hr** *(later)* | employees, payroll, incentives | technicians, claims |

## 5. Module dependency diagram

```mermaid
flowchart TD
    AUTH[auth] --> USERS[users]
    USERS --> RBAC[rbac]
    RBAC -.gates.-> CUST & CMP & VIS & TECH & INV & AMC & CLM & RPT & DSH & HR
    CUST[customers] --> CMP[complaints]
    CMP --> VIS[visits]
    CMP --> TECH[technicians]
    VIS --> INV[inventory]
    CMP --> INV
    CMP --> CLM[claims]
    AMC[amc] --> CUST
    AMC --> INV
    CLM --> POL[policy-config]
    CMP --> POL
    VIS --> POL
    TECH --> POL
    INV --> RPT[reports]
    CMP --> RPT
    TECH --> RPT
    CLM --> RPT
    CLM --> HR[hr - later]
    subgraph shared services
      POL
      AUDIT[audit]
      NOTIF[notifications]
      EVT[event bus]
      STOR[storage]
      INTG[integrations]
    end
    CMP & INV & CLM & AMC & VIS --> AUDIT
    CMP & VIS & CLM & AMC --> NOTIF
    INV & AMC & CLM --> INTG
```

## 6. Shared services (detail)
- **RBAC/policy engine** — resolves `can(user, action, resource, scope)`; used by middleware and services. ([03](03-user-access-architecture.md))
- **Business-policy config registry** — versioned, effective-dated policies (SLA, SSI matrix, delay/performance thresholds, reopen window, company codes, tax rates). Read by services; edited in Admin. Keeps unconfirmed values out of code.
- **Audit logger** — append-only; captures actor, action, entity, before/after, scope, timestamp. ([06](06-security-and-audit-architecture.md))
- **Notification dispatcher** — channel-agnostic (in-app, SMS, email, push, OTP) via adapters.
- **Event bus** — in-process pub/sub for decoupled reactions; synchronous handlers initially.
- **Storage abstraction** — upload/fetch with signed access; metadata in DB, bytes in storage.

## 7. Why this shape (and what we avoided)
- **Modular monolith** → one deploy, simple ops, clear domain seams; no microservice tax.
- **Repository isolation + events** → modules stay decoupled and testable without a broker.
- **Policy registry** → the many ❓ business values become config, so architecture doesn't block on them.
- **Avoided:** Docker/Redis/microservices/GraphQL/native app — none are needed for the initial scope.
