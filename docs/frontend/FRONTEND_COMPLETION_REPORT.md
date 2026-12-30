# SOMS Frontend — Completion Report (Prompt F2)

> Written for: the project owner reviewing the F2 delivery.
> Date: 2026-12-14 · Scope: complete the entire SOMS frontend against the
> backend's current API surface.

## 1. Summary

The frontend now implements **every business module the backend supports**, on
top of the approved F1 foundation (premium neumorphic design system, app shell,
BFF httpOnly-refresh auth, RBAC-aware navigation). All pages consume **real
backend APIs** through the centralized client and typed services — no mock data,
no fabricated metrics. Where a requested capability has **no backend endpoint**,
the UI shows an honest "not available" state and the gap is catalogued in §8.

**Verification (all executed, not assumed):**

| Gate | Result |
|---|---|
| `npx tsc --noEmit` | **0 errors** |
| `npm run lint` (ESLint) | **0 warnings, 0 errors** |
| `npm run build` (`next build`) | **Success — 19 app routes** compiled & prerendered |
| Live backend read endpoints | **20 / 20 return 200** with the expected shapes |
| App routes rendered authenticated (dev server) | **13 / 13 return 200** |
| Unauthenticated route protection | All module routes `307 → /login?next=…` |

## 2. Modules implemented

| Module | Routes | Highlights |
|---|---|---|
| **Dashboard** | `/dashboard` | Management / Operations / Field-service views on live data; donut charts for complaint status & priority. |
| **Complaints** | `/complaints`, `/complaints/new`, `/complaints/[id]` | List + filters (status/priority/SLA), create form (customer+branch+product), detail with 7 tabs (Overview, Customer, Assignment, Service visits, Parts, Reports, Activity) and a full **lifecycle action bar**. |
| **Customers** | `/customers`, `/customers/[id]` | List, create/edit with **live duplicate detection**, detail tabs (addresses, contacts, products, complaint history), **merge** workflow (survivor + merged, confirmation). |
| **Technicians** | `/technicians`, `/technicians/[id]` | List + standing filter, detail tabs (skills with levels, attendance by date range, signals). |
| **Jobs** (field) | `/jobs`, `/jobs/[id]` | **Mobile-first** technician workflow: accept/reject, schedule visit, GPS check-in/out, **OTP as primary proof**, photo capture, work report, parts used; verification status read-only. |
| **Inventory** | `/inventory` | Tabs: Parts, Stock balances, Movements, Reconciliation; stock ops (inward/transfer/adjust) as two-step **form → confirm**. |
| **AMC** | `/amc`, `/amc/[id]` | Contracts with **contract status and payment status kept separate**; sell / transition / record payment / renew; create lead & order. |
| **Claims** | `/claims`, `/claims/[id]` | List + filters, detail with status-history timeline, SSI/claim lifecycle (submit/resubmit/exclude/ssi-approve/ssi-reject/mark-claimed). |
| **Finance** | `/finance` | Honest workbench: generate proforma, issue invoice, look up invoice by id → revise / credit note / payment. |
| **Reports** | `/reports` | The 5 backend summary reports with filters + donut/table visualizations. |
| **HR** | `/hr`, `/hr/[id]` | Employees, leave types, apply/decide leave; **payslips & salary are sensitive** (gated `hr:salary:*`, never shown in listings). |
| **Admin / RBAC** | `/admin` | Role list + module-grouped permission matrix (save), create role, user-access (assign/revoke role + grant/revoke scope by userId); audit/integrations/config shown as honest notices. |

## 3. Lifecycle & workflow coverage

- **Complaint lifecycle** honored exactly: **Completed → Verified → Closed**.
  Manager verification acts on a submitted job report; reopening requires an
  authorized permission (`complaint:reopen`) **and a reason**; cancellation
  requires a reason. No invented "Handover" state.
- Frontend **never** sets Verified/Closed directly — those go through the
  backend's authorized report-verify / close endpoints.
- **Assignment**: assign/reassign/respond (accept/reject with reason), visit
  scheduling.
- **Technician proof**: customer **OTP is the primary** mechanism; **GPS is
  clearly labelled supporting evidence only**, never conclusive on its own.
- **Finance**: historical snapshots are never edited in place — revisions,
  credit notes and payments use their dedicated endpoints. No invented tax/SSI
  rates or company codes (tax is backend-computed).
- **Inventory**: balances are never computed or mutated client-side; the UI
  shows backend results and re-fetches after each mutation.

## 4. Role-based navigation

`src/constants/navigation.ts` groups items into sections (Overview, Service
operations, Service & contracts, Insights, Administration) and filters by the
active **experience** (management / support / technician) **and** permission.
Every item routes to a live page — **no "Soon" placeholders** remain for
backend-supported modules. Experiences are derived from real permissions
(`src/constants/roles.ts`), not hardcoded role names, and support multiple
roles/scopes per user.

## 5. API integration

- One centralized client (`src/lib/api-client.ts`, `api.get/post/patch/put/del/list`)
  with envelope unwrapping, in-memory bearer token, single-flight 401 refresh,
  timeouts and `X-Request-Id`. UI never calls `fetch` directly.
- Two backend response conventions discovered and handled centrally (see
  [API_INTEGRATION.md](API_INTEGRATION.md)): **paginated lists** nest pagination
  under `meta.pagination`; **non-paginated collections** wrap their array in a
  named key (`{ roles: [...] }`, etc.), normalized by `src/lib/unwrap.ts`.
  Both were confirmed by a live smoke test — and both were latent bugs fixed in
  F2 (pagination and several collection panels would otherwise have misbehaved).

## 6. Quality & UX

Every list has search (where the endpoint supports it), filters, sorting,
pagination, and loading / empty / error (with retry) states. Every mutation uses
`useMutation` (success toast + inline `ApiError` field errors) and consequential
actions use confirmation dialogs. Detail pages use tabs, description lists and
timelines rather than one generic table. Status enums degrade gracefully to a
neutral badge if the backend adds a new value.

## 7. Responsive design

Built mobile-first on the F1 breakpoints (390/640/768/1024/1280/1440). Structural
guarantees: the shell uses a collapsible desktop sidebar and a mobile nav drawer;
`DataTable` renders as **stacked cards below `md`** (no horizontal overflow);
forms are single-column on mobile; dialogs dock to the bottom and fit small
screens; the technician Jobs flow is designed for 360–390px with large touch
targets and a bottom action area; content is width-capped with responsive grids.

**Honest limitation:** automated **pixel-level viewport QA at 1440/1280/768/390/
360 was not executed** — no headless browser/Playwright is set up in this
environment. Responsiveness is guaranteed structurally and every route was
confirmed to render (HTTP 200) authenticated, but a visual pass across the five
widths should be done in a browser before sign-off.

## 8. Missing backend contracts (surfaced honestly, never faked)

These are features the spec mentions that the **current API does not expose**.
Each is shown in-app with an `UnavailableNotice` (not a dead link or fake data):

**Directories / lookups**
- ~~No `GET /branches` directory~~ **RESOLVED** (post-F2): a small read-only
  `/config/*` backend module now serves scope-filtered branches plus service
  categories, complaint types, product models and SLA policies. The branch
  picker is a proper dropdown for all users. See §12.
- Product-model directory now exists (`/config/product-models`); the complaint
  create form still prefers the customer's **registered** products for accuracy.
- No reason-code directory → `reasonCodeId` fields are optional; `note` carries
  the reason.
- No user directory in RBAC → user access is managed by entering a `userId`
  (assign/revoke role & scope only).

**Lists not exposed (detail/lookup only)**
- Finance: no list for proformas / tax invoices / payments / credit notes
  (lookup-by-id + generate only).
- Inventory: no list for locations, reconciliations, or part-requests.
- AMC: no list for leads or orders (create/act only).
- Complaints: no standalone list for visits or job reports (shown only if
  included on the complaint payload); no technician-scoped complaint filter
  (the technician view relies on the backend SELF scope).
- HR: leave requests are per-employee only (no cross-employee leave list).
- Technicians: no signal-history list.

**Not exposed at all**
- Audit-log read endpoint (events are recorded server-side but not readable).
- Integration / outbox status & retry (SAP / SMS / email) — shown as **pending**,
  never as a fabricated "success".
- Server-side configuration reads/edits (SLA policies, SSI payout rule versions,
  GST/tax, business settings).
- Binary/file upload (the client is JSON-only; no multipart endpoint) → the
  technician photo step records a proof **reference** (filename + timestamp) and
  states that image bytes need a file-upload endpoint.
- AMC certificate / activation / expiry-tracking / AMC-stock endpoints.

> None of the above blocks the implemented workflows; each is a clearly-labelled
> boundary of the current backend, ready to light up when the endpoint ships.

## 9. External integrations

SAP, SMS and email are **not connected to real providers**. The Admin →
Integrations panel states this plainly and never shows a fabricated successful
status. No integration is simulated.

## 10. Local run commands

```bash
# Terminal 1 — backend  →  http://localhost:4000/api/v1
cd backend && npm start

# Terminal 2 — frontend  →  http://localhost:3000
cd frontend
cp .env.example .env.local   # first time only
npm install                  # first time only
npm run dev
```

Quality gates:

```bash
cd frontend
npm run typecheck   # tsc --noEmit  → 0 errors
npm run lint        # next lint     → 0 warnings
npm run build       # next build    → 19 app routes
```

Sign in at **http://localhost:3000** with the `SEED_ADMIN_EMAIL` /
`SEED_ADMIN_PASSWORD` from `backend/.env` (the admin holds `*`, so all three
experiences and every module are visible via the workspace switcher), **or** with
the demo accounts created by `npm run db:seed:demo` (see §12 and SETUP.md).

## 11. What was deliberately not done

- ~~No mock/seeded demo data~~ **Superseded (post-F2):** on owner request a
  demo seed now populates the database — see §12. The earlier contract-only
  verification still holds; it is now **also** backed by live records.
- Minimal backend change (post-F2): one small **read-only** `/config` reference
  module was added (see §12) — the smallest change the design required to make
  complaint creation usable. No schema change, no redesign.
- Automated cross-viewport visual QA (see §7).

## 12. Post-F2 follow-up (owner review fixes)

After the owner reviewed F2, three issues were raised and fixed. Each was
verified by an executed test (20/20 checks pass in `verify-f2b.mjs`).

### 12.1 "Logged out on every refresh" — FIXED (critical)

**Root cause:** session restore (`GET /api/auth/session`) rotates the refresh
token on the backend, and the backend treats a *reused* refresh token as theft —
revoking the whole token family. React **Strict Mode** (dev) double-invokes the
`AuthProvider` mount effect, firing **two concurrent** restores with the same
cookie → first rotates, second is flagged as reuse → family revoked → logout.
Confirmed against `backend/.../auth.service.js` reuse-detection logic.

**Fix (frontend only):**
- `authService.restore()` is now **single-flight** (module-level shared promise)
  so concurrent callers collapse onto one `/api/auth/session` round-trip — the
  token rotates exactly once.
- `AuthProvider`'s mount effect is **ref-guarded** (runs once under Strict Mode).
- Confirmed structurally safe from the data-refresh path too: `AuthGuard` renders
  a "Restoring…" shell while `status==='loading'`, so no protected page fetches
  (and 401-refreshes) before restore completes.

Verified: 3 sequential restores all return 200 with rotation (the path a browser
now follows on each refresh).

### 12.2 "Forms not ready/connected" — RESOLVED

The create forms were wired, but the **branch field was unusable** for
global-scoped users: the branch picker read only from the user's scope grants,
and a GLOBAL user (admin) has none → empty dropdown, and complaint creation
*requires* `branchId`. With no branch directory endpoint, the form fell back to a
"type the branch id" box no one can fill.

**Fix:** added a read-only `/config/*` backend module (branches +
service-categories, complaint-types, product-models, sla-policies). Branches are
**scope-filtered** server-side. The frontend `useBranchOptions` + new
`config.service.ts` turn the branch field into a real dropdown for everyone.

Verified end-to-end: `POST /complaints` with a real `customerId` + `branchId`
→ **201** with a generated complaint number.

### 12.3 Demo data seeded — DONE

`backend/src/scripts/seed-demo.js` (run: `npm run db:seed:demo`) — **idempotent**,
dedicated code prefixes so it never collides with app-generated codes. Creates:
2 branches · product taxonomy + 3 models · SLA policies · 6 spare parts (2
low-stock) · 3 technicians (skills + van-stock) · 8 customers (addresses,
contacts, products) · **12 complaints across every lifecycle state** (2
SLA-breached, several assigned) · 4 AMC contracts (active/expiring/expired,
payment status independent) · 3 AMC leads. Plus demo logins per role.

**Demo accounts** (password `Demo@12345` — seeded demo accounts, not the admin):
`manager@demo.local` (Management), `support@demo.local` (Operations),
`tech1/2/3@demo.local` (Field Service). Technicians hold **SELF** scope — verified
that `tech1` sees only their 4 assigned jobs while the manager sees all.
