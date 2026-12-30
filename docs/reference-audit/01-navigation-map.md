# 01 — Navigation Map

> Status: ✅ Verified (Class A) from live HSP admin session **ML710 — SUVRA APPLIANCES** on 2026-12-05. **All menus captured.**
> Classification: **A** = directly verified · **B** = inferred · **C** = not accessible yet.

## 0. System identity (Class A)
- Product: **Hindware :: After Sales CRM** — a **Service-Partner (HSP) portal** for HHIL (Hindware Home Innovation Ltd). Co-brand mark "hintastica".
- Vendor: **Candour Software** (footer "Powered By: Candour Software").
- Stack: **PHP** (`index.php`, `home.php?page=...`); server-rendered pages, popups, print views. Classic multi-page app (not SPA as earlier inferred — that inference is now corrected).
- Backend integration: **SAP** (SAP Doc #, Invoice #, document type `YWWT`, `WBS Element`, SAP Challan).
- Logged-in context shown top-right: `Welcome: SUVRA APPLIANCES / ML710 (SUVRA APPLIANCES) / <date>`.
- Quirk: top address bar persistently shows `index.php?msg=Session Expire! Please Login Again` while the user is still authenticated (pages render inside frames). Cosmetic; note for parity.

## 1. Login & entry
| Item | Finding | Class |
|------|---------|-------|
| Login credentials | User ID (e.g. `ML710`) + password | B (from owner) |
| Login screen fields / captcha / OTP | Login screen itself not captured | C |
| Landing page after login | Plain page: **"Welcome to Hindware After Sales Service System"** (no KPI widgets) | A |
| "Important Note!" banner | Empty (no notice text) in this session | A |

## 2. Top-level navigation (Class A — horizontal menu, same on every screen)
`Dashboard | Call Creation | Inward Stock | Outward Stock | Inventory | Complaint Info | Reports | HSP Claim | Parts Management | Reset Password | Logout`

A yellow **"Important Note!"** banner strip sits directly under the menu on every page.

## 3. Menu tree (Class A except where marked)
```
Dashboard
  └─ Location Call Summary        → filter page (Date Range From/To, Location); body seen as "Part Consumption Wise Report" [verify default]

Call Creation
  ├─ AMC Leads                    → "AMC Lead Data" list (search Lead ID/Mobile, Status filter, Download, Upload, row edit)
  ├─ AMC Sell - CPD               → "Sell AMC - CPD (v5.7)" (Customer Mobile search → sell flow)
  ├─ AMC Userdata (CPD-BPD)       → "AMC User Data" list (View Detail, AMC Doc PDF)
  └─ Complain View                → "Search Complaint" (full operations grid)

Inward Stock
  ├─ Defective Receiving (From Tech.) → "Defective Spare - Receive From Technician (HSPM/U | DSC View)" (Mode/Location/Technician/Complaint filters; Receive Selected)
  └─ Stock Return From Engineer   → list + "Return From Engineer"; RGP print (engineer_stock_print.php); SAP Challan download

Outward Stock
  ├─ Defective Spare Challan (HSP/DSC) → "Defective Spare - Challan(s) (Outwards)"; Create Challan (CPD); Dispatch / Print; Packing List; Defective Tags
  ├─ HSP Retail Sale              → "Retail Sale" list + "Retail Sale" (create); View Document
  └─ Issue To Engineer            → "Stock Issued to Engineer"; create; Type RGP/NRGP; print challan

Inventory
  ├─ AMC Inventory (CPD-BPD)      → "AMC Inventory (CPD-BPD)" (AMC slab stock; Model List popup; View History popup)
  ├─ AMC Order - CPD (Purchase)   → "Purchase AMC (HSPM/HSPU)" (HSP info + Company Code → purchase AMC stock)
  ├─ AMC Orderdata (CPD-BPD)      → "AMC Order Data (CPD-BPD)" list (View Detail; SAP Status Doc#/Invoice#)
  ├─ BOM Master                   → "BOM Master" spare/model catalogue (55,321 rows; Download; Test Report)
  ├─ Engineer Stock               → "Stock / Inventory View" per engineer (Location + Engineer)
  ├─ Inventory View               → "Stock / Inventory View" location-wide (Fresh/Faulty; Issue To Engineer/Distributor)
  ├─ MSL PO                       → "MSL PO" list; Add New PO; MSL Request View
  └─ SAP Receiving Data           → "Receive SAP Data" (inward invoice YWWT; Receive action)

Complaint Info
  ├─ Add Engineer User            → "System Eng Users Details" (engineer roster; add/edit; Active/Deactive)
  ├─ Complaint View               → "Search Complaint" (print slip; Job View)
  ├─ Customer No. Search          → search by customer contact no.
  ├─ Engg Assign                  → assign engineer to job/complaint
  ├─ Engg ReAssign                → reassign engineer
  ├─ Engg. Attendance             → engineer attendance (Present/Absent)
  ├─ Escalated Complaint(s) HSP   → "Escalated Complaints (HSP)" ticket queue; HSP Response/Update; Bulk Update
  ├─ Job Video View               → job video search/view
  ├─ Part Condition Update        → part condition requests (code/qty/condition/attachments)
  ├─ Replacement Form (CPD)       → replacement inquiry (images, technical/inspection report, job sheet, invoice, video)
  ├─ SCM Resend                   → SCM resend by Job No (GD######)
  ├─ SCM Resend Bulk              → bulk SCM resend
  └─ Update                       → complaint update (search by Complaint/Engineer/Location/Status; CR No, CR Amount)

Reports                              (all = "set filters → GO! → table"; no charts)
  ├─ Complaint Report               → Open/Close/TAT date, Zone, Location, Status, Warranty, Brand, Product Group, Category, Company Code
  ├─ Complaint Report Part Used     → parts consumed against complaints
  ├─ Engineer Attendance Report     → "Locationwise Attendance Report" (Location, Engineer)
  ├─ Engineer Issue Report          → "Engineer RGP Report" (Challan/Receive date, Status, Engineer)
  ├─ Inward Report                  → "InWard Report" (Location, Product, Part Name, Engineer)
  ├─ MSL Request Report             → "MSL Requests Report" (Location)
  ├─ Part Pending Report            → listed in menu; filter screen not opened (B)
  └─ Transaction Report             → (Date, Location* mandatory)

HSP Claim
  └─ CPD Labour Claim PI (HSP View) → monthly Proforma Invoice list (search Location/PI No/Invoice No);
                                       View Details + View Doc (GST tax invoice PDF + per-complaint annexure)

Parts Management
  ├─ Alternate Parts                → "Alternate Parts Master" (Main↔Alternate partcode; Download)  /users/alternate_parts
  ├─ BOM Master                     → spare↔model catalogue (55,321; Download + Test Report)  [also under Inventory]
  ├─ Discontinued Parts             → "Discontinued Parts Master" (Partcode, Company, Division, Remark; Download)
  ├─ E Catalogue View               → per-product exploded-parts catalogue PDF (Download Catalogue)
  ├─ Model Master (LOC)             → model catalogue (8025 pp); Model/Labour Warranty + Other Warranties popups; Excel download
  └─ Part Master                    → spare master (2195 pp): price, HSN, SAP Division, Part Warranty, Part Images

Reset Password     → standalone
Logout             → standalone
```

## 4. Observed routes / URL patterns (Class A)
| Screen | Route |
|--------|-------|
| AMC Leads | `/location/home.php?page=../users/leaddata` |
| Defective Spare Challan | `/location/home.php?page=../users/defective_chmaster_hsp` |
| HSP Retail Sale | `/location/home.php?page=hsp_retail_sale` |
| AMC Inventory | `/location/home.php?page=../amc/inventory` |
| AMC Order (Purchase) | `/location/home.php?page=../amc/order` |
| Engineer users | `/location/home.php?page=user_master_loc_test` |
| Dashboard summary | `/location/home.php?page=../reports/state_data` |
| AMC model-list popup | `/amc/map_model_list.php?ref=<enc>` |
| AMC inventory-history popup | `/amc/inventory_history.php?ref=<enc>` |
| RGP / engineer stock print | `/location/engineer_stock_print.php?id=<n>` |
| Complaint slip print | `/users/print_complaint_slip.php?id=<n>` |
| Alternate Parts Master | `/location/home.php?page=../users/alternate_parts` |
| HSP Claim PI document | `View Doc` → PDF (`<ts>_PILC<...>.pdf`) |
| E-Catalogue download | per-row PDF (`<ts>_<hash>.pdf`) |

## 5. Global UI elements (Class A)
| Element | Present? | Notes |
|---------|----------|-------|
| Global search | Per-screen only | each list has its own search/filter |
| Notifications | "Important Note!" banner strip | content not captured |
| User profile menu | No dropdown; identity shown top-right | ML710 / SUVRA APPLIANCES |
| Breadcrumbs | No | section title bar instead |
| Pagination | Yes | numbered + Next/Last Page; also "Show N entries" (MSL PO) |
| Print/PDF | Yes | opens print dialog (RGP, complaint slip, AMC doc) |
| Row actions | Icons + buttons | edit pencil, view (magnifier), print, Dispatch, Download File |
