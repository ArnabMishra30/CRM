# Frontend Setup & Running

> Written for: frontend engineers running SOMS locally.

## Prerequisites

- Node.js ≥ 18.18 (developed/verified on Node 25, npm 11).
- The SOMS **backend** running and reachable (default `http://localhost:4000`).
  See [../backend/SETUP.md](../backend/SETUP.md). The backend needs PostgreSQL.

## Install

```bash
cd frontend
npm install
```

## Environment

Copy the example and adjust if needed:

```bash
cp .env.example .env.local
```

| Variable | Purpose | Local default |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Browser → backend base URL (with `/api/v1`) | `http://localhost:4000/api/v1` |
| `API_BASE_URL` | Server (BFF route handlers) → backend base URL | `http://localhost:4000/api/v1` |
| `SESSION_COOKIE_NAME` | httpOnly refresh-token cookie name | `soms_session` |
| `SESSION_COOKIE_SECURE` | Mark the cookie `Secure` (set `true` on HTTPS) | *(empty)* |
| `NEXT_PUBLIC_API_TIMEOUT_MS` | API request timeout | `20000` |

Notes:

- **Never** put the database password or any backend secret in this project.
  The frontend only ever talks to the HTTP API.
- `.env.local` is git-ignored. Do not commit real credentials or real hostnames.
- The backend's default `CORS_ORIGINS` allows `http://localhost:3000`, so the
  browser's direct data calls are permitted in local dev.

## Run frontend + backend together

Two terminals:

```bash
# Terminal 1 — backend (from repo root)
cd backend
npm start                 # serves http://localhost:4000/api/v1

# Terminal 2 — frontend
cd frontend
npm run dev               # serves http://localhost:3000
```

Open <http://localhost:3000> → you'll be redirected to `/login`.

> First login: the backend's bootstrap admin (if seeded via `SEED_ADMIN_*`) is
> created with `mustResetPwd=true`; completing that reset flow is a later-prompt
> feature. Use a fully-activated operational account to reach a dashboard.

## Demo data (recommended for exploring the UI)

A demo seed populates a realistic, explorable dataset and ready-to-use login
accounts for each experience. It is **idempotent** (safe to re-run) and uses
dedicated code prefixes so it never collides with records the app generates.

```bash
# from repo root
cd backend
npm run db:seed        # base: permissions, role templates, sequences, admin (first time)
npm run db:seed:demo   # demo: branches, products, customers, complaints, AMC, parts…
```

What it creates: **2 branches**, product taxonomy + 3 models, SLA policies,
**6 spare parts** (2 intentionally low-stock), **3 technicians** (with skills +
van-stock locations), **8 customers** (with addresses/contacts/products),
**12 complaints** spanning every lifecycle state (2 SLA-breached, several
assigned to technicians), **4 AMC contracts** (active / expiring / expired, with
independent payment status) and **3 AMC leads**.

Demo login accounts (all share one password — these are seeded demo accounts,
not the protected admin):

| Role | Email | Experience |
|---|---|---|
| Manager | `manager@demo.local` | Management (global scope) |
| Support | `support@demo.local` | Operations (global scope) |
| Technician | `tech1@demo.local` | Field Service (self scope → only own jobs) |
| Technician | `tech2@demo.local` | Field Service |
| Technician | `tech3@demo.local` | Field Service |

Password for all demo accounts: **`Demo@12345`**

The admin from `backend/.env` (`SEED_ADMIN_*`) holds `*` and sees everything.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server (http://localhost:3000). |
| `npm run build` | Production build (also type-checks and lints). |
| `npm run start` | Serve the production build. |
| `npm run lint` | ESLint (next/core-web-vitals + typescript). |
| `npm run typecheck` | `tsc --noEmit`. |

## Production build

```bash
npm run build && npm run start
```

Set `SESSION_COOKIE_SECURE=true` and HTTPS-terminated hosting in production so
the session cookie is only sent over TLS.
