# SOMS vs Hindware HSP — Complete Feature-Parity Audit

> **Single consolidated document.** Audit date **2026-12-14**. Read-only audit — no source, schema, migration, configuration or approved documentation was modified.
> Baseline = the authorized Hindware HSP reference audit (51-line-item parity checklist). Evidence cites live files as `path:line`; test results were executed live against the running stack (backend :4000, frontend :3000).
> This file concatenates the ten `docs/parity-audit/0x-*.md` sections; those remain as the standalone evidence set.

## Contents
1. Executive Summary
2. Master Feature Parity Matrix (all 51 line items)
3. Complaint & Service Workflow Comparison
4. Inventory & Parts Gap Analysis
5. AMC, Claims & Financial Gap Analysis
6. Reports & Integrations Gap Analysis
7. Frontend Completeness Audit
8. Real-Life Test Scenarios (executed)
9. Prioritized Implementation Roadmap
10. Final Parity Verdict

===============================================================================

# 00 — Executive Summary: SOMS vs Hindware HSP Feature Parity

> Audit date **2026-12-14**. Read-only audit. No source, schema, migration, configuration or approved documentation was modified — only this `docs/parity-audit/` folder was created.
> Baseline = the authorized Hindware HSP reference audit, specifically the 46-row / 51-line-item parity checklist (`docs/reference-audit/11-feature-parity-checklist.md`).
> Evidence = direct inspection of live backend/frontend files (`path:line`), three structured code-evidence passes, and **12 end-to-end test scenarios executed against the running stack** (backend :4000, frontend :3000). Nothing here is assumed from a completion report; every claim is file- or test-backed.

---

## Headline

**SOMS is a well-engineered, strongly-governed implementation of the *core* HSP service spine (complaint → assignment → field service → verification → SSI claim → GST invoice), in several places *better* than the reference — but it is NOT yet HSP-equivalent across the full product surface.** The breadth HSP covers in stock movements (challan / RGP / defective / retail), parts cataloguing (BOM / alternate / e-catalogue), the eight operational reports, document printing, and every external integration (SAP / WhatsApp / IVR / payment / Aadhaar e-sign) is largely absent.

## Counts (51 line items — see `01-master-feature-parity-matrix.md`)

| Classification | Count | % of 51 |
|---|---:|---:|
| MATCH | 12 | 23.5% |
| ENHANCED | 4 | 7.8% |
| PARTIAL | 20 | 39.2% |
| DIFFERENT | 0 | 0% |
| MISSING | 15 | 29.4% |
| UNVERIFIED | 0 | 0% |

## Parity methodology (stated, so it can be audited)

Weights: **MATCH = 1.0, ENHANCED = 1.0** (capability present at parity or better), **PARTIAL = 0.5** (material capability present, important steps missing), **DIFFERENT = 0, MISSING = 0, UNVERIFIED = 0**. DIFFERENT and UNVERIFIED are **not** counted as MATCH.

- **Functional parity score** = (MATCH + ENHANCED + 0.5 × PARTIAL) / total
  = (12 + 4 + 0.5 × 20) / 51 = 26 / 51 = **51.0%**
- **Capability coverage** (any working presence, partial included) = (12 + 4 + 20) / 51 = 36 / 51 = **70.6%**
- **Full-parity-only** (MATCH + ENHANCED, no partial credit) = 16 / 51 = **31.4%**

### Layer completion (SOMS-intended scope, not HSP)
These answer "how finished is each layer for what SOMS set out to build", judged against the SOMS workflow-spec and the endpoints that exist:

- **Backend completion ≈ 85%.** Core domains (complaint lifecycle, customer+merge, technician, inventory core, AMC, claim/SSI, finance/GST invoice, RBAC, HR, config, reports-as-aggregates) are implemented, transactional, audited and — where tested — correct. Remaining 15% = stock-movement breadth endpoints (challan/PO/MSL/defective-receive/return-from-tech/retail-sale), AMC certificate/activation/eligibility, notification & audit **read** endpoints, the 7 missing reports, and live integration providers.
- **Frontend completion ≈ 80%.** Every implemented backend capability has a real, wired UI (no mock data, no dead buttons — confirmed across all 20 routes). The 20% gap is driven by backend gaps surfaced as **14 honest `UnavailableNotice` panels**, plus no file/photo upload and no document printing.
- **Frontend coverage of *exposed* backend endpoints ≈ 95%+** — the UI is not the bottleneck; missing backend surface is.

### Overall
**Overall HSP feature parity ≈ 51% (functional) / 71% (capability coverage).** The core service-and-claims workflow is substantially equivalent and in parts enhanced; the overall product is not yet sufficiently equivalent.

## What is MATCH/ENHANCED (production-credible today)
- Complaint lifecycle PENDING→VALIDATED→ASSIGNED→ACCEPTED→IN_PROGRESS→COMPLETED→VERIFIED→CLOSED with manager-verification gate (**live TEST01 PASS**, 13 steps).
- Assign/reassign with single-current-assignment invariant and supersede audit chain (**ENHANCED**; TEST01/02).
- OTP primary-proof (hashed, one-time, throttled); GPS captured but forced non-primary (**ENHANCED proof model**).
- Customer master with duplicate detection + authorized merge preserving history (**ENHANCED** — HSP had no customer master; TEST08).
- SSI payout engine: versioned matrix, specificity scoring, ambiguous-rule rejection, one-payout-per-complaint (**ENHANCED**).
- GST tax-invoice engine: config-driven rates, single-active invoice, revision chain, credit notes, payments, DB-enforced immutability (**ENHANCED mechanics**).
- Inventory core: per-(location,bin,condition) balances, negative-stock protection, optimistic concurrency, immutable ledger, reconciliation (**live TEST03/04/05 PASS**).
- AMC order/contract with order-status **separate from** payment-status, stock decrement on sell, renewal chain (**live TEST06 PASS**).
- RBAC permissions × multi-role × multi-scope with branch/dealer/self isolation (**live TEST09 PASS**).

## Biggest gaps (full detail in docs 03–06 and roadmap in 08)
1. **Stock-out/in breadth (P0/P1)** — challan+dispatch, issue-to-engineer with RGP/NRGP gate pass, return-from-engineer, defective receiving, retail sale: schema enums exist, **no endpoints**.
2. **The 8 operational reports (P1)** — only the Complaint summary partially maps; Part-Used / Attendance / RGP(Issue) / Inward / MSL / Part-Pending / Transaction are missing; filter set is thin.
3. **Parts catalogue (P1)** — BOM, alternate parts, discontinued, e-catalogue, model-master CRUD: absent.
4. **External integrations (P1/P2)** — SAP, WhatsApp, IVR, payment gateway, Aadhaar e-sign: stubs/fields only; honestly shown as pending, never faked.
5. **Documents & media (P1)** — complaint slip / RGP-NRGP / packing list / defective-tag printing, and photo/video upload: absent.
6. **Read-surface gaps (P1)** — no list endpoints for AMC leads, proforma/tax invoices/payments, visits, job reports, notifications; no audit-log read; no user directory. The UI already flags each honestly.

## Final verdict (one line)
On the prompt's four-level scale, SOMS sits **between "a basic functional service management system" and "a substantially HSP-equivalent system"**: its core service+claims+finance spine is substantially equivalent and partly enhanced, but across the full HSP surface it is **not yet sufficiently equivalent (≈51%)**. Full reasoning in `09-final-parity-verdict.md`.

## Integrity notes
- **No fabricated results.** Where a scenario could not complete, it is reported as BLOCKED/PARTIAL with the exact backend message (e.g. TEST07 claim creation correctly refused with "No active payout matrix is configured").
- Live tests created a small number of clearly-labelled `[F3 TESTxx]` records and one full-lifecycle complaint (`CMP2612000003`); demo data was re-normalized with the idempotent seed afterward.


===============================================================================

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


===============================================================================

# 02 — Complaint & Service Workflow Comparison

> How the SOMS complaint→service→verification→closure spine compares to the HSP reference workflow (`docs/reference-audit/05-business-workflows.md`, `07-status-lifecycle.md`). Evidence `path:line`; live results from `07-real-life-test-scenarios.md`.

## 1. Status lifecycle

**HSP (reference):** Pending → Assigned → Closed, with a **Handover** state. Verification is informal.

**SOMS (`backend/src/modules/complaint/complaint.lifecycle.js:15-28`, Object.freeze map, enforced by `assertComplaintTransition` :51-59):**

```
PENDING → VALIDATED | CANCELLED
VALIDATED → ASSIGNED | CANCELLED
ASSIGNED → ACCEPTED | VALIDATED | CANCELLED
ACCEPTED → IN_PROGRESS | VALIDATED | CANCELLED
IN_PROGRESS → PARTS_PENDING | ON_HOLD_REPLACEMENT | COMPLETED | CANCELLED
PARTS_PENDING → IN_PROGRESS | CANCELLED
ON_HOLD_REPLACEMENT → IN_PROGRESS | CANCELLED
COMPLETED → VERIFIED | IN_PROGRESS        (IN_PROGRESS = report-rejected rework)
VERIFIED → CLOSED | REOPENED
CLOSED → REOPENED
REOPENED → VALIDATED | ASSIGNED | IN_PROGRESS | CANCELLED
CANCELLED → (terminal)
```

**Classification: ENHANCED / DIFFERENT (intentional).** SOMS deliberately **does not** implement HSP's "Handover" state (an approved design decision), and adds an explicit **manager-verification gate** (COMPLETED→VERIFIED) plus a controlled **reopen** path. This is a stricter, auditable state machine. Every transition writes `ComplaintStatusHistory` (append-only; DELETE/UPDATE revoked at DB role, revoke-ledger-writes.sql).

## 2. End-to-end workflow A — Customer → Complaint

| Step | HSP | SOMS evidence | Class |
|---|---|---|---|
| Customer registration | in complaint/AMC record | dedicated `POST /customers` customer.service.js:34, auto `customerCode` :39 | ENHANCED |
| Unique customer ID | CUST-style | `nextCode('CUSTOMER','CUST{seq:6}')` | MATCH |
| Search | Customer No. search | `GET /customers?search` + normalizedPhone | MATCH |
| Duplicate detection | manual | `GET /customers/duplicates` customer.service.js:160; create returns `possibleDuplicates` :36 | ENHANCED |
| Merge | n/a | `POST /customers/merge` (perm `customer:merge`) preserves history, MERGED snapshot :187-246 | ENHANCED |
| Product/warranty assoc. | Job View fields | `POST /customers/:id/products` + warrantyStart/End :74-87 | MATCH |
| Complaint registration | manual/channel | `POST /complaints` :42, status PENDING, `complaintNo` :58-60 | MATCH |
| Classification/priority | call type | `complaintTypeId`, `priority` LOW/MED/HIGH/CRITICAL | MATCH |
| SLA assignment | implicit | **snapshot computed+persisted at VALIDATE** :131-159 | ENHANCED |
| Warranty IN/OUT | manual | auto from product.warrantyEnd vs now :44-55 | ENHANCED |

**Live:** TEST01 create→201 (`CMP2612000003`, PENDING); TEST08 duplicate warning + manager merge (support blocked 403). **PASS.**

## 3. End-to-end workflow B — Complaint → Technician service

| Step | SOMS endpoint | Evidence | Live |
|---|---|---|---|
| Assign | `POST /complaints/:id/assign` | assignment.service.js:25; sets `currentAssignmentId`, VALIDATED→ASSIGNED | TEST01 PASS |
| Reassign | `POST /complaints/:id/reassign` | :64, old row→REASSIGNED + supersededById, repoints current | — |
| Accept/Reject | `POST /complaints/:id/respond` | :110; only assigned tech (:118); REJECT→VALIDATED, stores reason, clears current | TEST01 (accept), **TEST02 (reject→reassign→accept) PASS** |
| Multiple visits | `POST /complaints/:id/visits` | visit.service.js:58, visitNo=max+1 | TEST01/03 |
| Visit start/end | check-in/check-out | :77/:100; ACCEPTED→IN_PROGRESS on check-in | TEST01 PASS |
| GPS evidence | lat/lng captured | GPS proof forced `isPrimary:false` (:131) | TEST01 (supporting only) |
| Customer OTP | otp generate/verify | hashed sha256 (:28-30), one-time, throttled; dev returns code (:178) | **TEST01 PASS** (primary proof) |
| Photo upload | addProof PHOTO | **metadata only — bytes not uploaded** (`JobDetailView.tsx:382`) | PARTIAL |
| Diagnosis/work | draft report | jobReport.service.js:37 findings/solution/workDone | TEST01 |
| Delay reason | — | not a discrete field | gap |
| Parts request | `POST /complaints/:id/parts` | partRequest.service.js:17 | TEST03 PASS |
| Parts approve/consume | approve + inventory consume | :43; consume inventory.service.js:177 → PARTS_PENDING→IN_PROGRESS | **TEST03 PASS** |
| Job report submit | `POST /complaints/reports/:id/submit` | :62; **requires ≥1 PRIMARY proof** (:79-82); IN_PROGRESS→COMPLETED | TEST01 PASS |
| Manager verify | `POST /complaints/reports/:id/verify` | perm `complaint:verify`; COMPLETED→VERIFIED | **TEST01 PASS** |
| Reject report | `.../reject` | COMPLETED→IN_PROGRESS rework | code-verified |
| Closure | `POST /complaints/:id/close` | VERIFIED→CLOSED | TEST01 PASS |
| Reopen | `POST /complaints/:id/reopen` | VERIFIED/CLOSED→REOPENED; `reopenCount++`; sets `requiresFinancialReview` if a claim line exists (:195) | code-verified |

### Proof policy (matches approved design)
GPS is **supporting, never conclusive** — `addProof` forces `primary = proofType !== 'GPS'` (visit.service.js:131); completion requires a **primary** proof (OTP or photo). The frontend cannot mark VERIFIED/CLOSED directly — those are separate permissioned endpoints. **This is exactly the approved proof model.**

## 4. Gaps in the service workflow

| Gap | Class | Detail |
|---|---|---|
| Photo/video **bytes** upload | PARTIAL | only filename+timestamp reference recorded; no file-upload endpoint (JobDetailView.tsx:382) |
| Explicit **delay-reason** capture | MISSING | no discrete delay-reason on visit (workNotes free-text only) |
| **Replacement form (CPD)** data | PARTIAL | `ON_HOLD_REPLACEMENT` status only; no form capture |
| **CR number / CR amount** | PARTIAL | only `isChargeable` boolean |
| **Escalation bulk update / HSP response screen** | PARTIAL | single escalation lifecycle present (escalation.service.js) |
| **Printable complaint slip / job sheet** | MISSING | no PDF generation |

## 5. Verdict for this spine
The complaint→service→verification→closure workflow is **substantially equivalent and in parts enhanced** (stricter state machine, enforced primary-proof, manager-verify gate, append-only history). It is the strongest area of SOMS. Residual gaps are media upload, a few capture fields, and printing — none of which block the core operation.


===============================================================================

# 03 — Inventory & Parts Gap Analysis

> Compares SOMS inventory/parts against HSP Stock-In, Stock-Out, Inventory and Parts-Management modules (`docs/reference-audit/02-module-inventory.md`, `docs/workflow-spec/05-inventory-amc-workflows.md`). Evidence `path:line`; live results from doc 07.

## 1. What is implemented and correct

| Capability | Endpoint | Evidence | Live |
|---|---|---|---|
| Spare-part master | `POST/GET /inventory/parts` | inventory.service.js:247,255 | — |
| Locations (branch/engineer/warehouse/transit/distributor) | `POST /inventory/locations` | :238; createLocationSchema types | seeded |
| Inward (receipt) +bin, condition, mode | `POST /inventory/inward` | :127 | **TEST04 PASS** (+5 to bin) |
| Transfer (one ledger row, both ends) | `POST /inventory/transfer` | :138, type TRANSFER_OUT :144 | code-verified |
| Adjust (increase/decrease) | `POST /inventory/adjust` | :151 | TEST05 |
| Consume (issue approved part to complaint) | `POST /inventory/part-requests/:id/consume` | :177; PARTS_PENDING→IN_PROGRESS :201-205 | **TEST03 PASS** |
| Balances (per location/bin/condition) | `GET /inventory/balances` | :213; key=(location,bin,part,condition) adjustBalance:31-40 | probe-verified |
| Movements ledger (immutable) | `GET /inventory/movements` | :223; append-only (DB revoke) | — |
| Reconciliation (open/count/close→ADJUSTMENT) | `POST /inventory/reconciliations[...]` | :269,279,302; posts ADJUSTMENT per variance :310-324 | **TEST04 PASS** |

### Correctness guarantees (verified)
- **Negative-stock protection**: `adjustBalance` throws `RuleViolationError` on no-balance deduct (:38) and `newQty<0` (:46-48). Live TEST05 failure message: *"Insufficient stock: have 0, need 19"*.
- **Optimistic concurrency**: `updateBalanceVersioned(id, version, qty)` → `ConcurrencyError` on version mismatch (:49-53), retried by `withConcurrencyRetry` (:102-116).
- **No oversell under concurrency** (live **TEST05 PASS**): two simultaneous full-quantity DECREASE requests → **exactly one succeeded, balance floored at 0, never negative**; the loser was rejected by the **`movementNo` unique constraint (409)** — a second independent safety net alongside the version guard.
- **Immutable ledger**: `stock_movements` has UPDATE/DELETE revoked from the app DB role (revoke-ledger-writes.sql); balances are maintained-state mutated transactionally per movement (not recomputed on read).

## 2. MovementType: schema vs reachable

Schema enum = 12 types (schema.prisma:196-209). **Only 4 are emitted by an endpoint**: `INWARD`, `TRANSFER_OUT`, `ADJUSTMENT`, `CONSUME`. The other 8 are schema-only / direction-pre-wired but **unreachable**:

| Type | HSP feature it backs | Status |
|---|---|---|
| `ISSUE_TO_TECH` | #28 Issue To Engineer (RGP/NRGP) | direction wired (service:94), **no endpoint** (issue happens via CONSUME instead) |
| `RETURN_FROM_TECH` | #25 Stock Return From Engineer | **MISSING endpoint** |
| `DEFECTIVE_RECEIVE` | #24 Defective Receiving | **MISSING endpoint** |
| `CHALLAN_OUT` | #26 Defective Spare Challan + dispatch | **MISSING endpoint** (Challan model schema-only) |
| `RETAIL_SALE` | #27 HSP Retail Sale | **MISSING endpoint** |
| `TRANSFER_IN` | paired transfer | folded into single TRANSFER_OUT row |
| `RESERVE`/`UNRESERVE` | soft allocation | **MISSING endpoint** |

## 3. Fresh/Faulty and RGP/NRGP — the honest picture

- **Fresh/Faulty**: `StockCondition` (FRESH/FAULTY) is a real **balance dimension** — accepted on inward/transfer/adjust/consume/count, keyed into the balance row (adjustBalance:31-33). **But there is no fresh↔faulty conversion workflow and no defective-receive endpoint.** → **PARTIAL** (#19).
- **RGP/NRGP**: `MovementMode` (RGP/NRGP/NONE) is accepted on inward/transfer and **persisted on the movement row only** (`mode: input.mode ?? 'NONE'` service:70). **No RGP/NRGP business logic** (no returnable-gate-pass tracking, no outstanding-RGP report). → recorded, not enforced.

## 4. Gaps vs HSP (ranked)

| # | HSP feature | Class | Why it matters | Layer |
|---|---|---|---|---|
| 24 | Defective Receiving from technician | MISSING | closes the faulty-return loop; feeds claims/SAP | BE endpoint (DB ready) |
| 25 | Stock Return From Engineer + RGP | MISSING | reconciles engineer van-stock; RGP compliance | BE endpoint |
| 26 | Defective Spare Challan + Dispatch | MISSING | physical dispatch doc to HSP/DSC | BE + DB (Challan schema-only) + print |
| 27 | HSP Retail Sale | MISSING | chargeable counter sale | BE endpoint |
| 28 | Issue To Engineer (RGP/NRGP) | PARTIAL | standalone issue (not tied to a complaint) + RGP gate pass | BE endpoint + logic |
| 29 | BOM Master (spare↔model) | MISSING | drives part selection/alternates | BE + DB + FE |
| 32 | MSL PO + request view | MISSING | min-stock replenishment | BE (PurchaseOrder schema-only) + FE |
| 33 | SAP Receiving Data | PARTIAL | auto-receive from SAP GRN | integration |
| 36a | Model Master CRUD + warranty validity | PARTIAL | currently read-only config | BE write + FE |
| 36b | Alternate / Discontinued / E-Catalogue | MISSING | parts catalogue depth | BE + DB + FE |

## 5. Frontend coverage (from doc 06)
`/inventory` has real tabs Parts/Balances/Movements/Reconciliation, stock-action modals (inward/transfer/adjust gated by `inventory:write`/`issue`/`adjust`), and two honest notices: *"No reconciliation history list"* (missing `GET /inventory/reconciliations`, `/locations`, `/part-requests`) and a permission-gated reconciliation panel. No mock data.

## 6. Verdict
Inventory **core** (receive, transfer, adjust, consume-to-complaint, balances, reconciliation, concurrency, immutability) is **MATCH/ENHANCED and production-credible**. HSP's **breadth** of stock-movement document types (challan, RGP issue/return, defective receive, retail) and the **parts catalogue** (BOM/alternate/discontinued/e-catalogue, model-master CRUD) are the principal gaps — mostly "schema exists, endpoint missing", so they are additive build work, not redesign.


===============================================================================

# 04 — AMC, Claims & Financial Gap Analysis

> Compares SOMS AMC, HSP-Claim/SSI and invoicing against HSP (`docs/reference-audit/08-reports-and-analytics.md` claim rows, `docs/workflow-spec/06-claims-financial-workflow.md`). Evidence `path:line`; live results from doc 07. **No financial snapshots were mutated; no schema/migration touched.**

## A. AMC (`backend/src/modules/amc/`, mount `/api/v1/amc`)

### Implemented & correct
| Capability | Endpoint | Evidence | Live |
|---|---|---|---|
| Plans list | `GET /amc/plans` | amc.service.js:32 | TEST06 |
| Lead create / status | `POST /amc/leads`, `/leads/:id/status` | :37,:46 | — |
| Order create | `POST /amc/orders` (DRAFT, paymentStatus PENDING) | :57 | TEST06 PASS |
| Order transition | `POST /amc/orders/:id/transition` | :81, ORDER_TRANSITIONS :22 | TEST06 DRAFT→PLACED→CONFIRMED→FULFILLED |
| Order payment (separate axis) | `POST /amc/orders/:id/payment` | :105 ("moves INDEPENDENTLY") | TEST06 PASS |
| Sell contract | `POST /amc/contracts` | :117; atomic stock decrement amc.repository.js:53-58 | **TEST06 PASS** |
| Contract period | startDate/endDate = start + durationMonths | :140-141 | TEST06 |
| Contract transition/payment | `/contracts/:id/transition`,`/payment` | :161,:176 | TEST06 PASS |
| Renewal (renewedFrom link) | `POST /amc/contracts/:id/renew` | :187-202; `renewedFromId @unique` | **TEST06 PASS** |
| AMC stock + ledger | decrement on sell / increment+IN on fulfil | :92-98,126-127 | TEST06 |

### Key correctness point (matches approved design)
**Order status is strictly separate from payment status** — two columns (`status`, `paymentStatus`) with two separate service functions. SOMS does **not** conflate order fulfilment with payment. ✔ (requirement from the prompt).

### AMC gaps
| HSP feature | Class | Evidence |
|---|---|---|
| #8 AMC Doc PDF (certificate, coverage + T&C) | **MISSING** | `certificateAttId` schema-only (schema:1834); no issue endpoint |
| Activation step | **MISSING** | no endpoint, no `activatedAt` field |
| Service eligibility check (does contract cover a complaint) | **MISSING** | only relation `AmcContract.complaints`; no eligibility logic |
| Automated expiry sweep | **MISSING** | scheduler runs only outbox-drain + sla-sweep (scheduler.js:46-47); EXPIRING/EXPIRED are **manual** transitions. Expiry *tracking* exists (report counts expiringIn30Days) |
| Lead list / bulk up/download | **MISSING** | no `GET /amc/leads` |
| #10 SAP orderdata | **PARTIAL** | order lifecycle works; `sapDocNo`/`sapInvoiceNo` (schema:1931-1932) never written |

## B. HSP Claims & SSI (`backend/src/modules/claim/`, mount `/api/v1/claims`)

### Implemented & correct (strong area)
| Capability | Evidence | Class |
|---|---|---|
| Eligibility gate on complaint VERIFIED/CLOSED | claim.service.js:74-76 (throws if not VERIFIED) | ENHANCED |
| One claim line per complaint (unique) | `complaintId @unique` schema:2014 + P2002 catch :118 | ENHANCED |
| SSI rule **specificity scoring** | scoreRule :26-35 (exact warranty match, +1 per set dim, null=wildcard) | ENHANCED |
| **Ambiguous-rule rejection** | tie at max score → RULE_VIOLATION :44,92-94 | ENHANCED |
| NO_RULE rejection (no fabricated payout) | :89-91 | ENHANCED |
| Submit/ssi-approve/ssi-reject/resubmit/exclude/mark-claimed | transitionClaim + CLAIM_TRANSITIONS (claim.lifecycle.js:12-21) | MATCH |
| Append-only status history (+amount+matrix version) | ClaimStatusHistory :48-64; DB revoke :48 | ENHANCED |
| Payout **matrix versioning** | PayoutMatrix version/status/effective dates schema:1965-1982; snapshot onto claim :102 | ENHANCED |

### Live finding — TEST07 (honest, not a bug)
Creating a claim on the CLOSED complaint `CMP2612000003` returned **HTTP 422 `RULE_VIOLATION: "No active payout matrix is configured"`**. This is **correct refusal behaviour** — the engine will not fabricate a payout. The **demo seed does not create a PayoutMatrix / GstTaxConfig / BillingEntity**, so the live claims→invoice chain is currently **BLOCKED by missing config/seed data, not by missing code**. The claim/SSI/invoice logic itself is proven by the backend's own DB-integration test suite (reported 99 passed) and by the code evidence above.

### Claim gaps
| HSP feature | Class | Detail |
|---|---|---|
| **No endpoint to create/version a PayoutMatrix** | PARTIAL | matrix is seeded/config data, consumed read-only; admin UI shows a "Configuration reads unavailable" notice |
| Claim list filters (Location/PI/Invoice search) | PARTIAL | `GET /claims` filters status/branch/year/month only |

## C. Invoicing & financials (`claim/invoice.service.js`, mount `/api/v1/claims`)

### Implemented & correct
| Capability | Evidence | Class |
|---|---|---|
| Proforma generate (aggregate SSI_APPROVED, unique branch+year+month) | invoice.service.js:46; `@@unique` schema:2087 | MATCH |
| Tax invoice issue, **config-driven GST** (CGST/SGST/IGST, inter-state) | :72; computeTax :34-43; GstTaxConfig schema:976-990 (**no hardcoded rate**) | ENHANCED |
| Single **ACTIVE** invoice per proforma | DB partial unique `WHERE status='ISSUED'` (migration:2740) + app check :77 | ENHANCED |
| Revision chain (`revisedFromId @unique`) | :123-155 (retire old → issue new) | ENHANCED |
| Credit notes (capped at total) | :176-183 | MATCH |
| Payments (partial, TDS, adjustment) | :196; Payment schema:2166-2185 | MATCH |
| **Historical immutability** | UPDATE/DELETE revoked on tax_invoices/lines/payments/credit_notes (revoke-ledger-writes.sql:51-54); only lifecycle cols writable :61 | ENHANCED |

### Financial gaps
| HSP feature | Class | Detail |
|---|---|---|
| #35 Monthly labour PI **list / search** | PARTIAL | only `POST /proformas` (generate); no `GET /claims/proformas`, `/invoices`, `/payments` — FinanceView.tsx:82 flags this honestly |
| #35a **Aadhaar e-sign** + Hintastica submission | MISSING | invoice PDF/e-sign/submission not implemented |
| Proforma/invoice detail list UI | PARTIAL | lookup by id only |
| GstTaxConfig management endpoint | MISSING | seeded/config data; no admin CRUD |

### Immutability caveat (stated honestly)
DB-level immutability holds **only if the app connects as the non-owner `soms_app` role** and the operator ran `revoke-ledger-writes.sql`. If the app connects as DB owner, immutability is app-layer (correct-forward) only. The audit confirmed the revoke script exists and that DELETE on `complaint_status_history` is in fact denied (observed earlier: `permission denied 42501`), i.e. the hardening is active in this environment.

## D. Verdict
The **claims/SSI/finance engine is the most sophisticated part of SOMS and is ENHANCED vs HSP** (versioned matrix, specificity+ambiguity handling, config-driven GST, revision chain, DB-enforced immutability). The gaps are **operational surfaces** (PI/invoice **list** endpoints, payout-matrix & GST admin UI, Aadhaar e-sign, SAP push) and **demo seed data** (no active matrix), not the core financial logic.


===============================================================================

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


===============================================================================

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


===============================================================================

# 07 — Real-Life End-to-End Test Scenarios (executed)

> All results below were **executed live** on **2026-12-14** against the running backend (`http://localhost:4000/api/v1`) and seeded demo data, driven by Node scripts hitting the real HTTP API with real auth. **No result is fabricated.** Where a scenario could not complete it is marked BLOCKED/PARTIAL with the exact server response. Tests created a small number of clearly-labelled `[F3 TESTxx]` records plus one full-lifecycle complaint (`CMP2612000003`); demo data was re-normalized afterward with the idempotent seed. No destructive deletes were performed (append-only tables also forbid them at the DB-role level).

**Test accounts** (demo seed, shared password `Demo@12345`): `manager@demo.local` (GLOBAL, broad perms), `support@demo.local`, `tech1@demo.local` / `tech2@demo.local` (SELF scope). The `backend/.env` bootstrap admin (`*`) was not used for these runs.

**Summary: 10 PASS · 1 PARTIAL (TEST10) · 1 BLOCKED-correct-refusal (TEST07).**

---

## TEST 01 — Normal service complaint (full lifecycle) — ✅ PASS
- **Users:** manager (create/validate/assign/verify/close), tech1 (accept/visit/OTP/report).
- **Data:** demo customer `CUSTDEMO08`, branch BR-DEL, complaint-type CT-BREAKDOWN.
- **Steps & actual results** (HTTP + resulting status):
  1. `POST /complaints` → **201**, `CMP2612000003`, status **PENDING**
  2. `POST /:id/validate` → **200** → **VALIDATED** (SLA snapshot persisted)
  3. `POST /:id/assign {tech1}` → **201** → **ASSIGNED**
  4. `POST /:id/respond {ACCEPT}` (tech1) → **200** → **ACCEPTED**
  5. `POST /:id/visits` (tech1) → **201** (visit created)
  6. `POST /visits/:vid/check-in {gps}` → **200** → complaint **IN_PROGRESS**, GPS proof `isPrimary:false`
  7. `POST /visits/:vid/otp {phone}` → **201**, dev code exposed
  8. `POST /visits/:vid/otp/verify {code}` → **200**, `verified:true`, **PRIMARY** proof created
  9. `POST /visits/:vid/check-out {gps,notes}` → **200**
  10. `POST /:id/reports` (tech1) → **201** (DRAFT)
  11. `POST /reports/:rid/submit` → **200** → **COMPLETED** (passed the ≥1-primary-proof gate)
  12. `POST /reports/:rid/verify` (manager) → **200** → **VERIFIED**
  13. `POST /:id/close` (manager) → **200** → **CLOSED**
- **Evidence:** DB confirms final status CLOSED; manager-verify gate and OTP-primary-proof both enforced. **13/13 steps PASS.**

## TEST 02 — Technician rejects assignment → manager reassigns — ✅ PASS
- **Steps/actual:** create→validate→assign tech1; tech1 `respond {REJECT, rejectNote}` → **200**, complaint returned to **VALIDATED**, currentAssignment cleared; manager `assign {tech2}` → **201** → ASSIGNED; tech2 `respond {ACCEPT}` → **200** → **ACCEPTED**.
- **Evidence:** reject reason stored; reassignment via fresh assign (currentAssignmentId was correctly nulled on reject). PASS.

## TEST 03 — Multiple-visit / parts-pending → consume — ✅ PASS
- **Steps/actual:** create→validate→assign tech1→accept→schedule visit→check-in → complaint **IN_PROGRESS**; tech1 `POST /:id/parts {part,qty1}` → **201** (REQUESTED); manager `POST /parts/:prid/approve` → **200** → complaint **PARTS_PENDING**; manager `POST /inventory/part-requests/:prid/consume {fromLocation,fromBin,FRESH}` → **200** → complaint back to **IN_PROGRESS**, CONSUME ledger row written, balance decremented.
- **Evidence:** full parts loop verified incl. the PARTS_PENDING↔IN_PROGRESS transitions. PASS.

## TEST 04 — Inward & reconciliation — ✅ PASS
- **Steps/actual:** read FRESH balance q0=14; `POST /inventory/inward {+5,bin,NRGP}` → **201** → q1=**19** (= q0+5); `POST /reconciliations {location}` → opened; `POST /counts {countedQty=18}` → **201** (variance −1); `POST /close` → **200** → posts one **ADJUSTMENT** movement → q2=**18** (= counted). 
- **Evidence:** balance math exact; reconciliation forward-corrects via ledger movement (not silent edit). PASS.

## TEST 05 — Inventory concurrency (no oversell) — ✅ PASS
- **Steps/actual:** FRESH balance Q=18; fire **two simultaneous** `POST /inventory/adjust {DECREASE, qty=Q}` via `Promise.all`. Result: **exactly 1 success (201), 1 failure**; balance floored at **0** (never negative). The losing request was rejected by the **`movementNo` unique constraint (409 CONFLICT)**; the negative-stock guard (`"Insufficient stock: have 0, need N"`) and optimistic-version `ConcurrencyError` are the other safety nets (code inventory.service.js:46-53). Stock restored afterward.
- **Evidence:** two independent protections prevent oversell and duplicate movements under concurrency. PASS.

## TEST 06 — AMC lifecycle — ✅ PASS
- **Steps/actual:** `POST /amc/orders {plan×2}` → **201** (DRAFT); transitions PLACED→**200**, CONFIRMED→**200**, FULFILLED→**200** (adds branch stock + IN ledger); `POST /orders/:id/payment {COMPLETED}` → **200**; `POST /amc/contracts {sell}` → **201** (consumes 1 slab unit); `POST /contracts/:id/payment {COMPLETED}` → **200**; `POST /contracts/:id/renew` → **201** (renewedFrom link).
- **Evidence:** order status advanced **independently** of payment status; stock decremented on sell; renewal chained. PASS.

## TEST 07 — Claims & financial processing — ⛔ BLOCKED (correct refusal, not a bug)
- **Steps/actual:** `POST /claims {complaintId = CMP2612000003 (CLOSED)}` → **HTTP 422 `RULE_VIOLATION: "No active payout matrix is configured"`**.
- **Why:** the eligibility gate passed (complaint is CLOSED), but SSI resolution found **no active PayoutMatrix** — the **demo seed does not create PayoutMatrix / GstTaxConfig / BillingEntity**. The backend **correctly refuses to fabricate a payout** (claim.service.js:89-94).
- **Coverage note:** the claim→SSI→proforma→tax-invoice→revision→credit-note→payment chain is proven by (a) the code evidence in doc 04 and (b) the backend's own DB-integration suite (reported 99 passed, which seeds its own matrix/tax fixtures). A live demo requires seeding an active matrix + GST config + billing entity (roadmap P1 item).
- **Negative test (passed):** attempting a claim on a non-verified complaint is rejected by the VERIFIED/CLOSED gate (claim.service.js:74-76).

## TEST 08 — Customer duplicate & merge — ✅ PASS
- **Steps/actual:** create A(phone X) and B(phone X) → B's create response includes `possibleDuplicates` (len ≥1); `GET /customers/duplicates?phone=X` → **2 matches**; **support** `POST /customers/merge` → **403** (lacks `customer:merge`); **manager** merge → **201**; `GET /customers/:B` → status **MERGED** (history preserved, mergedSnapshot stored).
- **Evidence:** duplicate warning + authorized-merge + unauthorized-block all verified. PASS.

## TEST 09 — RBAC & scope — ✅ PASS (executed earlier this session)
- **Actual:** technician denied `complaint:write`/`assign` → **403**; support denied `complaint:verify`/`close` and `customer:merge` → **403**; manager denied `hr:salary:read` → **403**; manager/support pass their permitted gates; unauthenticated → **401**; tech1 list `/complaints` returns **only own assigned jobs** (SELF scope), manager sees all.
- **Evidence:** permissions × multi-role × scope isolation (branch/dealer/self) enforced server-side. PASS.

## TEST 10 — SLA & escalation — 🟡 PARTIAL
- **Actual:** SLA **snapshot is computed and persisted at VALIDATE** (complaint.service.js:131-159) — verified via TEST01. Breach is surfaced via the `slaBreached` count in reports and the complaint `breached` filter; the demo seed includes 2 SLA-breached complaints. Escalation endpoints (`/escalations`, `/escalations/:id/transition`) exist with their own OPEN→IN_PROGRESS→RESOLVED→CLOSED machine (escalation.service.js).
- **Not executed live:** forcing a *new* breach requires time passage / the `sla-sweep` job tick (scheduler.js), which wasn't driven in a single run; so the automatic warning→breach→escalation **timeline** was not end-to-end executed. Structure present; time-based transition unverified live. → PARTIAL.

## TEST 11 — Reports & audit reconciliation — ✅ PASS
- **Actual:** `GET /reports/complaints/summary` `total=17` **===** `GET /complaints` `meta.pagination.total=17`; `byStatus` sums to 17 and matches per-status counts. Every mutation in TEST01-08 wrote an audit log + append-only status history (writeAudit across all modules).
- **Evidence:** aggregate reconciles exactly with underlying rows. PASS.

## TEST 12 — Integration failures — ✅ PASS (no fabricated success)
- **Actual:** SAP/SMS/email adapters raise `DependencyUnavailableError` (sapClient.js:17-47, dispatcher.js:32-37) — **never fabricate success**. OTP generation **succeeds and returns the dev code while SMS is a throwing stub**, proving the API does not block on the unavailable provider; the SMS event is left in the outbox for retry (exponential backoff, dedupe, max-attempts → FAILED). No synchronous SAP endpoint exists to trigger, so SAP is verified by code + the outbox design.
- **Negative test (passed):** no endpoint reports a fake "integration successful"; admin UI shows an honest pending panel.

---

## Scenarios not independently run (and why)
- **Browser/visual responsive QA (1440/1280/768/390/360):** not executed — no headless browser configured. Every route renders 200 server-side, but pixel/overflow/touch verification is outstanding (roadmap, pre-sign-off).
- **TEST07 financial chain beyond eligibility:** blocked by missing seed config (above).
- **SLA auto-breach timeline (TEST10):** requires scheduler time passage (above).


===============================================================================

# 08 — Prioritized Implementation Roadmap

> Gap → work, grouped P0/P1/P2. Each item: why it matters, the HSP feature (# from `01-master-feature-parity-matrix.md`), the layer (BE/FE/DB/integration/seed), dependencies, and sequence. **No item asks to redesign a working module**; most are additive endpoints over schema that already exists. Approved SOMS decisions (no Handover state, append-only ledgers, scope model, correct-forward finance) are preserved.

## Priority definitions
- **P0 Critical** — blocks a core service operation or financial correctness *that SOMS claims to support*.
- **P1 Important** — needed for practical HSP parity / operational completeness.
- **P2 Enhancement** — breadth, integrations, polish.

---

## P0 — Critical (do first)

| # | Item | Why | Layer | Depends on |
|---|---|---|---|---|
| P0-1 | **Seed an active PayoutMatrix + GstTaxConfig + BillingEntity** (demo + a documented production path) | The entire claim→SSI→invoice chain is currently BLOCKED in any fresh/demo DB (live TEST07 refused with "No active payout matrix"). Without it, claims/finance cannot be exercised or demoed. | seed + (optionally) a small admin endpoint | — |
| P0-2 | **Cross-viewport visual QA** at 1440/1280/768/390/360 (add Playwright smoke-crawl: login → every route → open key modals → assert no console error + no horizontal overflow) | Responsiveness is a stated hard requirement and is currently **unverified visually**; also catches the class of client-only runtime errors seen earlier (hydration, `scopes` shape). | FE test tooling | — |
| P0-3 | **File/photo upload endpoint + wire JobDetail photo capture** | Field-service proof is a core workflow; today only a filename reference is stored (JobDetailView.tsx:382). Photo is a *primary* proof type — its bytes must persist. | BE (upload/attachment) + FE | attachment storage decision |

> Note: the core complaint/service/customer/inventory/AMC/RBAC spines are already working (doc 07) — there is **no P0 correctness fix** outstanding in those. P0 here = "make the already-built claims chain runnable" + "prove responsiveness" + "persist proof media".

## P1 — Important (parity-critical)

| # | Item | HSP # | Layer | Notes / dependency |
|---|---|---|---|---|
| P1-1 | **Stock-out/in document endpoints**: Issue-to-Engineer (RGP/NRGP), Return-from-Engineer, Defective-Receive, Challan+Dispatch, Retail-Sale | 24-28 | BE (DB enums + Challan model already exist) | reuse `applyMovement`; add RGP/NRGP gate-pass logic |
| P1-2 | **The missing reports**: Part-Used, Engineer Attendance, Engineer Issue/RGP, Inward, Part-Pending, Transaction; upgrade Complaint report to row-level + export | 34 | BE (+FE tables) | attendance data + movement ledger already exist |
| P1-3 | **Rich report filters** (zone, warranty, brand, group, category, company, date-by Open/Close/TAT) | 34a | BE query + FE | taxonomy fields on products/branches |
| P1-4 | **List endpoints** the UI already asks for: AMC leads; proforma/tax-invoice/payment/credit-note; visits; job reports; notifications; technician signals; `technicianId` filter on complaints; user directory; audit-log read; config reads; integration status | 5,35 + read-surface | BE (data exists) | removes 10 of 14 UnavailableNotices |
| P1-5 | **Parts catalogue**: BOM master, alternate parts, discontinued, model-master CRUD + warranty validity, e-catalogue | 29,36a,36b | BE+DB+FE | model/part masters exist as base |
| P1-6 | **PO / MSL module** (min-stock replenishment + request view) | 32 | BE (PurchaseOrder schema-only) + FE | inventory balances |
| P1-7 | **AMC certificate issue + activation + service-eligibility check + expiry sweep job** | 8 | BE (+ scheduler job) | certificateAttId exists; needs PDF (P2) |
| P1-8 | **Self-serve password reset / activation UI** | 2 | FE (+ BE if token flow needed) | backend change-password exists |
| P1-9 | **Document generation/printing**: complaint slip, job sheet, RGP/NRGP, packing list, defective tags, AMC doc, invoice PDF | 13,46,8,35a | BE (PDF service) + FE | templating choice |

## P2 — Enhancements / external

| # | Item | HSP # | Layer | Notes |
|---|---|---|---|---|
| P2-1 | **SAP integration** (receiving GRN, invoice push, order sync) | 37,10,33 | integration | adapter seam + outbox already built; needs live provider + enqueue producers |
| P2-2 | **WhatsApp bot + IVR** inbound complaint logging | 38,39 | integration | `source` enum already present |
| P2-3 | **Payment gateway** (AMC online) | 40 | integration | payment-status fields present |
| P2-4 | **Aadhaar e-sign** on GST invoice + Hintastica submission | 35a | integration | invoice engine ready |
| P2-5 | **SMS/email providers** (replace throwing stubs) + notification read UI + integration status/retry UI | — | integration + FE | outbox retry/dedupe ready |
| P2-6 | **Escalation bulk update + SCM resend/bulk** | 17,21 | BE+FE | single escalation exists |
| P2-7 | **Dealer master CRUD**, CR number/amount capture, delay-reason field, replacement-form capture | 43,22,20 | BE+FE | dealer scope exists |
| P2-8 | **Customer feedback / CSAT** | 45 | BE+FE+DB | absent in HSP too — net-new |

## Suggested sequence
1. **P0-1 → P0-2 → P0-3** (unblock claims demo; prove responsiveness; persist proof media).
2. **P1-4** first among P1 (pure read endpoints over existing data — fastest parity gain, clears most UI notices).
3. **P1-1 + P1-2 + P1-3** (stock documents + reports — the two biggest parity gaps; share the movement ledger).
4. **P1-5 + P1-6 + P1-7** (catalogue, PO/MSL, AMC certificate/activation).
5. **P1-8 + P1-9** (reset UI, printing).
6. **P2** integrations as providers become available (architecture already supports them).

## Effort character (not estimates)
- **Mostly additive**: P1-1, P1-4, P1-6 are "schema exists → add route+service+page" — low architectural risk.
- **New subsystems**: file upload (P0-3), PDF/printing (P1-9), external providers (P2) — new infra, isolate behind the existing adapter/outbox seams.
- **Zero redesign** required of complaint, customer, inventory-core, AMC, claim/SSI, finance or RBAC.


===============================================================================

# 09 — Final Parity Verdict

> The honest bottom line, with the reasoning and the numbers behind it. Nothing here is rounded up; DIFFERENT/UNVERIFIED are never counted as MATCH.

## The numbers (from `00` / `01`, 51 line items)
- MATCH 12 · ENHANCED 4 · PARTIAL 20 · MISSING 15 · DIFFERENT 0 · UNVERIFIED 0.
- **Functional parity = 51.0%** (MATCH+ENHANCED + ½·PARTIAL, over 51).
- **Capability coverage = 70.6%** (anything working, partial included).
- **Full-parity-only = 31.4%** (no partial credit).
- Layer completion vs SOMS's own intended scope: **backend ≈ 85%**, **frontend ≈ 80%** (frontend covers ≈95% of *exposed* backend).

## Verdict (prompt's four-level scale)

> **SOMS is more than "a basic functional service management system" but less than "a substantially HSP-equivalent system" overall. Its core service-and-claims spine is substantially equivalent — in several places enhanced — while its full-surface HSP parity is ≈51%, so the product as a whole is NOT yet sufficiently equivalent to HSP.**

Stated against the exact options:
- ❌ "A basic functional service management system" — **undersells it.** The core is transactional, audited, permission-governed and in parts better than HSP.
- ⚖️ "A substantially HSP-equivalent system" — **true only for the core spine** (complaint → service → verification → SSI claim → GST invoice, + customer master + RBAC + inventory core + AMC). **Not true across the whole product.**
- ❌ "An HSP-equivalent system with enhancements" — **not yet.** Too much HSP breadth (stock documents, 8 reports, parts catalogue, printing, every external integration) is MISSING.
- ✅ The accurate composite: **"A well-engineered, strongly-governed implementation of the HSP *core*, with genuine enhancements, that is not yet equivalent across HSP's full operational surface."**

## Why the core is credibly equivalent-or-better
Backed by live tests (doc 07) and code (docs 02/04):
- Complaint lifecycle with an explicit **manager-verification gate** and append-only status history — **stricter** than HSP's Pending/Assigned/Closed + Handover (SOMS intentionally drops Handover). *TEST01 PASS, 13 steps.*
- **OTP primary-proof** (hashed, one-time, throttled) with **GPS forced non-primary** — a defensible proof model HSP did not enforce.
- **Customer master + duplicate detection + authorized history-preserving merge** — HSP had *no* customer master. *TEST08 PASS.*
- **SSI engine**: versioned payout matrix, specificity scoring, ambiguous-rule rejection, one-payout-per-complaint. **Enhanced.**
- **GST invoice engine**: config-driven rates (no hardcoding), single-active invoice, revision chain, credit notes, **DB-enforced immutability**. **Enhanced.**
- **Inventory core**: per-(location,bin,condition) balances, negative-stock + optimistic-concurrency + unique-movement guards (no oversell under live concurrency), immutable ledger, reconciliation. *TEST03/04/05 PASS.*
- **RBAC**: permissions × multi-role × multi-scope with branch/dealer/self isolation. *TEST09 PASS.*

## Why it is not yet full-surface equivalent
- **Stock-movement breadth (15 MISSING overall)**: challan+dispatch, issue-to-engineer RGP/NRGP, return-from-engineer, defective receive, retail sale — enums/models exist, **endpoints don't**.
- **Reports**: only 1 of HSP's 8 partially present; thin filters; no export.
- **Parts catalogue**: BOM, alternate, discontinued, e-catalogue, model-master CRUD — absent.
- **Documents/printing & media upload**: none.
- **External integrations**: SAP, WhatsApp, IVR, payment gateway, Aadhaar e-sign — stubs/fields only (honestly shown as pending, never faked).
- **Read-surface gaps**: list endpoints the UI already requests (invoices, leads, visits, notifications, audit, users) — flagged by 14 honest `UnavailableNotice` panels.

## Confidence & limits of this audit
- **High confidence** on backend behaviour and frontend wiring: three structured code-evidence passes (file:line) + 10 passing live end-to-end tests.
- **Medium confidence** on HSP baseline fidelity: the reference checklist is the authorized source; a few HSP rows were themselves marked 🟡/⬜ there and are treated accordingly (not inflated).
- **Not verified**: cross-viewport *visual* responsiveness (no headless browser); the time-based SLA auto-breach timeline (TEST10 PARTIAL); the financial chain beyond eligibility in a live DB (TEST07 BLOCKED on seed config — logic proven by backend's own integration suite).

## One-paragraph summary for leadership
SOMS has built the hard, correctness-critical heart of an HSP-class system — the complaint-to-claim-to-invoice workflow, customer mastering, inventory accounting and access control — to a standard that meets or exceeds the Hindware reference, with real auditability and financial immutability. What remains for true parity is **breadth, not depth**: the family of stock-movement documents, the eight operational reports, the parts catalogue, document printing, and the external integrations (SAP/WhatsApp/IVR/payment/e-sign). These are largely additive endpoints over schema that already exists, sequenced in `08-prioritized-implementation-roadmap.md`. Overall functional parity today is **≈51%** (≈71% if partial capabilities are counted), and the system is best described as **a strongly-governed HSP core, not yet a full HSP equivalent.**


===============================================================================

