# 02 — Module Inventory

> Status: ✅ Verified (Class A) from live HSP session ML710 on 2026-12-05. **All 9 top modules now captured.**
> Perspective: this is the **HSP (service partner) role** view. Other role views (CPD/central, BPD, engineer app) are inferred from labels (Class B).

## Top-level modules
| # | Module | Purpose | Submenus | Class |
|---|--------|---------|----------|-------|
| 1 | **Dashboard** | Landing + call/part summary | Location Call Summary | A |
| 2 | **Call Creation** | AMC lead→sale, AMC user data, complaint view | AMC Leads · AMC Sell-CPD · AMC Userdata (CPD-BPD) · Complain View | A |
| 3 | **Inward Stock** | Receive spares back (defective / engineer return) | Defective Receiving (From Tech.) · Stock Return From Engineer | A |
| 4 | **Outward Stock** | Issue/dispatch spares (defective challan, retail, to engineer) | Defective Spare Challan (HSP/DSC) · HSP Retail Sale · Issue To Engineer | A |
| 5 | **Inventory** | Stock & AMC stock, BOM catalogue, POs, SAP receiving | AMC Inventory · AMC Order-CPD (Purchase) · AMC Orderdata · BOM Master · Engineer Stock · Inventory View · MSL PO · SAP Receiving Data | A |
| 6 | **Complaint Info** | Complaint lifecycle, engineers, escalations, replacement | Add Engineer User · Complaint View · Customer No. Search · Engg Assign · Engg ReAssign · Engg. Attendance · Escalated Complaint(s) HSP · Job Video View · Part Condition Update · Replacement Form (CPD) · SCM Resend · SCM Resend Bulk · Update | A |
| 7 | **Reports** | Reporting (tabular, no charts) | Complaint Report · Complaint Report Part Used · Engineer Attendance Report · Engineer Issue Report · Inward Report · MSL Request Report · Part Pending Report · Transaction Report | A |
| 8 | **HSP Claim** | Monthly labour-reimbursement claim (PI → GST invoice to Hintastica) | CPD Labour Claim PI (HSP View) | A |
| 9 | **Parts Management** | Spare/model master data | Alternate Parts · BOM Master · Discontinued Parts · E Catalogue View · Model Master (LOC) · Part Master | A |
| 10 | **Reset Password** | Change password (standalone) | — | A (exists) |
| 11 | **Logout** | End session | — | A |

## Functional domains (grouping of the above)
1. **AMC (Annual Maintenance Contract)** — lead capture → sell → user data/doc → AMC stock (slabs) → AMC purchase order → SAP sync. (Call Creation + Inventory.)
2. **Complaint / Service management** — log (WhatsApp bot / call / IVR) → assign engineer → job sheet → close/handover → escalate → replacement/SCM resend. (Complaint Info + Call Creation.)
3. **Spare-parts logistics** — SAP inward → inventory (location & engineer) → issue to engineer (RGP/NRGP) → defective return → defective challan to CPD/warehouse → retail sale. (Inward/Outward Stock + Inventory.)
4. **Engineer/technician management** — add user, attendance, assign/reassign. (Complaint Info.)
5. **Reporting & claims** — 8 tabular reports (complaint/parts/attendance/RGP/inward/MSL/transaction) + **HSP Claim**: monthly Proforma Invoice (PI) of approved labour payouts on closed complaints, billed as a GST tax invoice to Hintastica Pvt Ltd. (Reports + HSP Claim.)
6. **Master data (Parts Management)** — Part Master, Model Master (LOC), BOM (spare↔model), Alternate Parts, Discontinued Parts, E-Catalogue. Carries pricing, HSN, SAP codes, and **model/part/labour warranty** (valid-from/to).

## Key reference codes & vocabulary (Class A unless noted)
- **HSP** = Hindware Service Partner (the logged-in location, e.g. `ML710`). **HSPM/HSPU** = HSP Master/User.
- **CPD / BPD** = divisions (CPD throughout appliances flows; BPD appears with AMC & BOM). [Exact expansion = B; likely Consumer/Building Products Division — confirm.]
- **Company codes:** `2000`, `4000`, `6000`. `4000` is verified on Part/Discontinued Parts masters (sanitaryware/faucets lines → `4000`); `2000/6000` on appliance engineer records. [Exact entity mapping = B.]
- **Brands:** `HINDWARE`, `BENELAVE`, `QUEO`, `ALCHYMI` (report/BOM filters). Model lines incl. MAESTRO, LARA, BLAMONT, ODYSSEY.
- **Division (two senses):** product division `SW` (Sanitaryware) / `FAUCETS` / CPD / BPD **vs** numeric **SAP Division `12`** on Part Master. "Product Group" filter = "Division"; "Product Category" = "Range".
- **HSP Claim:** `PI` = Proforma Invoice (`PILC`+loc+serial); tax invoice `SA/26-27/##`; **SSI Claim** = per-complaint labour-payout approval; **Hintastica Pvt Ltd** = billing counterparty; HSN `9987` (labour), `39222000` (seat-cover part).
- **Locations:** HSP `ML710` (SUVRA APPLIANCES), Parent `Kolkatta`; warehouse `ML874` (HHIL/HPL WH).
- **Division/Brand seen:** `Hindware Appliances-KAG` (Kitchen Appliances) — Chimneys, Cooktops, Hobs, Cooker Hoods, Water Heaters. BOM also carries sanitaryware/faucet brands (ALCHYMI, BENELAVE).
- **Call/complaint channels:** `WhatsAPP_BOT CPD`, `call`, `IVR-VB`, `WhatsAPP (Service request-SR)`.
- **Internal users:** `HSILUSR####` (Hindware care-desk users) appear as escalation source/"Logged By".

## ID / document formats (Class A — structure only, no customer data stored)
| Entity | Format | Example pattern |
|--------|--------|-----------------|
| Complaint No | `I<L>######` (letter varies by month: IL, IK, IJ, ID…) | IL0##### |
| AMC No | `AMC` + YYMM + serial | AMC2612###### |
| AMC Lead | `LDAMC` + YYMM + serial | LDAMC2612###### |
| AMC Order | `ODAMC` + YYMM + serial | ODAMC2612###### |
| Escalation ticket | `ESC` + YYMM + serial | ESC2611###### |
| SCM/Goods Job No | `GD######` | GD0##### |
| Issue-to-engineer | `ME######` | ME4##### |
| Stock return (engineer) | `RFE` + serial | RFE260##### |
| Defective challan | `RML` + loc + serial | RML710261100### |
| Retail sale doc | `RS` + serial | RS250##### |
| MSL PO | `<loc>PO####` | ML710PO0001 |
| HSP Claim PI | `PILC` + loc + serial | PILC0710260##### |
| HSP tax invoice | `SA/<FY>/##` | SA/26-27/## |
| SAP inward doc | 10-digit | 1193######## |
| Customer ID | `C########` | C0####### |
| Engineer App ID | 4-digit | 7125, 9091, 9159 |
