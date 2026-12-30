# 07 — Status Lifecycle

> Status: ✅ Core status values verified (Class A) from ML710 session; transition *rules* partly inferred (B) — confirm by watching one record move states.

## Complaint / Service job — Class A (values), B (transitions)
- **Status values seen:** `Pending` · `Assigned` · `Closed` · `Handover`.
- **Warranty status:** `IN` / `OUT` (drives chargeable vs free).
- Inferred flow (B):
```
Logged (Pending) → Engg Assign (Assigned) → [Engineer visit / job sheet / parts] → Closed
                                     ↘ Handover (transfer)        ↘ Escalated (parallel ticket)
```
- Logged via: WhatsAPP_BOT CPD · call · IVR-VB · WhatsAPP (Service request-SR).
- Service Call Type seen (Class A): **Installation Call**, **Service request-SR**, **Product Uninstallation-FOC** (FOC = free of cost). Others — B.
- Transition triggers to confirm (C): what sets Closed (CR capture? job sheet upload?), Handover meaning, who can close.

## Escalation ticket — Class A (values)
- **Ticket Status:** `Open` (→ closed/resolved — B).
- **Type:** `Normal` (others — B).
- Has **Expected Closure Date** + elapsed-time timer; closed via HSP Response (Pending Reason + Remark). TAT-driven (reason "Technician not visited as per TAT").

## AMC — Class A
- **AMC User / Order Status:** `Completed` (pending/failed states — B).
- **Payment Status:** `Completed`; Payment Mode: CASH / Online.

## Spare-parts documents — Class A
- **Defective Spare Challan (outward):** `Pending to Dispatch` → `Received`; plus **Settled?** flag.
- **Issue To Engineer:** `pending` → (received); Type `RGP` / `NRGP`.
- **Stock Return From Engineer:** `Received`.
- **SAP Receiving Data:** `Pending` → `Received` (on Receive + bin allocation).
- **Defective Receiving (from tech):** Mode `Pending to Receive` → received.

## Engineer user — Class A
- **Status:** `A` (Active) / `D` (Deactive). **Attendance:** `P` / `A`.

## AMC Lead — Class A
- **Status filter:** `Open (All)` (+ closed/converted — B). **Interested?** YES/No.

## HSP Claim (labour PI) — Class A
- **PI Status:** `Approved` (earlier states — e.g. Generated/Submitted/Pending — B).
- **Accepted?:** `YES` / (No — B).
- **SSI Claim** (per complaint line): `Approved` (Rejected/Pending — B).
- Flow (B): closed complaint → claimable line → SSI review (Approved + Payout) → rolled into monthly **PI** → **Approved/Accepted** → GST invoice issued to Hintastica.
- Only **closed** complaints are claimable; **Payout rate** depends on Service Call Type × Labour Warranty (IN/OUT).

## Parts / Model master — Class A
- **Part / BOM spare Status:** `Active`; **discontinued?** `No`/`Yes` (→ **Discontinued Parts Master**, status `A`, remark "Can Not be arranged, declared by sourcing").
- **Model Master Status:** `A` / `D`.
- **Warranty validity:** Model / Labour / Part warranty each carry months + **Valid From / Valid To** (`0000-00-00` = open-ended).

### To verify (C)
Exact ordered state machines and role-gated transitions for each entity above; terminal/cancel states; replacement-inquiry statuses; PI pre-Approved states; SSI rejection path.
