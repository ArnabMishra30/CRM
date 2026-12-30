# Parts Management

Module: `src/modules/parts/`. Parts master data is **global reference data** (not branch-scoped).
Frontend: `/parts` (tabbed Parts / Models / Catalogue).

## Part master
- `GET /parts/:id`, `PATCH /parts/:id` (name, sap/group code, uom, prices, hsn, category, active)
- `POST /parts/:id/discontinue` (sets `isDiscontinued`, `discontinuedAt`, note) and
  `POST /parts/:id/restore`. Discontinuing **preserves history**; it does not delete the part.
- New parts are created via the existing `POST /inventory/parts`.

## Model master
- `GET/POST /parts/models`, `GET/PATCH /parts/models/:id` (code, name, materialCode, category,
  division, brand, freeInstall, active).

## Bill of Materials (BOM)
- `GET/POST /parts/models/:id/bom`, `DELETE /parts/bom/:bomId`.
- Associates parts + required quantity with a model. Duplicate (model,part) rejected; adding a
  **discontinued** part to a BOM is rejected.

## Alternate parts
- `GET/POST /parts/:id/alternates`, `DELETE /parts/alternates/:altId`.
- Rejects **self-alternate**, **duplicate**, and **direct reverse cycle** (A→B then B→A).
- Alternates are surfaced in the catalogue and during technician part selection.

## Discontinued parts
- Flagged via discontinue/restore. Excluded from catalogue search unless `includeDiscontinued=true`.
- Historical references (BOM, movements, past usage) remain intact.

## E-catalogue
- `GET/POST /parts/models/:id/ecatalogue` (title, optional attachmentId, version). Document
  metadata only — binary upload reuses the Phase-1 attachment pipeline when an `attachmentId` is
  supplied; no paid third-party catalogue integration was introduced.

## Catalogue search
- `GET /parts/catalogue` (paginated): each item carries part info, on-hand stock, compatible
  models and alternates, and a clear discontinued flag + note.

## Verified
Integration test creates a model, attaches a BOM line (and reads it back), adds an alternate,
asserts a **self-alternate is rejected**, discontinues a part (asserts `isDiscontinued=true`),
and searches the catalogue. Live smoke: 3 models, 7 catalogue items.
