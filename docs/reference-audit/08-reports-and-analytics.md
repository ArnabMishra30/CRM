# 08 — Reports & Analytics

> Status: ✅ Verified (Class A) from ML710 session on 2026-12-05. Reports menu (8 items) + HSP Claim + Dashboard landing captured.
> Classification: **A** = directly verified · **B** = inferred · **C** = not accessible. Report *output grids* were not run (filters only, read-only) — output columns are **B** unless a row of data was seen.

## 1. Dashboard (landing + summary)
| Item | Finding | Class |
|------|---------|-------|
| Landing page after login | Plain page: heading **"Welcome to Hindware After Sales Service System"** — no KPI tiles/charts on the landing itself | A |
| **"Important Note!"** banner | Yellow strip under the menu on every page; **empty** (no notice text) in this session | A |
| Dashboard › **Location Call Summary** | Filter page (Date Range From/To, Location) → "Part Consumption Wise Report" body | A |
| KPI dashboard / charts | None observed — this portal is **tabular/report-driven, no graphical dashboard** | A (absence) |

## 2. Reports menu (8 reports — all "set filters → GO! → table" pattern)
All reports default both date fields to today and output an on-screen table (no chart). Export button not shown on the filter screens (see §3).

| # | Report (menu label) | Screen title | Filters | Output (purpose) | Class |
|---|---------------------|--------------|---------|------------------|-------|
| 1 | **Complaint Report** | Complaint Report | Filter Date By (**Open / Close / TAT Date**); Date From/To; **Zone**; **Location** (multi); **Status**; **Warranty Status**; **Brand** (multi); **Product Group** (=Division); **Product Category** (=Range); **Company Code** | Complaints list by period/zone/status/warranty/brand | A (filters) |
| 2 | **Complaint Report Part Used** | Complaint Report Part Used | Filter Date By (Open/Close); Date From/To; Product; Brand; Location; Company; Warranty Status; Product Group | Parts consumed against complaints | A (filters) |
| 3 | **Engineer Attendance Report** | Locationwise Attendance Report | Date From/To; Location; Engineer Name | Engineer attendance (P/A) by location/period | A (filters) |
| 4 | **Engineer Issue Report** | Engineer RGP Report | Filter Date By (**Challan / Receive Date**); Date From/To; Location; Status; Engineer Name | Spares issued to engineers via RGP; challan vs receive | A (filters) |
| 5 | **Inward Report** | InWard Report | Date From/To; Location; Product; Part Name; Engineer | Inward spare receipts | A (filters) |
| 6 | **MSL Request Report** | MSL Requests Report | Date From/To; Location (defaults to SUVRA APPLIANCES) | Min-stock-level replenishment requests | A (filters) |
| 7 | **Part Pending Report** | — | (filter screen not opened) | Pending parts (likely awaiting supply/receipt) | B (exists; listed in menu) |
| 8 | **Transaction Report** | Transaction Report | Date From/To; Location (**Please Select** — mandatory) | Stock/financial transactions by location | A (filters) |

**Filter vocabulary confirmed here (Class A):**
- **Status** dropdown exists on complaint reports (values per [07-status-lifecycle.md](07-status-lifecycle.md)).
- **Warranty Status** = IN / OUT (+ "All Warranty").
- **Brand** multi-select: **All Brands, HINDWARE, BENELAVE, QUEO** (ALCHYMI also seen in BOM brand column).
- **Product Group** is labelled **"All Division"** → Product Group ≈ Division.
- **Product Category** is labelled **"All Range"** → Category ≈ Range.
- **Zone** (All Zone) — geographic roll-up above Location.
- **Company Code** filter present (values 2000/4000/6000; see [02](02-module-inventory.md)).

## 3. HSP Claim (labour-reimbursement) — the partner's money module
Single screen: **"CPD Labour Claim PI - (HSP View)"** (PI = Proforma Invoice). Search by **Location / PI No. / Invoice No.**

**Grid columns (Class A):** `# · Location Name/Code · PI No. (PILC…) · PI Create Date/Time · PI For Year/Month · Total Amt. (₹) · Status (Approved) · Accepted? (YES) · View Details · Invoice No. (SA/26-27/##) · [View Doc]`

**How the claim works (Class A, from a sample PI document):**
1. HSP's **closed complaints** in a month are rolled up into a monthly **PI** (`PILC` + loc + serial), one per claim period (e.g. "October, 2026").
2. Each complaint line carries a **SSI Claim** verdict (**Approved**) and a **Payout** amount; payout varies by **Service Call Type** + **Labour Warranty** (e.g. Service request-SR ₹200–₹375; FOC uninstallation ₹250).
3. Approved lines total into the PI → HSP issues a **GST Tax Invoice** to **HINTASTICA PRIVATE LIMITED** (the Hindware billing entity), with **CGST @9% + SGST @9%**, HSN **9987**, "Call Count" as quantity.
4. PI carries **Status = Approved** and **Accepted = YES**; the invoice is Aadhaar e-signed (name + IST timestamp) and carries a **DOC-UID**.

**PI / Tax-Invoice fields** → see [04-form-fields.md](04-form-fields.md). **Claim statuses** → see [07](07-status-lifecycle.md).

## 4. Export / download capabilities (Class A)
| Where | Download | Notes |
|-------|----------|-------|
| Reports (§2) | Not shown on filter screens | Output likely on-screen table; export unconfirmed (C) |
| HSP Claim PI | **View Doc** → PDF tax invoice + annexure | per-PI |
| BOM Master | **Download** + **Test Report** | bulk |
| Alternate Parts / Discontinued Parts | **Download** | bulk |
| Model Master (LOC) | **Excel download** | bulk |
| Part Master | **Report** | bulk |
| E-Catalogue | **Download Catalogue** (per product) | exploded-parts PDF w/ images |
| Stock docs | Download File / print (RGP, SAP challan, packing list) | per-doc |

## 5. Open questions (Class C)
- Exact output columns + any totals/sub-totals per report (grids not run).
- **Part Pending Report** filters (menu item present, screen not opened).
- Whether reports export to CSV/XLSX/PDF, or are print-only.
- Scheduled / emailed reports — none observed.
