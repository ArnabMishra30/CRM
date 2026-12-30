# 05 — Inventory & AMC Workflows

> Deliverable 5. Same 9-attribute format as [02](02-module-workflows.md).
> Tags: ✅[V] · 🧩[O] · 💡[P] · ❓[U]. `D-xx` → [07](07-business-decision-register.md).

---

# PART 1 — INVENTORY & SPARE PARTS

## Master data (reference) ✅[V]
Part Master · Model Master (LOC) · BOM · Alternate Parts · Discontinued Parts · E-Catalogue — all verified read/download in Stage 1 ([../reference-audit/04-form-fields.md](../reference-audit/04-form-fields.md) §K). **Maintenance is central ("declared by sourcing")**; HSP consumes, does not edit (D-21). Three warranty layers: **model / labour / part**, each with validity dates ✅.

## Stock model ✅[V]
Every part at a location is tracked as **Fresh** or **Faulty**, with storage bins, and split across **location stock / engineer stock / distributor**. ✅

```mermaid
flowchart LR
    SAP["SAP inward (YWWT) ✅"] --> RCV["Receive + bin ✅"]
    RCV --> LOC["Location stock<br/>Fresh/Faulty ✅"]
    LOC -->|RGP/NRGP ✅| ENG["Engineer stock ✅"]
    ENG -->|consume on job ✅| JOB["Complaint part-used ✅"]
    JOB -->|defective ✅| DEFR["Defective receive from tech ✅"]
    DEFR --> LOC
    LOC -->|challan ✅| CPD["Defective challan → CPD/WH (ML874) ✅"]
    LOC -->|counter ✅| RETAIL["Retail sale ✅"]
    LOC -->|low stock 💡| MSL["MSL PO ✅"] --> SAP
    LOC -.periodic.-> RECON["Reconciliation / audit 🧩"]
```

## W-INV-01 · Inward receipt (SAP) ✅[V]
- **Trigger:** SAP dispatch to location (doc type YWWT).
- **Role:** HSP store user (SAP Receiving Data → Receive).
- **Preconditions:** SAP inward doc present.
- **Steps:** (1) View inward doc (items, MRP, GST, LR/truck) ✅ → (2) verify qty → (3) **Receive** with **storage bin** allocation ✅.
- **Status:** **Pending → Received** ✅.
- **Approval:** none (receipt is the control).
- **Notifications:** 💡 store on arrival.
- **Exceptions:** short/damaged receipt → discrepancy note ❓D-14.
- **Audit:** 🧩 received-by, qty variance, bin.

## W-INV-02 · Parts request & approval 💡[P] → D-15
- **Trigger:** Technician needs a part not in their stock.
- **Role:** Technician requests; HSP/store (and CPD for high-value?) approves.
- **Preconditions:** Active complaint/visit.
- **Steps:** (1) Technician raises request (part, qty, complaint) → (2) approver reviews warranty/chargeability → (3) **Approve/Reject** → (4) if approved → issue (W-INV-03) or backorder (W-INV-04).
- **Status:** **Requested → Approved/Rejected → Issued/Backorder** (see [04](04-status-transitions.md) §5).
- **Approval:** ❓D-15 (who, threshold by value/warranty).
- **Notifications:** 🧩 technician on decision.
- **Exceptions:** out-of-warranty → customer charge confirmation first 💡.
- **Audit:** 🧩 request, approver, reason.

> Stage 1 has **Issue To Engineer** ✅ but no explicit *request→approval* step; this is an owner-driven addition.

## W-INV-03 · Issue to engineer (RGP/NRGP) ✅[V]
- **Trigger:** Approved parts request / stock replenishment to a technician.
- **Role:** HSP store (Issue To Engineer ✅).
- **Steps:** (1) Select engineer + parts → (2) choose **RGP (returnable)** or **NRGP** ✅ → (3) courier details → (4) print challan; SAP doc/challan ✅.
- **Status:** issue **pending → received** ✅; stock moves location→engineer.
- **Approval:** per W-INV-02.
- **Notifications:** 🧩 technician PWA.
- **Exceptions:** RGP not returned in window → recovery flag 💡.
- **Audit:** 🧩 RGP/NRGP, qty, engineer.

## W-INV-04 · Parts-unavailable scenarios ✅/💡 → D-15
- **Trigger:** Requested part out of stock.
- **Role:** HSP store / sourcing.
- **Steps:** decide among → (a) **Alternate part** (Alternate Parts Master ✅) → (b) **MSL PO** replenishment ✅ → (c) **Discontinued** (Discontinued Parts Master ✅: "cannot be arranged") → escalate to **replacement** (W-CMP-08) → (d) complaint goes **Parts-Pending** (hold + customer informed).
- **Status:** complaint → **PartsPending**; part → **Backorder/Alternate/Discontinued**.
- **Approval:** alternate selection ❓D-15.
- **Notifications:** 🧩 technician + customer on delay.
- **Exceptions:** discontinued + no alternate → mandatory replacement path.
- **Audit:** 🧩 substitution decision + reason.

## W-INV-05 · Defective return from technician ✅[V]
- **Trigger:** Faulty/old part removed on a job.
- **Role:** Technician returns; HSP receives (Defective Receiving ✅).
- **Steps:** (1) Technician returns defective → (2) HSP **Receive** against complaint/part ✅ → stock to **Faulty**.
- **Status:** **Pending to Receive → Received** ✅.
- **Approval:** none.
- **Notifications:** 💡 store.
- **Exceptions:** mismatch (issued vs returned) → reconciliation (W-INV-08).
- **Audit:** 🧩 part, condition, complaint link.

## W-INV-06 · Defective challan / stock return outward ✅[V]
- **Trigger:** Faulty stock to be sent back to CPD/warehouse (ML874).
- **Role:** HSP store (Defective Spare Challan / Stock Return From Engineer ✅).
- **Steps:** (1) Create challan (CPD) ✅ → (2) packing list, defective tags ✅ → (3) **Dispatch/Print** ✅ → (4) settled flag; SAP challan ✅.
- **Status:** **Pending to Dispatch → Received**; **Settled?** flag ✅.
- **Approval:** none.
- **Notifications:** 💡 CPD/WH.
- **Exceptions:** rejected receipt at WH → re-challan ❓.
- **Audit:** 🧩 challan, WBS element, qty.

## W-INV-07 · Retail sale (counter) ✅[V]
- **Trigger:** Over-the-counter spare sale.
- **Role:** HSP (HSP Retail Sale ✅).
- **Steps:** capture customer (name/mobile/email), parts, doc `RS…` ✅ → View Document ✅.
- **Status:** doc created ✅.
- **Approval:** none.
- **Notifications:** 💡 invoice to customer.
- **Exceptions:** price/stock mismatch → block.
- **Audit:** 🧩 sale doc, amounts.

## W-INV-08 · Inventory reconciliation / audit history 🧩[O] → D-14
- **Trigger:** Periodic (cadence ❓D-14) or on discrepancy.
- **Role:** HSP store + supervisor; central audit.
- **Preconditions:** stock snapshot.
- **Steps:** (1) Physical count vs system → (2) record variance → (3) investigate (issue/return mismatches, RGP not returned) → (4) **adjustment with approval** → (5) retain **audit history**.
- **Status:** reconciliation: **Open → Counted → Adjusted/Closed**.
- **Approval:** supervisor/central for adjustments 🧩.
- **Notifications:** 🧩 on large variance.
- **Exceptions:** fraud/shrinkage → escalation.
- **Audit:** 🧩 variances, adjustments, approver (financial impact).

> Stage 1 shows movement history per transaction ✅ but **no reconciliation routine**; owner-required.

---

# PART 2 — AMC (Annual Maintenance Contract)

```mermaid
flowchart LR
    LD["AMC Lead (BPD/CPD) ✅"] --> SELL["Sell AMC-CPD ✅"]
    SELL --> UD["AMC Userdata + payment ✅"]
    UD --> DOC["AMC Certificate PDF ✅"]
    SELL -. needs .-> STOCK["AMC slab inventory ✅"]
    STOCK --> PO["AMC Order/Purchase ✅"] --> SAPX["SAP sync ✅"]
    DOC --> EXP["Expiry watch 🧩"] --> REN["Renewal lead ❓"]
    REN --> LD
```

## W-AMC-01 · Lead → sale ✅[V]
- **Trigger:** AMC lead (manual, bulk upload, or BPD/CPD feed ✅).
- **Role:** HSP (AMC Leads → Sell AMC-CPD ✅).
- **Steps:** (1) Lead (company BPD/CPD, mobile, interested?) ✅ → (2) Sell by customer mobile ✅ → (3) choose **AMC pack/slab** ✅ → (4) capture customer + product + **payment (cash/online)** ✅.
- **Status:** lead **Open** ✅ → sale **Completed** ✅; Payment **Completed** ✅.
- **Approval:** none.
- **Notifications:** 🧩 customer confirmation + certificate.
- **Exceptions:** payment failed → sale not completed ❓.
- **Audit:** 🧩 lead→sale, pack, payment ref.

## W-AMC-02 · Certificate generation ✅[V]
- **Trigger:** AMC sale completed.
- **Role:** System (AMC Doc PDF ✅).
- **Steps:** generate certificate/invoice PDF — coverage table (covered/not covered) + **20-clause T&C** ✅.
- **Status:** issued ✅.
- **Approval:** none.
- **Notifications:** 🧩 customer (email/WhatsApp).
- **Exceptions:** —.
- **Audit:** 🧩 doc id, pack, coverage window.

## W-AMC-03 · Slab inventory, purchase & SAP ✅[V]
- **Trigger:** Sell needs available AMC slab stock / low slab stock.
- **Role:** HSP (AMC Inventory, AMC Order-Purchase, AMC Orderdata ✅).
- **Steps:** (1) Check slab stock (AMC Inventory, model-list, history ✅) → (2) **Purchase AMC** by company code ✅ → (3) order recorded (ODAMC…) with tax ✅ → (4) **SAP sync** (doc#, invoice#) ✅.
- **Status:** order **Completed** ✅.
- **Approval:** none seen (purchase authority ❓).
- **Notifications:** 💡 SAP confirmation.
- **Exceptions:** SAP sync failure → retry/flag ❓.
- **Audit:** 🧩 order, SAP refs.

## W-AMC-04 · Expiry & renewal ❓[U] → D-16
- **Trigger:** AMC nearing / past expiry.
- **Role:** System watches; HSP acts.
- **Steps:** (1) Compute expiry from coverage window → (2) **pre-expiry renewal lead** (window ❓D-16) → (3) renew (new sale, linked) or lapse.
- **Status:** **Active → Expiring → Expired → Renewed / Lapsed** (new).
- **Approval:** none.
- **Notifications:** 🧩 customer renewal reminder; HSP lead.
- **Exceptions:** complaint under an expired AMC → warranty/charge logic ❓D-16.
- **Audit:** 🧩 expiry events, renewal links.

> Stage 1 has **no** expiry/renewal workflow — owner should confirm reminder window and expired-AMC complaint handling.
