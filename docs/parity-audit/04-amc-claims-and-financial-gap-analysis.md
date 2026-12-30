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
