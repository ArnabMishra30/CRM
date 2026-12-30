# 06 — Frontend Completeness Audit

> Every authenticated route under `frontend/src/app/(app)/` inspected for: real API wiring, permission gating, states (loading/empty/error), and honesty (no mock data, no dead buttons, no fake exports/integrations). Evidence `frontend/src/...:line`. This complements the live route-render checks in doc 07.

## 1. Shared infrastructure (how gating & data actually flow)
- **Auth boundary**: `app/(app)/layout.tsx:7` wraps the area in `<AuthGuard>` (logged-in only). Per-route permission gating is per-page via `<RequirePermission anyOf={[...]} fallback={<ForbiddenState/>}>` (RequirePermission.tsx:17-20, uses `useAuth().canAny`).
- **API client** `lib/api-client.ts`: real `fetch`, bearer token, envelope unwrap, `api.list` unwraps `meta.pagination` (185-219). **No mock/stub layer anywhere.**
- **Mutations** via `useMutation` (hooks/useMutation.ts:27-66): real service call + toast + inline ApiError + loading.
- **Lists** via `useListController`→`useApiResource`→`ResourceList`→`DataTable`, which renders **loading, error+retry, and empty** centrally (ResourceList.tsx:85-92) — so every list route inherits those three states.

## 2. Route-by-route (20 routes)

| Route | Perm gate | Real service calls | Forms wired | States | Honest notices |
|---|---|---|---|---|---|
| `/dashboard` | experience-switched | reports/* summaries; complaints.list | read-only widgets | load/err/empty | — |
| `/complaints` | complaint:read | complaints.list | search/filter | DataTable | — |
| `/complaints/new` | complaint:write | complaints.create + pickers | ✔ create→push detail | loading+field errors | — |
| `/complaints/[id]` | complaint:read | get/history/assignments/parts; approve/reject part; verify/reject report | action modal | load/err/empty | visits-not-listed; no-job-reports |
| `/customers` | customer:read | customers.list | via modal | DataTable | — |
| `/customers/[id]` | customer:read | get; complaints.list; create/update; **merge** | ✔ (merge gated `customer:merge`) | load/err/empty | — |
| `/technicians` | technician:read | technicians.list | create modal | DataTable | — |
| `/technicians/[id]` | technician:read | get/skills/attendance; assign/remove skill; attendance; signal | ✔ | load/err/empty | signals restricted; signal history; assigned-jobs history |
| `/jobs` | complaint:work | complaints.list (client tabs) | — | load/err/empty | — |
| `/jobs/[id]` | complaint:work | **all real**: accept/reject/schedule/checkIn/checkOut/OTP×3/GPS/photo-meta/report/part | ✔ sticky primary | load/err | photo-bytes-not-uploaded |
| `/inventory` | inventory:read | parts/balances/movements; inward/transfer/adjust; createPart | ✔ modals (gated write/issue/adjust) | DataTable+load/err | reconciliation restricted; no recon history list |
| `/amc` | amc:read | amc.listContracts; sell; lead/order | ✔ modals | DataTable | — |
| `/amc/[id]` | amc:read | getContract; plans; transition/pay/renew | ✔ (gated amc:write) | load/err/empty | — |
| `/claims` | claim:read, finance:read | claims.list; createEligible | ✔ | load/err | — |
| `/claims/[id]` | claim:read, finance:read | claims.get; submit/resubmit/ssi/exclude/markClaimed | ✔ (status+perm gated) | load/err | — |
| `/finance` | finance:read | generateProforma/issueInvoice/revise/creditNote/payment; getInvoice | ✔ 4 forms (gated finance:write) | load/err | invoices looked up by id (no list endpoints) |
| `/hr` | hr:read | listEmployees; create/update; leaveTypes; payslips | ✔ modals | DataTable+load/err | payroll restricted (hr:salary:read) |
| `/hr/[id]` | hr:read | getEmployee/leave/salary; decide/apply leave; createSalary | ✔ (salary gated hr:salary:write) | load/err/empty | — |
| `/admin` | rbac:read | roles/permissions/createRole/setPermissions; assign/remove role; grant/revoke scope | ✔ (gated rbac:manage) | load/err/empty | **3 tabs are notices**: audit, integrations, config; + no user-directory |
| `/reports` | report:read, finance:read | 5 report summaries | filter bar (read) | load/err per tab | — |

## 3. Honesty checks (the point of this audit)

**Placeholder/static-only pages: NONE.** Every route renders a view that calls a real service.

**Dead/no-op buttons: NONE.** Every `<Button>` is wired to a `useMutation.run()`, `router.push`, or a modal-open whose submit calls a real mutation (verified incl. `JobDetailView.tsx:96-195`).

**Mock/hardcoded data rendered as real: NONE.** Grep for `TODO|FIXME|mock|dummy|fake|coming soon|not implemented` found only the self-describing `UnavailableNotice.tsx` comment and the `api-client.ts` "never a hardcoded hostname" comment. The literal arrays present are **select/filter enum option lists** (statuses, priorities, conditions, movement types), not data tables.

**Fake exports / fake integration success: NONE.** No client-side export fabrication; SAP/SMS/email shown as pending.

### The 14 honest `UnavailableNotice` panels (each names the missing backend contract)
1. admin → audit log viewer (needs `GET /audit`)
2. admin → integration status (needs `GET /integrations/status` + outbox/retry)
3. admin → configuration reads (needs config GET endpoints)
4. admin → user access (no user-directory endpoint; enter user id manually)
5. complaint detail → visits not listed separately (no `GET` visits list)
6. complaint detail → no job reports exposed
7. finance → invoices/payments looked up by id (no list endpoints for proformas/invoices/payments/credit-notes)
8. hr payslips → restricted (permission gate `hr:salary:read`)
9. inventory reconciliation → restricted (permission gate `inventory:adjust`)
10. inventory → no reconciliation history list (needs `GET /inventory/reconciliations`,`/locations`,`/part-requests`)
11. jobs detail → photo bytes not uploaded (no file-upload endpoint)
12. technician detail → signals restricted (permission gate `technician:manage`)
13. technician detail → signal history not listed (needs `GET /technicians/:id/signals`)
14. technician detail → assigned-job history unavailable (needs technicianId filter on `GET /complaints`)

Items 8, 9, 12 are **permission gates** (not gaps). Items 1-7, 10, 11, 13, 14 are **genuine missing backend read/upload endpoints** — a consistent, honest pattern: the UI never pretends a capability exists.

## 4. Navigation
`constants/navigation.ts` — every nav item resolves to an implemented route; none is a disabled "Soon"/placeholder (the `available:false` branch at :27 is unused). Visibility filtered by experience + `hasAnyPermission` (:76-85). The F1 "Soon" placeholders are **gone**.

## 5. RBAC reflection in UI (live-aligned)
Buttons/menus gate on `can()`/`canAny()` (37 call sites). Live TEST09 confirmed the backend enforces the same gates the UI hides (defense-in-depth): a hidden button is also a 403 at the API.

## 6. Responsiveness — status (honest)
The build uses mobile card tables, single-column forms, a mobile nav drawer, and a mobile-first `/jobs` view. **However, cross-viewport *visual* QA at 1440/1280/768/390/360 was NOT executed** — no headless browser is configured in this environment. Every route **renders 200** server-side (doc 07), but pixel/overflow/touch-target verification at the five widths remains outstanding and is the top item in the roadmap's "before sign-off" list.

## 7. Verdict
The frontend is **honest and fully wired**: it exposes essentially 100% of the *exposed* backend surface with real calls, correct permission gating, and complete loading/empty/error states, and it **never fabricates** data, exports, or integration success. Its completeness ceiling is set by backend gaps (flagged by the 14 notices), no file upload, and no printing — plus the outstanding visual responsive QA.
