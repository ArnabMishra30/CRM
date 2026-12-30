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
