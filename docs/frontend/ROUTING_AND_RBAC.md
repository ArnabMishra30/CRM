# Routing & RBAC

> Written for: engineers extending SOMS navigation and access control.

## Routes

| Path | Access (any-of) | Notes |
|---|---|---|
| `/` | — | Redirects to `/dashboard`. |
| `/login` | public | Login; redirects to `/dashboard` (or `?next=`) if already signed in. |
| `/dashboard` | authenticated | Dashboard for the active experience. |
| `/complaints` · `/complaints/new` · `/complaints/[id]` | `complaint:read` (`:write` to create) | List + filters, create form, detail (7 tabs) + lifecycle action bar. |
| `/customers` · `/customers/[id]` | `customer:read` (`:write`/`:merge`) | List, create/edit (live dupe check), detail tabs, merge. |
| `/technicians` · `/technicians/[id]` | `technician:read` (`:write`/`:manage`) | List, detail (skills, attendance, signals). |
| `/jobs` · `/jobs/[id]` | `complaint:work` | Mobile-first technician field workflow. |
| `/inventory` | `inventory:read` (`:write`/`:issue`/`:adjust`) | Parts, balances, movements, stock ops, reconciliation. |
| `/amc` · `/amc/[id]` | `amc:read` (`:write`) | Contracts (status ≠ payment), sell/transition/pay/renew, leads/orders. |
| `/claims` · `/claims/[id]` | `claim:read` / `finance:read` | List, detail, SSI/claim lifecycle. |
| `/finance` | `finance:read` (`:write`) | Proforma / invoice / credit-note / payment workbench; proforma + tax-invoice lists. |
| `/finance-config` | `finance:config:read` (`:write`/`:activate`) | Billing entities, GST configs, SSI payout matrix (versioned, validate/activate/archive). |
| `/reports` | `report:read` / `finance:read` | 5 summary reports with filters + charts. |
| `/hr` · `/hr/[id]` | `hr:read` (`hr:salary:*` for pay) | Employees, leave, leave types, payslips (sensitive). |
| `/admin` | `rbac:read` (`rbac:manage`) | Roles, permission matrix, user directory + access editor, audit-log viewer; honest integration/config notices. |
| `/403` | public | Access-denied page. |
| `*` (not found) | public | `not-found.tsx` 404 page. |
| `/api/auth/{login,session,refresh,logout}` | — | BFF route handlers (see API_INTEGRATION). |

Route groups: `(auth)` wraps the split-screen login layout; `(app)` wraps the
authenticated shell (`AuthGuard` → `AppShell`). Each module page is a thin
`'use client'` wrapper that gates on its permission with a `<RequirePermission
… fallback={<ForbiddenState/>}>` and renders a feature view from
`src/features/<module>/`. Dynamic routes read the id via `useParams()`.

## The three experiences

A signed-in user is mapped to one or more **experiences** based on their actual
backend permissions (not role names — two "managers" may differ):

| Experience | Signal permissions (any) | Label |
|---|---|---|
| `management` | `report:read`, `finance:read`, `rbac:read`, `rbac:manage`, `hr:read`, `amc:write` | Management |
| `support` | `complaint:assign/validate/parts/verify/write`, `customer:write` | Operations |
| `technician` | `complaint:work` *or* `principalType === TECHNICIAN` | Field Service |

Logic: [`src/constants/roles.ts`](../../frontend/src/constants/roles.ts)
(`resolveExperiences`, `primaryExperience`). A technician principal always lands
in Field Service. Users with more than one experience get a workspace switcher
in the shell ([`ExperienceSwitcher`](../../frontend/src/components/layout/ExperienceSwitcher.tsx));
single-experience users see a static label (no fake choice). The active
experience is held in `ExperienceProvider` and read by the dashboard page.

## Navigation

Defined in [`src/constants/navigation.ts`](../../frontend/src/constants/navigation.ts).
Each item declares the experiences it belongs to and the permission(s) that
reveal it. `buildNavigation(session, experience)` filters to only the
sections/items the user may see, grouped into sections (Overview, Service
operations, Service & contracts, Insights, Administration). Every item now
routes to a live page — there are no "Soon" placeholders for backend-supported
modules. Features the backend doesn't expose are reached inside the relevant
module as an honest `UnavailableNotice` panel, not a dead nav entry.

## Guards & the security boundary

Three layers, in order of authority:

1. **Backend authorization** — the real boundary. Every API request is checked
   for permission (`FORBIDDEN`) and record scope (`OUT_OF_SCOPE`) server-side.
   Permission/scope changes take effect on the next request (authority is loaded
   fresh per request — no re-login needed).
2. **`AuthGuard`** ([components/auth](../../frontend/src/components/auth/AuthGuard.tsx)) —
   waits for session restoration, redirects unauthenticated users to
   `/login?next=…`, and renders a 403 for a signed-in user missing an optional
   route permission (`requiredPermissions`).
3. **`middleware.ts`** — an edge gate that redirects based only on the *presence*
   of the session cookie (coarse; avoids flashing the shell to signed-out users
   and bounces signed-in users off `/login`). It never reads the token value.

> **"Hiding a frontend menu is not security."** Navigation filtering and
> `RequirePermission` are UX conveniences. Never rely on them for protection —
> the backend enforces access regardless of what the UI shows.

### Permission grammar

Mirrors the backend: `module:action` with wildcards `module:*` and `*`; a user's
permissions are the **union** across roles. Matching lives in
[`src/lib/permissions.ts`](../../frontend/src/lib/permissions.ts)
(`permissionSatisfies`, `hasPermission`, `hasAnyPermission`, `hasAllPermissions`),
surfaced via `useAuth().can / canAny / canAll` and the `<RequirePermission>`
component.

## Dashboards

[`/dashboard`](../../frontend/src/app/(app)/dashboard/page.tsx) renders by
experience:

- **Management** — complaint KPIs + status/priority breakdowns (`report:read`),
  inventory, AMC, technician panels (`report:read`), claims (`finance:read`),
  and recent complaints (`complaint:read`). Each widget is permission-aware and
  renders an honest "no access" state if the backend says `FORBIDDEN`.
- **Operations/Support** — live counts + a filterable complaint work queue
  (tabs: All / SLA breached / Critical / High) driven by real list queries.
- **Field Service/Technician** — mobile-first: assigned-jobs count + SLA-breached
  count + a job list (the backend's SELF scope returns only the technician's
  own/assigned complaints; no client-side filter is invented). Full field
  workflow is deferred to a later prompt.
