# 05 — Business Workflows

> Status: 🟡 Partially verified from ML710 session, 2026-12-05. Steps confirmed by screen existence (A); ordering/triggers partly inferred (B). Confirm end-to-end by following one live record (view-only).

## 1. Complaint / Service lifecycle — A (screens) / B (sequence)
1. **Log complaint** — via WhatsApp bot / call / IVR, or HSP manually. (Logged By, Call Type, Service Call Type, IVR Language captured.) → Status **Pending**.
2. **Assign engineer** — Complaint Info › Engg Assign (per-row Assign dropdown). → **Assigned**. (Engg ReAssign to change.)
3. **Engineer executes** — visit, job sheet, parts consumed, images (Product/Invoice/FOC/Customer Invoice), "Updated via App?", Work Done, Solution.
4. **Close / Handover** — → **Closed** / **Handover**; CR No + CR Amount Received captured in *Update* screen.
5. **Escalation (parallel)** — if TAT breached → Escalated Complaint(s) HSP ticket (ESC…); HSP responds (Pending Reason + Remark + Expected Closure Date).
6. **Replacement (if needed)** — Replacement Form (CPD): upload images/technical report/job sheet/invoice/video → Create Inquiry.
7. **SCM Resend** — resend goods/job to SCM (GD… job nos), single or bulk.

## 2. AMC lifecycle — A (screens)
Lead (AMC Leads, BPD/CPD, Interested?) → **Sell** (AMC Sell-CPD by Customer Mobile) → recorded in **AMC Userdata** (pack, customer, product, payment) → **AMC Doc** PDF issued (coverage + T&C). Stock side: HSP holds **AMC Inventory** slabs, replenished via **AMC Order (Purchase)** → **AMC Orderdata** → SAP (Doc/Invoice).

## 3. Spare-parts logistics — A (screens)
SAP inward (**SAP Receiving Data** → Receive + bin) → **Inventory View** (Fresh/Faulty) → **Issue To Engineer** (RGP/NRGP) → engineer consumes on complaint → **Defective Receiving (from tech)** back → **Stock Return From Engineer** / **Defective Spare Challan** out to CPD/warehouse (ML874). **MSL PO** triggers replenishment; **HSP Retail Sale** for counter sales.

## 4. Engineer management — A
Add Engineer User (roster, Active/Deactive) → Engg. Attendance (P/A) → Engg Assign/ReAssign on jobs.

## Lifecycles still to verify end-to-end (C)
Customer registration (where created — via complaint/AMC?), Dealer management (dealer fields appear in Job View but no dealer master screen seen), Product registration (WRN/warranty registration — WRN fields seen but creation screen not), Installation completion, Service completion exact gating, Complaint closure authority, Customer feedback (no feedback/CSAT screen seen yet — check Reports).
