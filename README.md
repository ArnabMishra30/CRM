# SOMS — Service Operations Management System

A generic field-service / service-operations CRM: customer complaints and jobs,
a guided technician workflow (reach → work → bill → approval → payment → feedback
→ close), product & spare-part sales with GST invoicing, AMC contracts, finance,
inventory, technician commission and monthly payroll.

**Stack:** Next.js (TypeScript) frontend · Express.js (ESM, JavaScript) backend ·
PostgreSQL + Prisma · modular-monolith backend (controller → service → repository).

---

## Repository layout

This is a single repository (monorepo):

```
.
├── backend/      Express API (REST, JWT auth, RBAC)
├── frontend/     Next.js app (App Router)
├── prisma/       schema.prisma + migrations + sql   ← shared by the backend
├── docs/         design & completion docs
└── package.json  Prisma lives at the root and is shared
```

The backend scripts reference the root schema (`../prisma/schema.prisma`), so the
`prisma/` folder and the backend are one deployable unit.

---

## Prerequisites

- Node.js **>= 20**
- PostgreSQL **>= 14** (a database for the app, and ideally a separate one for tests)

---

## Setup

```bash
# 1. Install dependencies (root holds Prisma; install in each package)
npm install                 # root (Prisma CLI + client)
cd backend && npm install   # runs prisma generate via postinstall
cd ../frontend && npm install

# 2. Configure environment (copy the examples and fill in real values)
cp backend/.env.example  backend/.env
cp frontend/.env.example frontend/.env.local
#   backend/.env       → DATABASE_URL, JWT secrets, ports, CORS origins, …
#   frontend/.env.local → the API base URL, session cookie settings, …

# 3. Create the schema (apply migrations) and seed demo data
cd backend
npm run prisma:migrate:deploy
npm run db:seed          # base data
npm run db:seed:demo     # demo customers / jobs / sales (optional)
```

> Environment values are **never** committed. Only `*.env.example` (variable names,
> no secrets) is tracked. See those files for the full list of required variables.

---

## Running (development)

```bash
# Backend  (default API on the port set in backend/.env)
cd backend && npm run dev

# Frontend (Next.js dev server)
cd frontend && npm run dev
```

Point `frontend/.env.local`'s API base URL at the backend, and make sure the
backend's CORS origins allow the frontend's URL.

## Build & run (production)

```bash
cd backend  && npm start                 # API
cd frontend && npm run build && npm start # Next.js
```

---

## Tests

```bash
cd backend && npm test        # Vitest (unit + DB-backed integration)
```

Integration tests need a disposable test database via `TEST_DATABASE_URL`
(and `TEST_OWNER_DATABASE_URL` for migration-owning tests). They self-skip when
no test database is configured.

Frontend checks:

```bash
cd frontend && npm run typecheck && npm run lint
```
