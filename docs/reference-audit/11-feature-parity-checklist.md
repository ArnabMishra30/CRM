# 11 — Feature Parity Checklist

> Updated 2026-12-05 from ML710 walkthrough. "Verified": ✅ Class A · 🟡 Class B · ⬜ Class C (not yet seen). Build scope = Stage 2, owner decides.

| # | Module | Feature | Verified | Build scope |
|---|--------|---------|----------|-------------|
| 1 | Auth | Login (User ID + password) | 🟡 | TBD |
| 2 | Auth | Reset Password | ✅ | TBD |
| 3 | Dashboard | Location Call Summary / Part Consumption report | ✅ | TBD |
| 4 | Dashboard | KPI widgets | ⬜ | TBD |
| 5 | AMC | AMC Leads (list, search, bulk up/download, edit) | ✅ | TBD |
| 6 | AMC | Sell AMC (CPD) | ✅ | TBD |
| 7 | AMC | AMC Userdata register + View Detail | ✅ | TBD |
| 8 | AMC | AMC Doc PDF (coverage + T&C) | ✅ | TBD |
| 9 | AMC | AMC Inventory (slab stock, model list, history) | ✅ | TBD |
| 10 | AMC | AMC Order / Purchase + Orderdata (SAP) | ✅ | TBD |
| 11 | Complaint | Log complaint (WhatsApp/call/IVR/manual) | ✅ | TBD |
| 12 | Complaint | Complaint View operations grid | ✅ | TBD |
| 13 | Complaint | Complaint slip + Job View | ✅ | TBD |
| 14 | Complaint | Customer No. Search | ✅ | TBD |
| 15 | Complaint | Engg Assign / ReAssign | ✅ | TBD |
| 16 | Complaint | Engg. Attendance | ✅ | TBD |
| 17 | Complaint | Escalated Complaints + HSP Response + Bulk Update | ✅ | TBD |
| 18 | Complaint | Job Video View | ✅ | TBD |
| 19 | Complaint | Part Condition Update | ✅ | TBD |
| 20 | Complaint | Replacement Form (CPD) / Create Inquiry | ✅ | TBD |
| 21 | Complaint | SCM Resend + Bulk | ✅ | TBD |
| 22 | Complaint | Update (CR No / CR Amount capture) | ✅ | TBD |
| 23 | Engineers | Add Engineer User (roster, activate/deactivate) | ✅ | TBD |
| 24 | Stock-In | Defective Receiving (from technician) | ✅ | TBD |
| 25 | Stock-In | Stock Return From Engineer (+RGP) | ✅ | TBD |
| 26 | Stock-Out | Defective Spare Challan (HSP/DSC) + Dispatch | ✅ | TBD |
| 27 | Stock-Out | HSP Retail Sale | ✅ | TBD |
| 28 | Stock-Out | Issue To Engineer (RGP/NRGP) | ✅ | TBD |
| 29 | Inventory | BOM Master (spare↔model catalogue, download) | ✅ | TBD |
| 30 | Inventory | Engineer Stock | ✅ | TBD |
| 31 | Inventory | Inventory View (Fresh/Faulty, bins) | ✅ | TBD |
| 32 | Inventory | MSL PO + request view | ✅ | TBD |
| 33 | Inventory | SAP Receiving Data + Receive/bin | ✅ | TBD |
| 34 | Reports | Complaint / Part-Used / Attendance / RGP(Issue) / Inward / MSL / Part-Pending / Transaction (8, filter→table) | ✅ | TBD |
| 34a | Reports | Rich filters (date-by Open/Close/TAT, Zone, Location, Status, Warranty, Brand, Group, Category, Company) | ✅ | TBD |
| 35 | HSP Claim | Monthly labour PI list (search Location/PI/Invoice), status Approved/Accepted | ✅ | TBD |
| 35a | HSP Claim | PI → **GST tax invoice to Hintastica** (CGST/SGST, HSN, Aadhaar e-sign) + per-complaint annexure | ✅ | TBD |
| 35b | HSP Claim | **SSI payout per closed complaint** (rate by call-type × warranty) | ✅ (rates = C18) | TBD |
| 36 | Parts Mgmt | Part Master (price/HSN/SAP Div/category/warranty/images) | ✅ | TBD |
| 36a | Parts Mgmt | Model Master (LOC) + Model/Labour/Other warranty with validity | ✅ | TBD |
| 36b | Parts Mgmt | BOM Master · Alternate Parts · Discontinued Parts · E-Catalogue (exploded PDF) | ✅ | TBD |
| 37 | Integrations | SAP sync | ✅ | TBD |
| 38 | Integrations | WhatsApp bot complaint logging | ✅ | TBD |
| 39 | Integrations | IVR complaint logging | ✅ | TBD |
| 40 | Integrations | Payment gateway (AMC online) | 🟡 | TBD |
| 41 | Warranty | Digital Warranty (WRN) | 🟡 | TBD |
| 42 | Masters | Customer master | ⬜ (no dedicated master in HSP role — customers live in complaint/AMC records) | TBD |
| 43 | Masters | Dealer master | ⬜ (dealer fields in Job View; no HSP master screen) | TBD |
| 44 | Masters | Product / model / part master + warranty | ✅ (Model Master LOC + Part Master + BOM) | TBD |
| 45 | Feedback | Customer feedback / CSAT | ⬜ (not found in HSP role) | TBD |
| 46 | Docs | RGP / NRGP / complaint slip / packing list / defective tags printing | ✅ | TBD |
