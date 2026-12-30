# Setup & Operations

> Written for: engineers running the SOMS backend locally or provisioning an
> environment.

## Prerequisites

- Node.js ≥ 20 (developed on v25).
- PostgreSQL 14+ (any recent 14–16).
- No other services required (no Redis, no broker).

## 1. Install

```bash
cd backend
npm install
```

`postinstall` runs `prisma generate` against `../prisma/schema.prisma`, producing
the Prisma Client the backend imports as `@prisma/client`.

## 2. Configure

```bash
cp .env.example .env
```

Fill in at least `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (the
two JWT secrets must differ and be long random strings). See
[ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md). Never commit `.env`.

## 3. Database & migration

The Prisma schema and migration live at the repo root under `prisma/`.

```bash
# From backend/ (scripts pass --schema=../prisma/schema.prisma):
npm run prisma:validate            # schema is valid
npm run prisma:migrate:deploy      # apply prisma/migrations/0001_init
```

### Migration status in this build

Both migrations have been **executed and verified against a live local
PostgreSQL 18 database** (`soms_dev`): `0001_init` (98 tables, 53 enum types,
136 FK constraints) and `0002_scope_grant_dims_uq`. `prisma validate` passes and
`prisma migrate deploy` applied both cleanly. The migration was run by the
**owner/migrator role** (`postgres`); the application connects as a **non-owner
role** (`soms_app`) so the append-only REVOKEs below actually bite.

The `0001` tail contains **PostgreSQL-only constraints** that Prisma cannot
express (see `docs/database-design/08-indexes-constraints-and-integrity.md §8`),
all present and verified in the live DB:

- `stock_balances_nobin_uq` — partial unique for the NULL-bin case.
- `tax_invoices_active_pi_uq` — one active (ISSUED) invoice per proforma.
- `otp_pending_uq` — one PENDING OTP per (visit, purpose).
- `payout_rule_dims_uq` — COALESCE expression unique guarding nullable payout
  dimensions.
- `scope_grants_dims_uq` (**migration `0002`**) — COALESCE expression unique so a
  scope grant with NULL dimensions (GLOBAL, branch-only, dealer-only) is deduped;
  Prisma's plain `@@unique` could not enforce this because PostgreSQL treats
  NULLs as distinct.

All identifiers are quoted camelCase to match Prisma's generated columns.

#### Exact local provisioning performed (reproducible)

```bash
# 1) As the superuser/owner (postgres): create the app role and the database.
psql -U postgres -d postgres <<'SQL'
CREATE ROLE soms_app LOGIN PASSWORD '***';     -- secret via env, never committed
SELECT 'CREATE DATABASE soms_dev OWNER postgres'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname='soms_dev')\gexec
GRANT CONNECT ON DATABASE soms_dev TO soms_app;
SQL

# 2) Run migrations as the OWNER (DATABASE_URL points at postgres@soms_dev).
DATABASE_URL='postgresql://postgres:***@localhost:5432/soms_dev?schema=public' \
  npx prisma migrate deploy --schema=../prisma/schema.prisma

# 3) As postgres on soms_dev: grant runtime privileges, then revoke ledger writes.
psql -U postgres -d soms_dev <<'SQL'
GRANT USAGE ON SCHEMA public TO soms_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO soms_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO soms_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO soms_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO soms_app;
\i ../prisma/sql/revoke-ledger-writes.sql
SQL

# 4) The app's .env DATABASE_URL then points at soms_app@soms_dev (non-owner).
```

Verified afterwards: `soms_app` has INSERT but **not** UPDATE/DELETE on
`audit_logs`, `stock_movements`, `tax_invoices` (and the other ledgers), while
retaining full DML on ordinary tables such as `complaints`.

### Append-only enforcement (run AFTER creating the app role)

The `REVOKE UPDATE, DELETE` statements that make the ledgers and financial spine
immutable are **sequenced to a separate script** so the migration never aborts on
a missing role:

```bash
# 1) create a NON-OWNER application role and grant it normal CRUD + sequence usage
# 2) then:
psql "$DATABASE_URL" -f ../prisma/sql/revoke-ledger-writes.sql
```

See the header of `prisma/sql/revoke-ledger-writes.sql` for the exact GRANTs the
app role needs first. If the app connects as the database owner, the REVOKEs do
not apply to it and immutability is enforced only in the application layer — use a
dedicated non-owner role in production.

### Local throwaway database (optional)

```bash
createdb soms_dev
export DATABASE_URL="postgresql://localhost:5432/soms_dev?schema=public"
npm run prisma:migrate:deploy
```

## 4. Seed

```bash
npm run db:seed
```

Idempotent. Seeds the permission catalogue, the five **role templates** (admin,
manager, support, dealer, technician — editable, not hardcoded), the number
sequences, and an optional bootstrap admin from `SEED_ADMIN_EMAIL` /
`SEED_ADMIN_PASSWORD` (created with `mustResetPwd=true`). Change that password on
first login.

## 5. Run

```bash
npm start          # production-style
npm run dev        # watch mode
```

Listens on `PORT` (default 4000); API is under `/api/v1`. Health:
`GET /api/v1/health` (liveness), `GET /api/v1/ready` (checks the database).
Graceful shutdown on SIGINT/SIGTERM drains jobs, closes the server and
disconnects Prisma.

## 6. Test

```bash
npm test                               # unit + api tests (no DB needed)
TEST_DATABASE_URL=postgresql://localhost:5432/soms_test npm test   # + integration
```

Unit and API tests run with no database. Integration flows self-skip unless
`TEST_DATABASE_URL` points at a **disposable** database (never production). To run
them, migrate that database first (`TEST_DATABASE_URL=... npm run
prisma:migrate:deploy`).
