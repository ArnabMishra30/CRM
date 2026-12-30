# 09 — Integrations & Notifications

> Status: 🟡 Several integrations confirmed by on-screen evidence (A); payloads/configs not accessible (C).

## 1. External integrations
| System | Purpose | Evidence | Class |
|--------|---------|----------|-------|
| **SAP** (HHIL ERP) | Master sync + inward/outward stock, invoices, AMC orders | "SAP Doc No", "Invoice #", doc type **YWWT**, "SAP Receiving Data", "SAP Challan", WBS Element, "Receive SAP Data" | A |
| **WhatsApp bot** | Auto-log complaints / service requests | "Logged By: WhatsAPP_BOT CPD", Call Type "WhatsAPP (Service request-SR)" | A |
| **IVR** | Voice-logged complaints | Call Type "IVR-VB", "IVR Language: Hindi" | A |
| **Payment gateway** | AMC online payment | Payment Mode "Online", Payment Ref `OD2026…`, Transaction ID | A (exists) / B (provider) |
| **Courier / logistics** | Ship spares to engineers | "Courier Details", LR No, Truck No, Transporter on RGP | A |
| **Digital Warranty (WRN)** | Warranty registration number | "Customer WRN Details" (WRN No/Date), "Digital Warranty" column | A (exists) |
| **GST / e-invoicing** | HSP labour claim → **GST tax invoice** to Hintastica Pvt Ltd | CGST/SGST 9%, GSTIN/PAN both parties, HSN 9987 (labour) / 39222000 (parts), Place of Supply | A |
| **Aadhaar e-sign** | Authorised-signatory signing on PI invoice | "Signed with Aadhaar: <name> <IST timestamp>", DOC-UID | A |

## 2. Documents generated (print/PDF) — Class A
- **Returnable Gatepass (RGP)** — `engineer_stock_print.php` (also NRGP).
- **Complaint slip** — `print_complaint_slip.php`.
- **AMC Doc** — AMC certificate/invoice PDF (coverage + 20-clause T&C).
- **HSP Claim PI** — GST **tax invoice + per-complaint annexure** PDF (Aadhaar-signed, DOC-UID). Billed to **Hintastica Pvt Ltd**.
- **E-Catalogue** — per-product **exploded spare-parts catalogue** PDF (SAP code, catalogue no, service part code, photo per spare).
- Master exports: BOM (Download + Test Report), Model Master (Excel), Part Master (Report), Alternate/Discontinued Parts (Download).
- **AMC inward/retail documents**, packing list, defective tags, SAP challan (Download File).

## 3. Notifications
- On-page **"Important Note!"** banner on every screen — **empty** (no notice text) in this session. (A)
- Customer SMS/WhatsApp/email on complaint/AMC events — **likely** (WhatsApp + email on file) but not verified. (C)

## 4. Files & attachments — Class A (fields), C (limits)
Upload points seen: Product Image 1/2, FOC Image, Invoice Image, Customer Invoice Image, Technical/Inspection Report, Job Sheet, Replacement Video, Job Video, CR Upload, AMC Lead bulk Upload. Allowed types/size limits not captured.

## 5. Open questions (C)
SAP interface type (IDoc/API/file), WhatsApp/IVR provider, payment gateway, SMS gateway, whether an engineer **mobile app** is a separate product feeding this CRM ("Updated via App?", Job Video).
