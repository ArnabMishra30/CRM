# 01 — Master Feature Parity Matrix (SOMS vs Hindware HSP)

> Audit date: 2026-12-14. Read-only audit; no source, schema, migration, config or approved doc was modified.
> Baseline = `docs/reference-audit/11-feature-parity-checklist.md` (46 rows + 5 lettered sub-rows = **51 line items**), cross-checked against `docs/reference-audit/02-module-inventory.md` and `08-reports-and-analytics.md`.
> Evidence cites live files as `path:line`. "Live test" = executed against the running backend on 2026-12-14 (see `07-real-life-test-scenarios.md`).

## Classification key
MATCH · ENHANCED · PARTIAL · DIFFERENT · MISSING · UNVERIFIED. A DB model alone, a route alone, or a page alone is **not** sufficient — each row states which layers were verified.

## Legend for layer columns
FE = frontend route/view exists and calls a real service · BE = backend route→service implemented · DB = schema support.

---

## A. Auth & Dashboard

| # | Ref feature | SOMS route | Backend endpoint | Evidence | Class | Gap |
|---|---|---|---|---|---|---|
| 1 | Login (User ID + password) | `/login` | `POST /auth/login` (+BFF rotation) | `frontend/src/app/api/auth/login/route.ts`; backend auth module; live TEST01/09 logged in 4 roles | **ENHANCED** | SOMS adds httpOnly-cookie refresh, server-side token **rotation + reuse-detection**; HSP was plain login |
| 2 | Reset password | login notice | change-password (backend) | `mustResetPwd` flow cleared earlier via API; no dedicated FE reset screen | **PARTIAL** | Backend supports; FE only surfaces a notice, no self-serve reset UI |
| 3 | Dashboard: Location Call Summary / Part-Consumption | `/dashboard` | `GET /reports/complaints/summary` + widgets | `features/dashboard/reportWidgets.tsx`; report.service.js:17 | **PARTIAL** | Call summary present; **part-consumption report has no endpoint** (report.service.js exposes 5, none for parts used) |
| 4 | KPI widgets | `/dashboard` | reports summaries | `ManagementDashboard.tsx`, donut charts | **MATCH** | HSP row was ⬜ unverified; SOMS implements real KPI tiles |

## B. AMC

| # | Ref feature | SOMS route | Backend endpoint | Evidence | Class | Gap |
|---|---|---|---|---|---|---|
| 5 | AMC Leads (list, search, bulk up/download, edit) | `/amc` modal | `POST /amc/leads`, `POST /amc/leads/:id/status` | amc.service.js:37,46; `AmcLeadOrderModal` | **PARTIAL** | Create + status only. **No GET /leads list**, no search, no bulk up/download |
| 6 | Sell AMC (CPD) | `/amc` → sell | `POST /amc/contracts` | amc.service.js:117; live **TEST06 PASS** | **MATCH** | — |
| 7 | AMC Userdata register + View Detail | `/amc`, `/amc/[id]` | `GET /amc/contracts`, `/amc/contracts/:id` | amc.service.js:210,220; `AmcContractDetailView.tsx` | **MATCH** | — |
| 8 | AMC Doc PDF (coverage + T&C) | — | — | `certificateAttId` schema-only (schema.prisma:1834); no endpoint | **MISSING** | No certificate generation/issue endpoint or PDF |
| 9 | AMC Inventory (slab stock, history) | (via sell/order) | atomic decrement/increment + ledger | amc.repository.js:53-58; AmcStockMovement schema:1901; live **TEST06** fulfil added stock | **MATCH** | No standalone AMC-stock UI; data layer complete |
| 10 | AMC Order/Purchase + Orderdata (SAP) | `/amc` modal | `POST /amc/orders` (+transition/payment) | amc.service.js:57,81,105; live **TEST06** DRAFT→PLACED→CONFIRMED→FULFILLED | **PARTIAL** | Order lifecycle + payment-separate works; **SAP orderdata not fed** (sapDocNo/sapInvoiceNo unwritten, schema:1931-1932) |

## C. Complaint & Service

| # | Ref feature | SOMS route | Backend endpoint | Evidence | Class | Gap |
|---|---|---|---|---|---|---|
| 11 | Log complaint (WhatsApp/call/IVR/manual) | `/complaints/new` | `POST /complaints` | complaint.service.js:42; `source` enum STAFF/DEALER/WHATSAPP/IVR/PHONE/OTHER (validators:22); live **TEST01** 201 | **MATCH** | Source captured as classification; live channel bots are items 38/39 |
| 12 | Complaint View operations grid | `/complaints` | `GET /complaints` (filter/sort/page) | complaint.service.js:110; `ComplaintsListView.tsx` | **MATCH** | — |
| 13 | Complaint slip + Job View | `/complaints/[id]`, `/jobs/[id]` | `GET /complaints/:id` (+history) | `ComplaintDetailView.tsx` (7 tabs); `JobDetailView.tsx` | **PARTIAL** | Full Job View present; **printable complaint slip/PDF not implemented** |
| 14 | Customer No. search | `/customers`, `/complaints` | `GET /customers?search`, complaint search | customer.service.js:77; complaint filter `search` | **MATCH** | — |
| 15 | Engg Assign / ReAssign | `/complaints/[id]` | `POST /complaints/:id/assign`, `/reassign` | assignment.service.js:25,64 (supersede chain); live **TEST01/02 PASS** | **ENHANCED** | Single-current-assignment invariant + supersededById audit chain |
| 16 | Engg Attendance | `/technicians/[id]` | `POST/GET /technicians/:id/attendance` | technician.service.js:109,125 | **MATCH** | Marking works; **no attendance report** (see report gap) |
| 17 | Escalated Complaints + HSP Response + Bulk Update | `/complaints/[id]` | `POST /complaints/:id/escalations` (+transition) | escalation.service.js:16,30 (own state machine) | **PARTIAL** | Single escalation lifecycle present; **no bulk update, no portal "HSP response" screen** |
| 18 | Job Video View | `/jobs/[id]` | `POST /complaints/visits/:id/proofs` | visit proofs OTP/PHOTO/GPS; `JobDetailView.tsx:382` notice | **PARTIAL** | Proof **metadata** only; photo bytes/video **not uploaded** (no file-upload endpoint) |
| 19 | Part Condition Update | (inventory) | condition dim on movements | StockCondition FRESH/FAULTY (schema:191); inventory.validators.js:6 | **PARTIAL** | Condition is a balance dimension; **no defective-receive-from-tech workflow endpoint** |
| 20 | Replacement Form (CPD) / Create Inquiry | `/complaints/[id]` | `ON_HOLD_REPLACEMENT` status | complaint.lifecycle.js:15-28 | **PARTIAL** | Status exists in lifecycle; **no replacement-form data capture flow** |
| 21 | SCM Resend + Bulk | — | — | not found | **MISSING** | No supply-chain-message resend/bulk capability |
| 22 | Update (CR No / CR Amount capture) | `/complaints/[id]` | `isChargeable` on complaint | validators:26; validate body `isChargeable` | **PARTIAL** | Chargeable flag only; **no CR number / CR amount capture fields/flow** |
| 23 | Add Engineer User (roster, activate/deactivate) | `/technicians`, `/admin` | `POST /technicians`, RBAC user-role | technician.service.js:30; rbac.service.js:171 | **MATCH** | — |

## D. Stock-In / Stock-Out / Inventory

| # | Ref feature | SOMS route | Backend endpoint | Evidence | Class | Gap |
|---|---|---|---|---|---|---|
| 24 | Defective Receiving (from technician) | — | — | `DEFECTIVE_RECEIVE` type schema-only (schema:196-209); direction pre-wired (service:27) but **no endpoint** | **MISSING** | No defective-receive endpoint |
| 25 | Stock Return From Engineer (+RGP) | — | — | `RETURN_FROM_TECH` type schema-only; RGP mode recorded only | **MISSING** | No return-from-engineer endpoint; RGP drives no logic |
| 26 | Defective Spare Challan (HSP/DSC) + Dispatch | — | — | Challan/ChallanLine schema-only (schema:1573,1602); `CHALLAN_OUT` no endpoint | **MISSING** | No challan creation/dispatch |
| 27 | HSP Retail Sale | — | — | `RETAIL_SALE` type schema-only | **MISSING** | No retail-sale endpoint |
| 28 | Issue To Engineer (RGP/NRGP) | `/jobs/[id]`, `/inventory` | `POST /inventory/part-requests/:id/consume` | inventory.service.js:177; live **TEST03 PASS** (consume→IN_PROGRESS) | **PARTIAL** | Issue **to a complaint** via approved part-request works; **standalone issue-to-engineer + RGP/NRGP gate-pass logic missing** |
| 29 | BOM Master (spare↔model catalogue, download) | — | — | no BOM endpoint | **MISSING** | — |
| 30 | Engineer Stock | `/inventory` balances | `GET /inventory/balances` | ENGINEER locations seeded; balances by location | **MATCH** | — |
| 31 | Inventory View (Fresh/Faulty, bins) | `/inventory` | `GET /inventory/balances` | balance key = (location,bin,part,condition) adjustBalance:31-40; live probe confirmed bins | **MATCH** | — |
| 32 | MSL PO + request view | — | — | PurchaseOrder schema-only (schema:1617), MSL type (schema:241); no endpoint | **MISSING** | No PO/MSL |
| 33 | SAP Receiving Data + Receive/bin | `/inventory` | `POST /inventory/inward` (+toBinId) | inventory.service.js:127; live **TEST04 PASS** (+5 to bin) | **PARTIAL** | Manual inward + bin works; **no SAP receiving feed** |

## E. Reports & Claims

| # | Ref feature | SOMS route | Backend endpoint | Evidence | Class | Gap |
|---|---|---|---|---|---|---|
| 34 | 8 Reports (Complaint/Part-Used/Attendance/RGP/Inward/MSL/Part-Pending/Transaction) | `/reports` | 5 summary endpoints | report.service.js:17-86; live **TEST11** complaint total reconciled (17=17) | **PARTIAL** | Only **Complaint summary** maps (aggregate, not row-level). 7 of 8 **MISSING**; +2 extra (technician, AMC). See doc 05 |
| 34a | Rich filters (Zone/Warranty/Brand/Group/Category/Company…) | `/reports` | branch/date/month/location filters | report.validators.js:5-19 | **PARTIAL** | Only branch/date/period/location; **missing zone/warranty/brand/group/category/company** |
| 35 | Monthly labour PI list (search Loc/PI/Invoice) | `/finance` | `POST /claims/proformas` | invoice.service.js:46; `FinanceView.tsx:82` notice | **PARTIAL** | Generate works; **no PI list / search endpoint** (lookup by id only) |
| 35a | PI → GST invoice to Hintastica (CGST/SGST, HSN, Aadhaar e-sign) | `/finance` | `POST /claims/proformas/:id/invoice` | invoice.service.js:72; GST config resolver:25-43; revision chain:123; credit notes:176 | **PARTIAL** | Strong GST invoice engine (config-driven rates, single-active, revision, credit notes); **Aadhaar e-sign + Hintastica submission missing** |
| 35b | SSI payout per closed complaint (rate by call-type × warranty) | `/claims` | `POST /claims` (SSI resolve) | claim.service.js:26-46 (specificity + ambiguity reject); one-payout-unique schema:2014 | **ENHANCED** | Versioned PayoutMatrix + specificity scoring + ambiguous-rule rejection. (Live TEST07 correctly refused: no matrix seeded in demo) |

## F. Parts Management & Masters

| # | Ref feature | SOMS route | Backend endpoint | Evidence | Class | Gap |
|---|---|---|---|---|---|---|
| 36 | Part Master (price/HSN/SAP/category) | `/inventory` | `POST /inventory/parts` | inventory.service.js:247; createSparePartSchema:19-32 | **MATCH** | Images/warranty-on-part not modelled |
| 36a | Model Master (LOC) + warranty validity | config (read) | `GET /config/product-models` | config.service.js:48 (read-only) | **PARTIAL** | Models readable; **no model-master CRUD, no labour/other-warranty validity capture** |
| 36b | BOM · Alternate · Discontinued · E-Catalogue | — | — | none | **MISSING** | — |
| 42 | Customer master | `/customers` (+detail/merge) | `/customers` CRUD + merge + duplicates | customer.service.js:34,160,187; live **TEST08 PASS** | **ENHANCED** | HSP had **no** dedicated customer master; SOMS adds full master + merge + duplicate detection |
| 43 | Dealer master | scope only | dealer scope grants | rbac scope DEALER (rbac.service.js:49-69) | **PARTIAL** | Dealer used as scope/reference; **no dealer-master CRUD screen/endpoint** |
| 44 | Product/model/part master + warranty | mixed | parts write + models read | as 36/36a; customer product warranty fields (customer.validators.js:74-87) | **PARTIAL** | Part master MATCH; model master read-only |

## G. Integrations, Warranty, Feedback, Docs

| # | Ref feature | SOMS route | Backend endpoint | Evidence | Class | Gap |
|---|---|---|---|---|---|---|
| 37 | SAP sync | `/admin` notice | stub | sapClient.js:17-27 throws when not live; unfed | **MISSING** | Adapter seam only; no live provider, not enqueued by amc/claim |
| 38 | WhatsApp bot complaint logging | — | source field | complaint `source=WHATSAPP` only | **MISSING** | No inbound bot |
| 39 | IVR complaint logging | — | source field | complaint `source=IVR` only | **MISSING** | No IVR integration |
| 40 | Payment gateway (AMC online) | `/amc` | payment-status fields | amc payment status only | **MISSING** | No gateway (HSP itself was 🟡) |
| 41 | Digital Warranty (WRN) | `/customers/[id]` | customer-product warranty fields | warrantyRegNo/Start/End (validators:80-83); complaint warrantyStatus IN/OUT (service:44-55) | **PARTIAL** | Warranty **tracking** present; no WRN registration/doc flow |
| 45 | Customer feedback / CSAT | — | — | none | **MISSING** | Absent (HSP row was also ⬜) |
| 46 | Printing: RGP/NRGP/slip/packing/defective tags | — | — | none | **MISSING** | No document generation/printing |

---

## Tally (51 line items)

| Class | Count | Items |
|---|---|---|
| ENHANCED | 4 | 1, 15, 35b, 42 |
| MATCH | 12 | 4, 6, 7, 9, 11, 12, 14, 16, 23, 30, 31, 36 |
| PARTIAL | 20 | 2, 3, 5, 10, 13, 17, 18, 19, 20, 22, 28, 33, 34, 34a, 35, 35a, 36a, 41, 43, 44 |
| MISSING | 15 | 8, 21, 24, 25, 26, 27, 29, 32, 36b, 37, 38, 39, 40, 45, 46 |
| DIFFERENT | 0 | — |
| UNVERIFIED | 0 | — |

Parity math and percentages are in `00-executive-summary.md`.

## SOMS capabilities BEYOND the HSP baseline (not in the 51 rows)
These are governance/correctness features the HSP reference did not expose (owner additions M-01…M-30), verified in code and/or live:
- **Full RBAC**: permissions (`module:action` + wildcards) × multi-role × multi-scope (GLOBAL/SELF/BRANCH/DEALER/PRODUCT_DIVISION) — rbac.service.js:16-69; live **TEST09 PASS**.
- **Append-only history + DB-enforced immutability**: audit_logs, *_status_history, stock_movements, finance tables have UPDATE/DELETE revoked from the app DB role (revoke-ledger-writes.sql:43-61).
- **Optimistic concurrency** on stock balances + retry (inventory.service.js:49-116); live **TEST05** no-oversell.
- **Outbox pattern** with dedupe + exponential backoff (outbox.js:17-91).
- **OTP primary-proof** hashed/one-time/throttled; GPS forced non-primary (visit.service.js:131,151-240); live **TEST01**.
- **SLA snapshot** at validation (complaint.service.js:131-159).
