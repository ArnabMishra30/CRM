# SOMS Frontend

> Written for: frontend engineers working on the SOMS web application.

The web client for the **Service Operations Management System** — a generic
service-operations portal (complaints, technicians, inventory, AMC, claims)
built on top of the SOMS backend API.

As of **Prompt F2** the frontend is feature-complete against the backend's
current API surface: the design system and application shell (F1) plus every
supported business module — Complaints, Customers, Technicians, the mobile-first
technician field workflow (Jobs), Inventory, AMC, Claims, Finance, Reports, HR
and Administration/RBAC — all wired to real endpoints, permission-gated, and
responsive. Capabilities the backend does not yet expose (branch/user
directories, audit-log feed, integration/outbox status, server-side config,
invoice/visit/report lists) are shown with honest "not available" states rather
than fabricated data — see the [completion report](FRONTEND_COMPLETION_REPORT.md).

## Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript (strict) |
| UI | React 18, Tailwind CSS 3 |
| Icons | lucide-react |
| Styling model | Premium neumorphism + enterprise dashboard, token-driven |
| Data | REST against the SOMS backend (`/api/v1`) |
| Auth | BFF proxy (Next route handlers) + in-memory access token |

No Docker, no Redis, no backend changes. The backend is the **source of truth**
for every endpoint, payload, permission and auth behavior — see
[../backend/FRONTEND_INTEGRATION.md](../backend/FRONTEND_INTEGRATION.md).

## Project layout

```
frontend/
  src/
    app/                 App Router: routes, layouts, BFF auth route handlers
      (auth)/login       Login experience
      (app)/             Authenticated shell + every module route:
        dashboard          Role dashboards
        complaints[/new,/[id]]   Complaints list / create / detail
        customers[/[id]]   Customers list / detail (+ merge)
        technicians[/[id]] Technicians list / detail
        jobs[/[id]]        Technician field workflow (mobile-first)
        inventory          Parts / balances / movements / reconciliation
        amc[/[id]]         AMC contracts list / detail
        claims[/[id]]      Claims list / detail
        finance            Proforma / invoice / payment workbench
        reports            5 summary reports + charts
        hr[/[id]]          Employees / leave / payslips (sensitive)
        admin              Roles, permissions, user access, audit/integrations
      api/auth/*         BFF: login / session / refresh / logout
      403, not-found     Polished error pages
    components/
      ui/                Design-system components (Button, Input, DataTable, …)
      layout/            Shell + DetailShell, PageHeader, Sidebar, MobileNav
      auth/              AuthProvider, AuthGuard, RequirePermission
      data/              ResourceList (search/filter/sort/paginate scaffold)
      forms/             FormModal, EntitySelect (async entity picker)
      common/            DescriptionList, Timeline, UnavailableNotice
      charts/            DonutChart (dependency-free SVG)
      feedback/          Full-page message (403/404)
    features/
      auth/ dashboard/ complaints/ customers/ technicians/ jobs/
      inventory/ amc/ claims/ finance/ reports/ hr/ admin/ shared/
    hooks/               useAuth, useToast, useMediaQuery, useApiResource,
                         useListController, useMutation, useDebouncedValue
    lib/                 api-client, token-store, permissions, format, unwrap, env, cn
    services/            auth, reports, complaints, customers, technicians,
                         inventory, amc, claims, hr, rbac API wrappers
    constants/           navigation, roles → experiences
    types/               api, auth, domain
    styles/              globals.css (design tokens)
    middleware.ts        Edge route gate (coarse)
```

## Documentation

- [SETUP.md](SETUP.md) — install, environment, running frontend + backend.
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) — tokens, components, accessibility.
- [ROUTING_AND_RBAC.md](ROUTING_AND_RBAC.md) — routes, experiences, guards, nav.
- [API_INTEGRATION.md](API_INTEGRATION.md) — API client, BFF auth, token security.

## Status (end of Prompt F2)

Implemented: everything from F1 plus all supported business modules (Complaints,
Customers, Technicians, Jobs, Inventory, AMC, Claims, Finance, Reports, HR,
Admin/RBAC) on real APIs, with list/detail/create/edit, lifecycle workflows,
permission-gated actions, charts, and responsive layouts. Verified: `tsc` (0
errors), ESLint (0 warnings), `next build` (19 app routes) all clean; 20/20
backend read endpoints return 200 with the expected shapes; and all 13 app
routes render 200 authenticated against the running backend. Full breakdown,
including the catalogued missing backend contracts, is in
[FRONTEND_COMPLETION_REPORT.md](FRONTEND_COMPLETION_REPORT.md).

**Phase 1 (operational readiness)** added financial-configuration admin UI
(`/finance-config`), persistent secured evidence upload, Phase-1 read APIs, a
notification bell, and a safe demo seed — with dashboards on real data. See
[`../phase-1-completion/`](../phase-1-completion/IMPLEMENTATION_SUMMARY.md).
