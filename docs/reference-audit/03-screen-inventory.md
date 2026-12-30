# 03 — Screen Inventory

> Status: ✅ ~50 screens verified (Class A) from ML710 session on 2026-12-05. All 9 modules captured.
> Compact table below; full field capture for key forms is in [04-form-fields.md](04-form-fields.md). No customer PII transcribed.

| # | Module › Screen | Purpose | Key actions | Key columns / fields | Class |
|---|-----------------|---------|-------------|----------------------|-------|
| 1 | Dashboard › Location Call Summary | Period/location call & part-consumption summary | Date Range From/To, Location, **GO!** | Date range, Location (All Locations) | A |
| 2 | Call Creation › AMC Leads | AMC lead pipeline | Search (Lead ID/Mobile), Status filter, **Download**, **Upload**, edit row | Lead ID, Lead Date/Time, Company (BPD/CPD), Mobile, Customer Info, Interested?(YES), Actions | A |
| 3 | Call Creation › AMC Sell - CPD (v5.7) | Sell an AMC to a customer | Customer Mobile → **Search** → sell flow | Customer Mobile | A |
| 4 | Call Creation › AMC Userdata | Sold-AMC register | Search (AMC No/Mobile/Payment Ref), **View Detail**, **AMC Doc** | AMC No, Company, Status(Completed), AMC Pack, AMC Price, Duration, Sell-By(HSP), Sell-By Date, Customer Info | A |
| 5 | AMC Userdata › View Detail | Full AMC record | view | AMC/Pack/Sell-By/Amt/Cover Duration/Status; Customer; Product; Payment | A |
| 6 | AMC Userdata › AMC Doc (PDF) | AMC certificate/invoice | print/download | Invoice header, customer, product, pack, coverage table, T&C (20 clauses) | A |
| 7 | Call Creation › Complain View | Operations grid of all complaints | Search (Location/Complaint/Contact/Status/Serial/Customer) | wide grid (see row 26) | A |
| 8 | Inward Stock › Defective Receiving (From Tech.) | Receive defective parts back from technician | Mode, Location, Technician, Complaint No → Search; **Receive Selected** | Complaint No, Part Name, Partcode/PartID, Group, Consumed Qty, Consumption Date, Location/Parent, Technician, Receiving Action | A |
| 9 | Inward Stock › Stock Return From Engineer | Record stock returned by engineer | **Return From Engineer**, Download File, print | Doc No, Doc Date, WBS Element, From, To, Tech Company Code, Status(Received), SAP Doc/Challan | A |
| 10 | — › RGP print | Returnable Gatepass document | print to PDF | service-centre, To(engineer), RGP No, Product Desc, Partcode, Qty, Manual Serial, Remarks | A |
| 11 | Outward Stock › Defective Spare Challan (HSP/DSC) | Outward challan of defective spares to CPD/WH | **Create Challan (CPD)**, **Dispatch**, **Print**, Packing List, Defective Tags | Challan No, Company, Create Date, From/To Location, Status(Pending to Dispatch/Received), Settled? | A |
| 12 | Outward Stock › HSP Retail Sale | Over-the-counter spare sale to customer | **Retail Sale** (create), **View Document** | Doc No(RS…), Entry Date, Location, Customer Name/Mobile/Email | A |
| 13 | Outward Stock › Issue To Engineer | Issue spares to engineer (RGP/NRGP) | **Issue To Engineer** (create), print challan | Issue No(ME…), From Location, Engineer, Issue Date, Courier, Type(RGP/NRGP), Status(pending), SAP Doc/Challan | A |
| 14 | Inventory › AMC Inventory (CPD-BPD) | AMC slab stock on hand | Location/AMC search, **Model List**, **View History** | AMC Name(slab), AMC ID, Location Code, Available Qty, Model List, History | A |
| 15 | — › AMC Model List (popup) | Models covered by an AMC slab | search, Close | Model ID, Model, Model Code | A |
| 16 | — › AMC Inventory History (popup) | Slab stock movements | Close | Flow(IN/OUT), Transaction Type(AMC Purchase), Reference, Qty, Date | A |
| 17 | Inventory › AMC Order - CPD (Purchase) | HSP purchases AMC stock | select Company Code → order | HSP Info (Location, Code, Mobile, Email, City, State, Pincode, Address), Company Code* | A |
| 18 | Inventory › AMC Orderdata | AMC purchase-order register | Search, **View Detail** | Order ID(ODAMC…), Status(Completed), Company Code, Location, Order Date, Order Amount, Payment Ref, SAP Status(Doc/Invoice) | A |
| 19 | AMC Orderdata › View Detail | AMC order detail + tax | view | Order No/Date/Status/Amt; Customer(location); Order list (Pack, Price, Qty, Tax, Total); Payment(Online/Completed) | A |
| 20 | Inventory › BOM Master | Spare↔model catalogue | Search (SapCode/CatCode/Partcode/Model ID), **Download**, **Test Report** | Brand, Product Group/Category/Sub, Model Name, Material Desc, Product SAP/Catalogue Code, Spare SAP Code, Spare Desc, Discontinued?, Status | A |
| 21 | Inventory › Engineer Stock | Stock held by an engineer | Location + Engineer + search | Part ID, Material Company Code, Material Code, Material Desc, Unit Price, Fresh Qty | A |
| 22 | Inventory › Inventory View | Location-wide stock ledger | Location + search | Part ID, Location, Material Code/Desc, Storage Bin 1/2, Total Stock(Fresh/Faulty), Issue To Engineer(Fresh/Faulty), Issue To Distributor(Fresh/Faulty) | A |
| 23 | Inventory › MSL PO | Minimum-stock-level purchase orders | **Add New PO**, Date Range, View | S.No, MSL PO No, SAP DOC No, PO Date, Transaction ID/Date | A |
| 24 | MSL PO › MSL Request View | PO line items | Back | Doc No/Date, Transaction, Payment Term, lines (CRM Part ID, Item Code, Desc, Qty) | A |
| 25 | Inventory › SAP Receiving Data | Receive SAP inward shipments | **View**, **Receive** | Document No, Date, Type(YWWT), Track No, LR No, Entry Date, Status(Pending/Received) | A |
| 26 | — › SAP Inward Invoice detail | Confirm receipt + bin allocation | **Receive**, Back | Doc No/Date/Type, Order No/Date, LR/Truck, Party(ML710), line (Item, MRP, Gross, SGST/CGST/IGST, Bill Amt, Storage Bin 1*/2) | A |
| 27 | Complaint Info › Add Engineer User | Engineer/technician roster | Search, add, **Edit**, Active/Deactive | Login Id, User Name, User Type(Engineer), Mobile, City, Location, Status(A/D) | A |
| 28 | Complaint Info › Complaint View | Complaint operations grid | Search; per-row View, JobSheet Print, images, CR, status/assign history, CC Action, Escalation | Location, Complaint No, Call Type, Company, Division, Brand, Range, Product, Model, Customer, Mobile, Address, Login/Close Date, Warranty(IN/OUT), Status, Logged By, Engineer, Work Done | A |
| 29 | — › Complaint slip print | Printable service slip | print | Customer, Comp No, Product/Warranty/Purchase/AMC/Serial/Install dates, Problem Reported, Problem Observed, Solution, Engineer | A |
| 30 | — › Complaint Job View | Full job detail | Back | Complaint, Date, Solution, Location/Parent, Dealer, Product details, Warranty Status, Bill Purchase/Expiry, Defect Reported, IVR Language, Service Call Type, Panel Type, Sales Channel, WRN details | A |
| 31 | Complaint Info › Customer No. Search | Lookup customer by phone | Go! | Customer Contact No. | A |
| 32 | Complaint Info › Engg Assign | Assign engineer to job | Search; per-row **Assign** dropdown | Sno, Location, Job No, Call Type, Serial, Company, Division/Brand/Range/Product/Model, Call Login Date, Customer+Mobile, Address, Warranty, Status, Eng Assigned, Assign | A |
| 33 | Complaint Info › Engg ReAssign | Reassign engineer | (as Engg Assign) | same as Engg Assign | A (exists) |
| 34 | Complaint Info › Engg. Attendance | Mark/view engineer attendance | Search | Engineer, App.ID, Email, Location, Company Code, Mobile, Phone, State/City/Pincode, Status(A), Attendance(P) | A |
| 35 | Complaint Info › Escalated Complaint(s) HSP | Escalation ticket queue | Search, **Bulk Update**, per-row update | Ticket Status(Open), Ticket No(ESC…), Escalation/Expected Closure Date, Complaint No, Type(Normal), Login Date, Customer, Address, Mobile | A |
| 36 | — › Escalation detail + HSP Response | Respond/close escalation | **Update** | Ticket, Escalated By, Source, Reason, Pending Reason*, Expected Closure Date, HSP Remark*; Escalation History timeline (Time elapsed) | A |
| 37 | Complaint Info › Job Video View | View engineer job videos | Search | Search Complaint grid + Job Video | A |
| 38 | Complaint Info › Part Condition Update | Update condition of requested parts | Search | …, Engineer, Request Date, Part Code, Part Qty, Condition, Remarks, Attachments, Action | A |
| 39 | Complaint Info › Replacement Form (CPD) | Raise product-replacement inquiry | **Create Inquiry** | Product Image1/2, Technical/Inspection Report, Job Sheet, Customer invoice copy, Replacement Video, Warranty, Status | A |
| 40 | Complaint Info › SCM Resend | Resend SCM/goods job | Search (Job No) | Job No(GD…), Customer Name, Customer Mobile 1/2, Engineer ID, Action | A |
| 41 | Complaint Info › SCM Resend Bulk | Bulk SCM resend | Search (Bulk Job No) | same as SCM Resend | A |
| 42 | Complaint Info › Update | Complaint update / CR capture | Search by Complaint/Engineer/Location/Status | +CR No, CR Amount Received, Assigned To, User Name, Invoice No, Product Register | A |
| 43 | Reports › Complaint Report | Complaints by period/zone/status/warranty/brand | set filters, **GO!** | Filter Date By (Open/Close/TAT), Date range, Zone, Location(multi), Status, Warranty, Brand(multi), Product Group, Category, Company Code | A |
| 44 | Reports › Complaint Report Part Used | Parts consumed against complaints | filters, GO! | Date By (Open/Close), Product, Brand, Location, Company, Warranty, Product Group | A |
| 45 | Reports › Engineer Attendance Report | "Locationwise Attendance Report" | filters, GO! | Date range, Location, Engineer Name | A |
| 46 | Reports › Engineer Issue Report | "Engineer RGP Report" (spares issued to engineers) | filters, GO! | Date By (Challan/Receive), Location, Status, Engineer Name | A |
| 47 | Reports › Inward Report | "InWard Report" (inward receipts) | filters, GO! | Date range, Location, Product, Part Name, Engineer | A |
| 48 | Reports › MSL Request Report | MSL replenishment requests | filters, GO! | Date range, Location | A |
| 49 | Reports › Transaction Report | Stock/financial transactions | filters, GO! | Date range, Location (mandatory) | A |
| 50 | Reports › Part Pending Report | Pending parts | (menu item; not opened) | — | B (exists) |
| 51 | HSP Claim › CPD Labour Claim PI (HSP View) | Monthly labour-claim proforma invoices | Search (Location/PI No/Invoice No), **View Details**, **View Doc** | #, Location/Code, PI No(PILC…), PI Create Date, PI For Year/Month, Total Amt ₹, Status(Approved), Accepted?(YES), Invoice No(SA/..), View Doc | A |
| 52 | — › HSP Claim PI document (PDF) | GST tax invoice + per-complaint annexure | print/download | Invoice/PI no & date, Claim period, From(HSP GSTIN/PAN), Billed-To(Hintastica), HSN 9987, Call Count, CGST/SGST 9%, Grand Total; Annexure: Complaint No, Call Type, Login/Closing Date, Category/Subcategory, Model, Labour Warranty, Final TAT, SSI Claim(Approved), Payout | A |
| 53 | Parts Management › Alternate Parts | "Alternate Parts Master" | Search (Main Partcode), **Download** | Main Partcode/Name, Alternate Partcode/Name, Status(Active), Entry Date | A |
| 54 | Parts Management › BOM Master | Spare↔model catalogue (55,321) | Search, **Download**, **Test Report** | Brand, Product Group/Category/Sub, Model Name, Material Desc, Product SAP/Catalogue Code, Spare SAP Code, Spare Desc, Spare Discontinued?, Status | A |
| 55 | Parts Management › Discontinued Parts | "Discontinued Parts Master" (539 pp) | Search (Partcode), **Download** | Partcode, Company Code(4000), Division(SW/FAUCETS), Part Name, Remark, Status(A), Entry Date | A |
| 56 | Parts Management › E Catalogue View | Exploded-parts catalogues | Search (Catalogue/SAP code), **Download Catalogue** | Product Catalogue No, Product SAP code, Description, Download link | A |
| 57 | — › E-Catalogue PDF | Per-product spare exploded view | download | SAP code, Catalogue No, Service Part Code, Description, Image | A |
| 58 | Parts Management › Model Master (LOC) | Model catalogue (8025 pp) | Search (Model/Code), **Excel download**, warranty popups | Catalogue/Material Code, Material Desc, Model Name, Category/Subcategory, Brand, Product Group, Company, Free Installation?, Model+Labour Warranty(view), Other Warranties(view), Status(D) | A |
| 59 | — › Warranty History (popup) | Model/labour warranty validity | Close | Model Warranty (mo), Labor Warranty (mo), Valid From, Valid To | A |
| 60 | Parts Management › Part Master | Spare master (2195 pp) | Search (Partcode/Name), **Report**, View images, warranty popup | Material Id/Code, Group, Material Desc, Company Code(4000), Ex-Factory Price, Sale Price, SAP Division(12), HSN Code, Part Category, Part Warranty(view), Status, discontinued?, Images | A |
| 61 | — › Part Images | Up to 5 part images | Change, Go Back | Master Image + Part Image 2–5 | A |
| 62 | — › Part Warranty (popup) | Part warranty validity | Close | Part Warranty (mo), Valid From, Valid To | A |
| — | Reset Password | Change password | — | standalone | A (exists) |

## Pending screens (Class C — minor)
- **Login screen** fields / captcha / OTP (session started already logged-in).
- **Part Pending Report** filter screen (menu item present, not opened).
- Full validation on each create/edit form (deliberately not submitted — read-only audit).
- No customer/dealer **master** screen exists in the HSP role (customers/dealers appear only inside complaint/AMC records).
