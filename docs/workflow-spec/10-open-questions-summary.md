# 10 — What Still Needs Your Input (concise)

> Deliverable 10. The short list. Full detail + recommended defaults in [07 — decision register](07-business-decision-register.md).
> You can reply to each as **"accept default"**, **"override: …"**, or **"defer"**. The 11 blockers (🔴) should be settled before architecture; the rest can be settled as we build each module.

## 🔴 Must settle before Prompt 2 (architecture)
1. **Payout/SSI matrix (D-18)** — the single biggest one. What dimensions set the payout (service-call-type × warranty × category?), who owns the rates, and should they be versioned/per-location? *(Please share the actual rate card if one exists.)*
2. **Closure model (D-05, D-07)** — OK to split into **Completed (technician) → Verified (manager) → Closed (CR captured)**, and make **manager verification mandatory before a complaint is claimable**? What does **Handover** mean?
3. **Proof of visit (D-11)** — GPS is not conclusive; confirm GPS **plus one of** {customer OTP, geotagged photo, customer sign-off}.
4. **SLA & delay alerts (D-13)** — SLA per service-call-type? Alert at 80% and on breach? Mandatory delay reason — agreed?
5. **Cancellation & reopening (D-06)** — cancel only before closure; reopening window (N days); what happens if a complaint is reopened after it was claimed?
6. **Customer & dealer access (D-01, D-02, D-21)** — duplicate-customer/merge rule; what a **dealer user** may do (register customers? log complaints? see only their own?); overall RBAC roles + record-level scoping.
7. **Scope of integrations (D-27, D-29, D-28)** — confirm: our **technician PWA is the new engineer app** (no existing one to integrate); **SAP = model the fields, no live sync initially**; **WhatsApp/IVR = stubbed adapters initially**.

## 🟠 Needed before the relevant module (not blocking architecture)
- Parts **request approval** authority/thresholds + alternate-part selection (D-15).
- **Inventory reconciliation** cadence + adjustment authority (D-14).
- **AMC expiry** reminder window + how a complaint under an **expired AMC** is treated (D-16).
- **Claim rejection/correction** reasons & window (D-19); **invoice cancellation/revision** (GST credit note) policy (D-20); **payment tracking** (partial/TDS) — does the CRM record payments (D-17)?
- **Customer feedback/CSAT** channel + dissatisfaction handling (D-09).
- **Technician performance** thresholds + blocking effect (D-12).
- **Warranty exceptions** (expired AMC, goodwill) + warranty computation source (D-30, D-17).
- **Audit-log** scope + retention (D-22).

## 🟢 Reference facts to confirm (quick)
- Company-code entity map — **4000 = sanitaryware/faucets** verified; what are **2000 / 6000**? And **CPD / BPD** = Consumer / Building-Bath Products Division? (D-26)
- Is **CPD the same as Finance/claims approver**, or separate? (D-24)
- One **Supervisor/Manager** role to start, or split? (D-25)

## Still open from Stage 1 (minor, not blocking)
- Login screen, report output grids, and other-role logins were not captured — see [../reference-audit/10-unverified-features.md](../reference-audit/10-unverified-features.md). None block the workflow.
