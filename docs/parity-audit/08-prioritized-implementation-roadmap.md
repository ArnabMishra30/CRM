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
