# The Eight Reference Reports

Implemented in `src/modules/report/tabular.service.js`, exposed under `/reports/*`
(`report:read`), surfaced in the frontend under Reports → **Operational reports**. Every report
is scope-filtered server-side, paginated, and exportable to CSV (`?format=csv`). Rows come
straight from the ledger/transaction tables, so totals reconcile with the underlying data —
nothing is mocked.

| # | Reference report | Route | Source | Key filters |
|---|---|---|---|---|
| 1 | Complaint Report | `/reports/complaint-list` | `complaint` | dateBy (OPEN/CLOSE/TAT), from/to, status, warranty, branch, type, category, brand |
| 2 | Complaint Parts Used | `/reports/parts-used` | `stockMovement` CONSUME | from/to, part, warranty, branch, location |
| 3 | Engineer Attendance | `/reports/engineer-attendance` | `attendance` | from/to, technician, branch |
| 4 | Engineer Issue (RGP) | `/reports/engineer-issue` | ISSUE_TO_TECH + CHALLAN_OUT → ENGINEER van | dateBy (CHALLAN/RECEIVE), from/to, technician, location, mode |
| 5 | Inward Report | `/reports/inward` | `stockMovement` INWARD | from/to, location, part |
| 6 | MSL Request Report | `/reports/msl-requests` | `purchaseOrder` | from/to, branch, status, type |
| 7 | Part Pending Report | `/reports/part-pending` | open `partRequest` | from/to, branch, status |
| 8 | Transaction Report | `/reports/transactions` | `stockMovement` (all) | **location required**, from/to, type |

## Scoping
- Complaint/attendance/PO/part-pending: branch (and dealer where applicable) scope via
  `buildScopeWhere`.
- Movement reports (parts-used, engineer-issue, inward, transactions): scoped by the from/to
  location's branch, or restricted to a chosen in-scope `locationId`.
- The Transaction Report refuses to run without a location (both validator and UI enforce this).

## CSV export
`?format=csv` streams the **same scope-filtered rows** as an RFC-4180 CSV (`src/lib/csv.js`),
with a `Content-Disposition` attachment name. The export can never reveal more than the table,
because it runs the identical query. The frontend uses an authenticated blob download
(`api.download`).

## Verified
Integration test asserts all seven list reports return `{data:[], meta.pagination}`, the
Transaction Report requires a location then returns rows, and a CSV export returns
`text/csv` with a header row. Live smoke returned non-empty rows for all eight against demo data
(e.g. complaint-list total 18, attendance 15, transactions 11) and a 6-line CSV.
