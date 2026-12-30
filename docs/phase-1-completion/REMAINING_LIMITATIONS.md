# Remaining Limitations — after Phase 1

These are the honest gaps that remain. None are disguised as working features; where a capability
is missing, the UI shows an explicit disabled/unavailable state rather than a fake "Soon" badge or
fabricated data.

## Verification gaps
- **Cross-viewport visual QA not performed** — no headless browser in this environment. Layouts
  are built responsive and all routes build/render, but a visual pass at 1440/1280/768/390/360 is
  still needed. See `RESPONSIVE_QA.md`.
- **DB-integration flow tests gated** — 46 vitest flows require a disposable `TEST_DATABASE_URL`;
  not run here to avoid mutating dev/demo data.

## External integrations (adapters only — no provider connected)
- **Cloud object storage (S3, etc.)** — the storage port exists and is replaceable, but only the
  local on-disk adapter is wired. Not claimed as connected.
- **SAP / SMS / email / WhatsApp / IVR** — no real providers connected. The Admin area shows an
  explicit "integration status not available" panel; integration success is never fabricated.

## Backend endpoints still missing (surfaced honestly in the UI)
- General **business/SLA config editor** API (beyond finance-config). Admin "Configuration" tab
  directs users to `/finance-config` and otherwise shows an honest notice.
- **Integration status** read API (per above).
- Complaint-list **filter by `technicianId`** — the technician "assigned jobs" view uses SELF
  scope instead of a dedicated server filter.
- Standalone **payslip** listing beyond the permissioned HR panel's source.

## Deliberate permission gates (working as designed, shown as notices)
- Reconciliation open/close requires `inventory:adjust`.
- Technician performance-signal **recording** requires `technician:manage`.
- Payslips require `hr:salary:read`.
These render an `UnavailableNotice` explaining the required permission — correct RBAC behavior,
not a gap.

## Demo-data caveats
- The demo seed creates fictional financial config and **one** real claim to demonstrate the
  claim→SSI chain. It does **not** generate proforma/tax invoices or payments; those flows are
  reachable from the UI but have no demo records pre-created.
- All demo financial values are labelled DEMO and must never be treated as production defaults.

## Explicitly out of scope for Phase 1 (deferred to later prompts)
- **Prompt 2** — Hindware operational parity (stock movement documents such as challan / RGP /
  defective, the remaining report types, parts catalogue BOM/alternate/e-catalogue, printing).
- **Prompt 3** — AMC / finance / enterprise completion (full AMC lifecycle UI, invoice revision &
  credit-note UI depth, enterprise admin breadth).

Prompt 2 and Prompt 3 scope has **not** been started.
