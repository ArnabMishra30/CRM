# SOMS Backend

Service Operations Management System — backend API. A **modular monolith** in
**pure JavaScript (ESM)** on **Node.js + Express**, with **PostgreSQL** via
**Prisma**, **Zod** validation and **JWT** auth. No TypeScript, no microservices,
no message broker, no Redis — reliability comes from the database (transactional
outbox) and in-process jobs.

> Written for: engineers joining the SOMS backend. For the data model see
> `docs/database-design/`; for product workflows see `docs/workflow-spec/`.

## Architecture

```
HTTP → middlewares → routes → controller → service → repository → Prisma → PostgreSQL
                                   │            │
                                   │            └── business rules, transactions, audit, outbox
                                   └── parse validated input, shape the response envelope
```

- **Controllers** are thin: they read already-validated input and call a service.
- **Services** hold all business rules, own transactions, write the audit log and
  enqueue outbox events. Scope (record-level access) is enforced here.
- **Repositories** are the only code that talks to Prisma. Every method accepts an
  optional transaction client so a service can compose them atomically.
- **Lifecycle** modules express state machines as data (one source of truth).

No controller touches Prisma; no route file holds logic; no business rule reads a
hardcoded tax/payout/company value — those are configuration (DB) only.

## Directory map

```
backend/
  src/
    config/        env loading + validation (Zod), grouped config
    database/      Prisma client singleton (connect/disconnect/ping)
    lib/           errors, apiResponse, logger, jwt, password (scrypt), audit,
                   numbering, money (Decimal), scope, pagination, asyncHandler
    middlewares/   requestContext, httpLogger, security (helmet/cors), rateLimit,
                   validate, authenticate, authorize, notFound, errorHandler
    modules/
      auth/        login, refresh rotation, logout, password reset, sessions
      rbac/        roles, permissions, scope grants, auth-context builder
      customer/    customers, addresses/contacts/products, duplicates, MERGE
      complaint/   complaint lifecycle, assignment, visit+OTP, job report,
                   part request, escalation, SLA sweep job
      inventory/   append-only stock ledger, balances, reconciliation, parts
      amc/         plans, leads, orders (status≠payment), slab stock, contracts
      claim/       claim eligibility/decisions, proforma, tax invoice revisions,
                   credit notes, payments
      technician/  technicians, skills, attendance, performance/standing
      report/      read-only cross-domain aggregates
      hr/          employees, leave, sensitive salary/payslip (gated)
    events/        transactional outbox (enqueue + drain)
    integrations/  dispatcher + SAP stub (not live)
    jobs/          in-process scheduler (outbox drain + SLA sweep)
    routes/        /api/v1 router + health/readiness
    scripts/       seed.js (permissions, role templates, sequences, admin)
  tests/
    unit/          pure-logic tests (no DB)
    api/           supertest against the app (no DB)
    integration/   DB-backed flows (self-skip without TEST_DATABASE_URL)
```

## Quick start

See [SETUP.md](./SETUP.md). In short:

```bash
cd backend
npm install
cp .env.example .env            # fill in secrets + DATABASE_URL
npm run prisma:generate
npm run prisma:migrate:deploy   # applies prisma/migrations (needs PostgreSQL)
psql "$DATABASE_URL" -f ../prisma/sql/revoke-ledger-writes.sql   # after app role exists
npm run db:seed
npm start
npm test
```

## Companion docs

- [SETUP.md](./SETUP.md) — install, database, migration, seed, run, test.
- [API_OVERVIEW.md](./API_OVERVIEW.md) — conventions + endpoint inventory.
- [AUTHENTICATION.md](./AUTHENTICATION.md) — tokens, rotation, reset, lockout.
- [RBAC_AND_SCOPES.md](./RBAC_AND_SCOPES.md) — permissions, roles, scopes.
- [ERROR_HANDLING.md](./ERROR_HANDLING.md) — envelope + error codes.
- [INTEGRATIONS.md](./INTEGRATIONS.md) — outbox, SAP stub, notifications, jobs.
- [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) — every variable.
