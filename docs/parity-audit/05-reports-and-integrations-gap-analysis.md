# 05 — Reports & Integrations Gap Analysis

> The eight HSP reports (`docs/reference-audit/08-reports-and-analytics.md`, checklist #34) compared individually, then integrations (#37-40, `docs/reference-audit/09-integrations-and-notifications.md`). Evidence `path:line`; live from doc 07.

## A. The 8 HSP reports — one-by-one

SOMS exposes **5 read-only aggregate** endpoints (all `authenticate`, scope-filtered, **no pagination** — they are summaries): `report.service.js` complaintSummary:17, claimSummary:41, inventorySummary:59, technicianPerformance:70, amcSummary:78.

| # | HSP report | SOMS endpoint | Class | Gap |
|---|---|---|---|---|
| 1 | **Complaint Report** (row-level, rich filters) | `GET /reports/complaints/summary` | **PARTIAL** | Aggregate counts byStatus/byPriority + total/open/slaBreached only — **not a row-level listing**; the complaint **list** (`GET /complaints`) covers rows but isn't the report with export |
| 2 | **Complaint Part-Used** | — | **MISSING** | no part-consumption report endpoint |
| 3 | **Engineer Attendance** | — | **MISSING** | `/reports/technicians/performance` groups by `standing` (:74), **not attendance**; attendance data exists (technician attendance endpoints) but no report |
| 4 | **Engineer Issue / RGP** | — | **MISSING** | no parts-issued / returnable-gate-pass report |
| 5 | **Inward** | — | **MISSING** | `/reports/inventory/summary` is balance-by-condition (:59-68), **not** an inward/GRN document report |
| 6 | **MSL Request** | — | **MISSING** | no min-stock-level report (no PO/MSL module) |
| 7 | **Part Pending** | — | **MISSING** | no pending-parts report (part-request data exists, not reported) |
| 8 | **Transaction** | — | **MISSING** | closest is `/reports/claims/summary` (payout aggregate :41) but it is not a transaction ledger report |

**Extra SOMS reports (not in HSP's 8):** `/reports/technicians/performance`, `/reports/amc/summary`.

**#34a Rich filters:** HSP offers date-by (Open/Close/TAT), Zone, Location, Status, Warranty, Brand, Group, Category, Company. SOMS report filters = branch, from/to date, year/month, locationId only (report.validators.js:5-19). → **PARTIAL**.

**Export:** none of the SOMS reports export (CSV/PDF). The frontend does **not** fake exports (confirmed — no export buttons wired to client-side fabrication).

### Live reconciliation — TEST11 (PASS)
`GET /reports/complaints/summary` returned `total=17`, exactly matching `GET /complaints` `meta.pagination.total=17`; `byStatus` summed consistently (CLOSED:3, VERIFIED:1, PARTS_PENDING:2, COMPLETED:1, IN_PROGRESS:1, ASSIGNED:1, ACCEPTED:2, CANCELLED:1, VALIDATED:1, PENDING:4 = 17). The aggregate is **accurate against the underlying rows** — the gap is report *breadth/format*, not correctness.

### Reports verdict
**1 of 8** HSP reports partially present (Complaint, as an aggregate), **7 of 8 MISSING**, filter set thin, no export. This is one of the two largest parity gaps. Classification for #34 overall: **PARTIAL**.

## B. Integrations

Files: `integrations/dispatcher.js`, `integrations/sap/sapClient.js`, `events/outbox.js`, `jobs/scheduler.js`.

| # | Integration | HSP | SOMS state | Class | Evidence |
|---|---|---|---|---|---|
| 37 | **SAP** sync | live | **Stub that THROWS** `DependencyUnavailableError` when `SAP_MODE!=='live'`; live path is `TODO`; **never fabricates** a response; not enqueued by amc/claim | **MISSING** (adapter seam only) | sapClient.js:17-47; dispatcher.js:40-41 |
| 38 | **WhatsApp** bot logging | live | complaint `source=WHATSAPP` field only; no inbound webhook/bot | **MISSING** | complaint.validators.js:22 |
| 39 | **IVR** logging | live | `source=IVR` field only | **MISSING** | — |
| 40 | **Payment gateway** (AMC online) | 🟡 in HSP | payment-status fields only; no gateway | **MISSING** | amc payment endpoints |
| — | **SMS** | — | **Stub that THROWS**; OTP **does** enqueue `notification.sms` (visit.service.js:204) → fails in outbox retry, never fabricates delivery | adapter-no-provider | dispatcher.js:32-34 |
| — | **Email** | — | **Stub that THROWS**; handler exists, **no producer** enqueues email | stub | dispatcher.js:35-37 |
| — | **In-app notification** | — | **REAL** — writes a Notification row (dispatcher.js:23-29); producer e.g. jobReport.service.js:109. **But no read/list endpoint** exposed | PARTIAL (write-only) | schema:2191-2209 |

### Outbox / reliability (ENHANCED beyond HSP visibility)
- **Retry with backoff**: `drainOutbox` → DISPATCHED on real delivery; on failure attempts++ then FAILED at maxAttempts(10), else re-PENDING with exponential backoff (BASE 30s × 2^(n-1), cap 1h) — outbox.js:48-91,17-18.
- **Idempotency/dedupe**: enqueue inside originating tx; `dedupeKey @unique` (schema:2260); duplicate swallowed on P2002 (outbox.js:30-36). At-least-once; consumers must be idempotent.
- **Scheduler**: in-process, outbox-drain + sla-sweep only (scheduler.js:46-47). No AMC-expiry/claims job.

### Live finding — TEST12 (PASS, code + async)
No synchronous endpoint invokes SAP, so a live SAP call can't be triggered from the API; the **OTP path proves the principle** — OTP generation **succeeds and returns the dev code while the SMS provider is a throwing stub**, i.e. the API does **not** block on the unavailable provider and does **not** fabricate delivery; the SMS event sits in the outbox for retry. SAP/SMS/email all raise `DependencyUnavailableError`; **no fabricated success anywhere**. The admin UI shows an honest *"Integration status pending real providers"* panel (AdminView.tsx:38).

### Integration read-surface gaps
- No `GET /integrations/status` / outbox viewer / retry action (admin notice flags it).
- No notification list endpoint (rows written, not readable via API).

## C. Verdict
**Reports and integrations are the two weakest parity areas.** Integrations are architecturally **correct** (clean adapter seam, outbox with idempotency+backoff, zero fabrication) but have **no live providers** and **no status/read surface**. Reports are **accurate where present** but cover only 1 of HSP's 8, with thin filters and no export.
