# 06 — Claims & Financial Workflow

> Deliverable 6. How closed service turns into money: SSI payout → monthly Proforma Invoice → approval → GST tax invoice → payment, plus the correction/cancellation paths.
> Tags: ✅[V] · 🧩[O] · 💡[P] · ❓[U]. `D-xx` → [07](07-business-decision-register.md).

---

## 1. The money chain (overview)

```mermaid
flowchart TD
    CL["Complaint Closed + Verified ✅🧩"] --> EL{"Claim-eligible?<br/>(closed+verified,<br/>within period) 🧩"}
    EL -->|No| X["Not claimable<br/>(reason logged) 💡"]
    EL -->|Yes| SSI["SSI payout per line<br/>= matrix(call-type × warranty × category?) 🧩"]
    SSI --> REV{"SSI review ✅"}
    REV -->|Rejected| COR["Correct / resubmit ❓D-19"] --> SSI
    REV -->|Approved| PI["Monthly Proforma Invoice (PI)<br/>roll-up by claim period ✅"]
    PI --> APP{"PI approved? ✅"}
    APP -->|Rejected| COR2["Correct PI ❓D-19"] --> PI
    APP -->|Approved + Accepted=YES ✅| INV["GST Tax Invoice → Hintastica ✅"]
    INV --> PAY["Payment received + tracked ❓D-17"]
    INV --> CANREV["Cancel / revise invoice ❓D-20"]
    PAY --> INC["Technician incentive release<br/>(HR, later) 🧩D-18"]
```

---

## 2. What is verified vs added
| Element | Status |
|---------|--------|
| PI list per location; search by Location/PI/Invoice ✅ | [V] |
| PI → GST tax invoice to **Hintastica Pvt Ltd** (CGST/SGST 9%, HSN 9987, Aadhaar e-sign, DOC-UID) ✅ | [V] |
| Per-complaint annexure: call type, dates, category, model, labour warranty, **SSI Claim=Approved**, **Payout** ✅ | [V] |
| PI status **Approved**, **Accepted=YES** ✅ | [V] |
| **Configurable SSI payout matrix** 🧩 | [O] (rates themselves = ❓D-18) |
| **Claim rejection & correction** 🧩 | [O] — no reject path seen in Stage 1 |
| **Invoice cancellation / revision** 🧩 | [O] — not seen |
| **Claim & payment history** 🧩 | [O] — PI history seen ✅; payment tracking ❓D-17 |

---

## 3. Workflows (9-attribute format)

### W-CLM-01 · Determine claim eligibility 🧩[O] → D-07/D-19
- **Trigger:** Complaint reaches **Closed + Verified**.
- **Role:** System computes; HSP reviews.
- **Preconditions:** Manager-verified closure (G1); within the claim period.
- **Steps:** (1) Check closed + verified + job report/evidence complete → (2) determine **labour warranty (IN/OUT)** and **service call type** → (3) mark **Eligible** (or **Not-claimable** with reason).
- **Status:** claim line → **Eligible / Not-claimable**.
- **Approval:** verification gate.
- **Notifications:** 💡 HSP summary of eligible lines.
- **Exceptions:** reopened/ cancelled complaint → eligibility withdrawn (link W-CMP-11, D-20).
- **Audit:** 🧩 eligibility inputs.

### W-CLM-02 · Compute SSI payout (configurable matrix) 🧩[O] → D-18
- **Trigger:** Eligible claim line.
- **Role:** System (matrix); CPD/central owns rates.
- **Preconditions:** Payout matrix configured.
- **Steps:** (1) Look up **payout = f(service call type × labour warranty × product category?)** 🧩 → e.g. SR ₹200/₹375, FOC-uninstall ₹250 ✅ (illustrative) → (2) attach payout to line.
- **Status:** line → **Priced**.
- **Approval:** SSI review (W-CLM-03).
- **Notifications:** —.
- **Exceptions:** no matching rate → flag for manual pricing ❓D-18.
- **Audit:** 🧩 rate version used (rates change over time → version the matrix 💡).

### W-CLM-03 · SSI review (approve/reject line) ✅[V] (reject path ❓D-19)
- **Trigger:** Priced claim line.
- **Role:** CPD/central approver (HSP sees result ✅; approval upstream — B6).
- **Steps:** (1) Review line + evidence → (2) **SSI-Approved** ✅ / **SSI-Rejected** (+reason ❓).
- **Status:** **SSI-Approved / SSI-Rejected**.
- **Approval:** this *is* the approval.
- **Notifications:** 🧩 HSP on reject.
- **Exceptions:** rejected → correction (W-CLM-06).
- **Audit:** 🧩 approver, verdict, reason.

### W-CLM-04 · Generate monthly Proforma Invoice ✅[V]
- **Trigger:** Period close (monthly ✅).
- **Role:** HSP/System.
- **Steps:** (1) Roll up all **SSI-Approved** lines for the claim period → (2) create **PI** (`PILC…` ✅) with total amount, call count → (3) submit for approval.
- **Status:** PI → **Generated → Submitted**.
- **Approval:** W-CLM-05.
- **Notifications:** 🧩 approver queue.
- **Exceptions:** zero eligible lines → no PI.
- **Audit:** 🧩 lines included, totals.

### W-CLM-05 · PI approval → GST tax invoice ✅[V]
- **Trigger:** Submitted PI.
- **Role:** CPD/Finance approves; HSP issues invoice.
- **Steps:** (1) **Approve** PI ✅ (Accepted=YES ✅) → (2) HSP generates **GST tax invoice** to Hintastica — CGST/SGST 9%, HSN 9987, GSTIN/PAN both sides ✅ → (3) **Aadhaar e-sign** + DOC-UID ✅.
- **Status:** PI → **Approved → Invoiced**.
- **Approval:** PI approver (financial).
- **Notifications:** 🧩 HSP + finance.
- **Exceptions:** rejected PI → W-CLM-06.
- **Audit:** 🧩 approver, invoice no, signer, timestamp.

### W-CLM-06 · Claim rejection & correction 🧩[O] → D-19
- **Trigger:** SSI line or PI rejected.
- **Role:** HSP corrects; approver re-reviews.
- **Steps:** (1) Review reject reason → (2) fix (evidence, pricing, line removal) → (3) **resubmit**.
- **Status:** **SSI-Rejected → Eligible**; **PI Rejected → Generated**.
- **Approval:** re-approval required.
- **Notifications:** 🧩 on resubmit.
- **Exceptions:** repeated rejects → escalate.
- **Audit:** 🧩 before/after, reason, actor.

### W-CLM-07 · Invoice cancellation / revision 🧩[O] → D-20
- **Trigger:** Error found after invoicing, or a complaint reopened/cancelled post-claim.
- **Role:** Finance (restricted).
- **Preconditions:** Invoice exists; GST rules for credit note apply ❓D-20.
- **Steps:** (1) Raise cancellation/revision with reason → (2) issue **credit note / revised invoice** per GST ❓D-20 → (3) adjust claim line + payment.
- **Status:** invoice → **Cancelled / Revised**.
- **Approval:** finance (dual-control 💡).
- **Notifications:** 🧩 finance + Hintastica.
- **Exceptions:** already paid → reconcile payment (W-CLM-08).
- **Audit:** 🧩 original→revision link, GST doc, approver (statutory).

### W-CLM-08 · Payment tracking & history ❓[U] → D-17
- **Trigger:** Payment received from Hintastica against an invoice.
- **Role:** Finance.
- **Steps:** (1) Record receipt (date, ref, amount) → (2) match to invoice (full/partial ❓D-17) → (3) maintain **claim & payment history**.
- **Status:** invoice → **Partially Paid / Paid**.
- **Approval:** finance.
- **Notifications:** 🧩 HSP on settlement.
- **Exceptions:** short payment / TDS deduction ❓D-17 → variance note.
- **Audit:** 🧩 receipts, matching, variances.

### W-CLM-09 · Incentive release gate (HR, later) 🧩[O] → D-18
- Technician incentives are **released only after** service verification + claim approval (link to [02](02-module-workflows.md) W-HR-02). Documented here as the financial dependency; **built in a later phase**.

---

## 4. Key financial rules to lock (see [07](07-business-decision-register.md))
- **D-18** — who owns/edits the SSI payout matrix; its dimensions; versioning; is it configurable per location?
- **D-19** — SSI/PI rejection reasons + correction window.
- **D-20** — invoice cancellation/revision policy (GST credit note, time limits).
- **D-17** — payment tracking granularity (partial, TDS), and whether this CRM records payments or just mirrors Hintastica's remittance.
