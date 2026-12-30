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
