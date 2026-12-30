# 04 — Form Fields & Data Structure

> Status: ✅ Key entities verified (Class A) from ML710 session, 2026-12-05. **No real customer data stored** — field names, types and ID formats only; example values are masked/representative.
> Field-type legend: text · num · date · datetime · select · file · lookup · readonly/computed.

---

## A. AMC — Sold AMC record ("AMC User Data" + View Detail) — Class A
| Field | Type | Notes |
|-------|------|-------|
| AMC No. | readonly | `AMC`+YYMM+serial |
| AMC Pack | lookup | e.g. "514939 Slab (12 Months / 2199.00 INR)" |
| AMC Amt / AMC Price | currency | |
| Cover Duration | date→date | start → end (1/2/3 yr) |
| Sell-By | text | HSP/service centre name |
| Sell-By Date | datetime | |
| Status | select | **Completed** seen |
| Company | code | 2000 |
| **Customer** | — | Name, Mobile, Alt. Mobile, State, City, Pincode, Address |
| **Product** | — | Model (+code), Brand, Product Group, Product Category, Product Sub-Category, Product Serial |
| **Payment** | — | Payment Mode (CASH / Online), Payment Status (Completed) |

### AMC Pack catalogue (from AMC Doc PDF coverage table) — Class A, product reference
- 1-year slabs: **514938, 514939, 514940, 514941, 524198** (prices ~1770–2399 INR)
- 2-year slabs: **525190, 525191, 525192, 525193, 525202** (~4362 INR)
- 3-year slabs: **525203, 525204, 525205, 525206, 525216**
- Applies to Cooktop / Hobs / Chimney (Standard, Island, Auto-clean variants).
- AMC Doc PDF has: invoice header (HHIL), customer block, product block, pack+coverage table (Covered / Not Covered), **20-clause Terms & Conditions**.

## B. AMC Lead ("AMC Lead Data") — Class A
| Field | Type | Notes |
|-------|------|-------|
| Lead ID | readonly | `LDAMC`+YYMM+serial |
| Lead Date/Time | datetime | |
| Company | select | **BPD / CPD** |
| Mobile | text(10) | |
| Customer Info | text | Name, City, State |
| Interested? | select | YES / (No/…) |
| Status filter | select | **Open (All)**, … |
| Bulk | file | **Download** / **Upload** (CSV/XLSX) |

## C. AMC Order (Purchase) ("AMC Order Data" + detail) — Class A
| Field | Type | Notes |
|-------|------|-------|
| Order No | readonly | `ODAMC`+YYMM+serial |
| Order Date | datetime | |
| Company Code | select* | required (2000 …) |
| Order Status | select | Completed |
| Order list line | — | AMC Pack, Price, Qty, Total Price, **Tax Amt**, Total Amt |
| Totals | computed | Sub Total, Total Tax, Grand Total |
| Payment | — | Mode (Online), Status (Completed), Payment Ref |
| SAP Status | readonly | SAP Doc #, Invoice # |

## D. Complaint / Service job ("Complaint View" grid + Job View + slip) — Class A
Grid columns: Location · Parent Location · Complaint No · Call Type · Company · Division · Brand · Range · Product · Model · Customer Name · Mobile No · Address · Login Date · Close Date · Warranty · Status · Logged By · Engineer · Work Done · (per-row) View · Updated via App? · JobSheet Print · Invoice Image · FOC Image · Customer Invoice Image · CR Upload · Jobsheet Doc · Remark Update · Status (History) · Assign To (History) · CC Action · Escalation History.

Job View fields: Complaint No · Complaint Date & Time · Solution Given · Location · Parent Location · Dealer Name/Code/Mobile · Shop Name · Product Name · Product Model Name · Company Name · Division Name · Brand Name · Range Name · **Warranty Status (IN/OUT)** · Bill Purchase Date · Bill Expiry Date · **Defect Reported** · Discount Status/Remark · **IVR Language (Hindi…)** · **Service Call Type (Installation Call / Service…)** · Panel Type / Updated By · Sales Channel · Customer WRN Details (Location Code, WRN No, WRN Date).

Complaint slip adds: Warranty Upto · Purchase Date · A.M.C Upto · Serial No · Date of Installation · Problem Reported · Problem Observed · (1) Old PCB No (2) Old PCB No (3) Product Make · New Product No / New No · Components Replaced · Solution · Conveyance Voucher No · engineer & customer signatures.

## E. Engineer / Technician user ("System Eng Users Details" / Attendance) — Class A
| Field | Type | Notes |
|-------|------|-------|
| Login Id | text | often mobile no. |
| User Name | text | |
| User Type | select | **Engineer** (others likely) |
| App.ID | num | 4-digit (7125, 9091…) |
| Email | email | |
| Mobile / Phone No | text | |
| Company Code | code | 2000/6000 |
| Location | lookup | HSP |
| State / City / Pincode | text | |
| Status | select | **A** (Active) / **D** (Deactive) |
| Attendance | select | **P** (Present) / A |

## F. Escalation ("Escalated Complaints (HSP)" + HSP Response) — Class A
| Field | Type | Notes |
|-------|------|-------|
| Ticket No | readonly | `ESC`+YYMM+serial |
| Ticket Status | select | **Open** |
| Type | select | **Normal** |
| Escalation Date / Expected Closure Date | date | |
| Complaint No | lookup | links to complaint |
| Escalated By | readonly | `HSILUSR####` |
| Source of Escalation | readonly | e.g. "Care Desk at Call" |
| Reason of Escalation | text | e.g. "Technician not visited as per TAT" |
| **Pending Reason of Escalations** | select* | required |
| Expected Closure Date | date | |
| **HSP Remark** | textarea* | required |
| Escalation History | timeline | status + "Time elapsed" (e.g. 5D 22H 5M) |

## G. Spare parts — Inventory / stock (BOM, Inventory View, Engineer Stock, SAP Inward) — Class A
- **BOM Master** (55,321 rows): Brand · Product Group · Product Category · Product Sub-Category · Model Name (MM) · Material Description (MM) · Product SAP Code · Product Catalogue Code (MM) · Spare SAP Code · Spare Description · **Spare Discontinued? (Yes/No)** · Status (Active).
- **Inventory View** (per location): Part ID · Material Company Code · Material Code · Material Description · Storage Bin Location 1/2 · Total Stock (**Fresh Qty / Faulty Qty**) · Issue To Engineer (Fresh/Faulty) · Issue To Distributor (Fresh/Faulty).
- **Engineer Stock**: Part ID · Material Company Code · Material Code · Material Description · Unit Price · Fresh Qty.
- **SAP Inward Invoice**: Document No · Date · Type (YWWT) · Order No/Date · LR No · Truck No · Party Code/Name · line (Item Code, Item Description, Bill Qty, MRP, Gross Amt, **SGST/CGST/IGST**, Bill Amount, Status) · **Storage Bin Location 1\*** (required on Receive) / 2.
- **Stock Return / Issue (RGP)**: Doc/Issue No · Date · WBS Element · From/To · Technician Company Code · **Type RGP/NRGP** · Status (pending/Received) · SAP Doc/Challan · Courier Details.
- **Defective Spare Challan (outward)**: Challan No · Company · Create Date · From/To Location · Status (Pending to Dispatch / Received) · Packing List · Defective Tags · Settled?.

## H. Retail Sale (HSP) — Class A
Doc No (`RS…`) · Entry Date · Location Name · Customer Name · Customer Mobile · Customer Email · View Document.

## I. MSL PO — Class A
MSL PO No (`<loc>PO####`) · SAP DOC No · PO Date · Transaction ID/Date · lines (CRM Part ID, Item Code, Item Description, Qty) · Payment Term.

## J. HSP Claim — Labour Claim Proforma Invoice (PI) — Class A
**List grid:** PI No (`PILC`+loc+serial) · Location Name/Code · PI Create Date/Time · PI For Year/Month · Total Amt (₹) · **Status (Approved)** · **Accepted? (YES)** · Invoice No (`SA/<FY>/##`) · View Details · View Doc.

**PI / Tax-Invoice document:**
| Block | Fields |
|-------|--------|
| Header | Invoice No, Invoice Date, PI No, PI Date, **Claim Period** (month, year), **Taxpayer Type** (Regular) |
| From (HSP) | Legal name, address, **GSTIN**, **PAN** |
| Billed To | **HINTASTICA PRIVATE LIMITED**, address, GSTIN, PAN |
| Line item | Particulars ("…maintenance, repair & installation services WH"), **HSN 9987**, **Call Count** (=qty), Amount |
| Tax | **CGST @9%**, **SGST @9%**, Grand Total (₹), Amount in words, Place of Supply |
| Sign | Authorised signatory — **Aadhaar e-sign** (name + IST timestamp), **DOC-UID** |

**Annexure (per claimed complaint):** Complaint No · **Service Call Type** (Service request-SR / Product Uninstallation-FOC …) · Login Date · Closing Date · Category · Subcategory · Model · **Labour Warranty (IN/OUT)** · Final TAT · **SSI Claim (Approved)** · **Payout** (₹; rate by call-type+warranty — e.g. SR ₹200/₹375, FOC uninstall ₹250). Footer: Total Complaint(s) + total ₹.

> Business logic: only **closed** complaints are claimable; each line is approved (SSI Claim) with a payout rate; approved lines roll into the monthly PI → GST invoice to Hintastica. Key Stage-2 data: a **payout-rate matrix** keyed on service-call-type × warranty-status × (product category?).

## K. Parts Management — master data — Class A
| Master | Key fields |
|--------|-----------|
| **Part Master** (2195 pp) | Material Id · Material Code · Group (SW…) · Material Description · **Company Code (4000)** · **Ex-Factory Price** · **Sale Price** · **SAP Division (12)** · **HSN Code** (e.g. 39222000) · **Part Category** (A/B…) · **Part Warranty** (popup: months, Valid From, Valid To) · Status (Active) · discontinued? (No) · Images (up to 5) |
| **Model Master (LOC)** (8025 pp) | Catalogue Code · Material Code · Material Description · **Product Model Name** · Product Category · Product Subcategory · Brand · Product Group · Company · **Free Installation? (YES/NO)** · **Model Warranty + Labour Warranty** (popup: months each, Valid From/To) · **Other Warranties** (popup; often none) · Status (A/D) |
| **BOM Master** | (see §G) spare↔model, 55,321 rows |
| **Alternate Parts Master** (93 pp) | Main Partcode · Main Part Name · **Alternate Partcode** · Alternate Part Name · Status (Active) · Entry Date |
| **Discontinued Parts Master** (539 pp) | Partcode · Company Code (4000) · Division (SW/FAUCETS) · Part Name · **Remark** ("Can Not be arranged, declared by sourcing") · Status (A) · Entry Date |
| **E-Catalogue** | Product Catalogue No · Product SAP code · Description · Download Catalogue → PDF (SAP code, Catalogue No, **Service Part Code**, Description, Image per spare) |

> Warranty model (Stage-2 input): **three warranty layers** — Model warranty, Labour warranty (Model Master), and Part warranty (Part Master), each with validity dates. "Other Warranties" is an extensible slot (usually empty).

## L. Report filter forms — Class A (filters only; output grids not run)
See [08-reports-and-analytics.md](08-reports-and-analytics.md) §2 for the per-report filter list. Common controls: date-range (From/To, default today), Location (single or multi-select), Status, Warranty Status (IN/OUT), Brand (multi), Product Group (=Division), Product Category (=Range), Company Code, Zone, Engineer, Product, Part Name.

---
### Not yet captured (Class C)
Create/edit forms' **validation rules** (observe without submitting), full dropdown value lists (Pending Reason of Escalation, Call Type, Service Call Type, Panel Type, Discount Status), Part Pending Report filters, report output columns/totals, exact **payout-rate matrix** values.
