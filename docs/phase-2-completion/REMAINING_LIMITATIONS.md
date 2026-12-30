# Remaining Limitations — after Phase 2

Honest list of what is **not** done or is deferred. None of these were faked or hidden.

## Deferred to Prompt 3 (by design — not started)
- SAP, WhatsApp, IVR, SMS, email and other enterprise integrations. PO pricing/tax/vendor and
  tax-invoice/credit-note generation remain SAP-owned and are out of Phase-2 scope.
- AMC/finance enterprise completion.

## Verification gaps
- **Cross-viewport visual QA not performed** (no headless browser here). Layouts are responsive
  by construction and all routes render, but a manual pass at 1440/1280/768/390/360 is still
  owed — see `RESPONSIVE_QA.md`.
- The 46 existing `flows.test.js` DB-integration specs still **self-skip in this session**: they
  call `resetDatabase()` which TRUNCATEs ledger tables and needs the **owner** connection
  (`TEST_OWNER_DATABASE_URL`, i.e. the `postgres` superuser), which isn't available here. They are
  unchanged and will run once that URL is provided. The 15 new Prompt-2 specs were written to run
  **without** owner truncate and did execute (15/15 green).

## Functional notes / intentional scope choices
- **Challan RGP to a technician van**: the direct `issue-to-technician` endpoint is the primary
  "parts to van" path (it moves stock store→van immediately). A challan `ISSUE/RGP` models a
  gate-pass (dispatch removes from source; receive books the return); when used store→van it does
  not double-book the van. Both paths appear in the Engineer-Issue report. This is intentional,
  not a bug.
- **Overdue RGP** is derived from `dispatchedAt + 30 days` (`RGP_RETURN_WINDOW_DAYS`). The window
  is a constant, not configurable, because adding a column was out of the no-schema-change
  decision. Changing it later is a one-line edit (or a small additive column in a future prompt).
- **PO received quantity** is derived from the ledger rather than stored on the line — correct and
  self-reconciling, but it means a line's received total is computed on read.
- **E-catalogue** stores document metadata; binary files use the Phase-1 attachment pipeline when
  an `attachmentId` is supplied. No standalone upload UI was added in Phase 2.
- **Reports** are the eight reference tabular reports plus the five Phase-1 summary dashboards.
  Report-specific column sets follow the reference; a few optional reference filters (e.g. zone,
  company code) are represented by the closest available field or omitted where the schema has no
  equivalent.

## Data
- The demo seed adds clearly-labelled DEMO rows (BOM, alternate, discontinued part, e-catalogue,
  opening GRN inward, 1 RGP + 1 NRGP, 1 MSL PO, 1 open part request, attendance). All demo
  financial values remain fictional placeholders. Re-running the seed is idempotent.
