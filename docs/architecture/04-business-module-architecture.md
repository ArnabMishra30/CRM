# 04 — Business Module Architecture

> Architecture for every module: boundary, responsibilities, inter-module interactions, emitted/consumed events, and the config/policies it reads. Behaviour traces to [../workflow-spec/02-module-workflows.md](../workflow-spec/02-module-workflows.md), [05](../workflow-spec/05-inventory-amc-workflows.md), [06](../workflow-spec/06-claims-financial-workflow.md).
> Tags: ✅[V] · 🧩[O] · 💡[P] · ❓[U]. "Conceptual entities" are named for orientation only — **ERD/Prisma = Prompt 3**.

---

## A. Dashboard
- **Boundary:** read-only aggregation across modules; no business writes.
- **Responsibilities:** role-specific dashboards — service-status overview, pending & overdue work, SLA performance, technician activity, inventory alerts, AMC & claim summaries, management KPIs.
- **Interactions:** reads from complaints, visits, technicians, inventory, amc, claims via their service read-APIs or a reporting read-model.
- **Consumes events:** cache invalidation on `*Changed` events.
- **Policies:** SLA thresholds (for "overdue"), alert thresholds.
- **Notes:** Admin/Manager/Operations/Technician/Finance each get a tailored view (scope-filtered).

## B. Customer Management
- **Boundary:** owns customer identity & relationships; **no customer login**.
- **Responsibilities:** unique Customer ID; profile & contacts; **multiple addresses / service locations**; complaint history (via link); AMC/warranty relationship; **duplicate detection + controlled merge**; created/maintained by internal users or **permitted dealer users** (scope-limited).
- **Conceptual entities:** Customer, CustomerAddress/ServiceLocation, CustomerContact.
- **Interactions:** complaints & amc reference Customer; dedupe reads across customers.
- **Emits:** `CustomerCreated`, `CustomerMerged`.
- **Policies/decisions:** dedupe keys & merge authority (❓D-01); dealer scope (❓D-02).
- **Rules:** provisional customer from bot intake 💡; merge preserves history & re-points links; merge is audited (irreversible).

## C. Complaint & Service Management
- **Boundary:** the service-request lifecycle hub.
- **Responsibilities:** create against **Customer ID** (staff/dealer/channel); service category & type; **product/model/serial**; warranty & AMC determination; assignment/reassignment; technician accept/reject; **visit scheduling + multiple visits**; parts need & consumption (via inventory); job reports & attachments; **manager verification**; **Completed → Verified → Closed**; cancellation & reopening (history-preserving); escalation; replacement workflow; full audit trail.
- **Conceptual entities:** ServiceRequest (Complaint), Assignment, Escalation, ReplacementInquiry, AttachmentRef, StatusHistory.
- **Interactions:** customers (subject), technicians (assignee + eligibility), visits (child), inventory (parts), claims (eligibility on verified-close), policy-config (SLA, reopen window), notifications.
- **Emits:** `ComplaintLogged`, `Assigned`, `Accepted/Rejected`, `VerificationRequested`, `ComplaintClosedVerified`, `Reopened`, `Cancelled`, `Escalated`.
- **Rules:** warranty IN/OUT drives chargeability ✅; verification is the claim gate 🧩 (G1/D-07); reopen after claim triggers claim adjustment ❓D-06.

## D. Technician (Field Service) Management
- **Boundary:** technician identity, availability, accountability; **drives the PWA**.
- **Responsibilities:** profiles; active/inactive; **attendance → assignment eligibility**; assignment mgmt; accept/reject with reason; **SLA deadlines + delayed-visit tracking + mandatory delay reasons**; reassignment; **GPS check-in/out**; **OTP/photo primary visit proof** (GPS not sole proof); job reports/photos/updates; **performance history** (delays, rejects, behaviour) feeding standing & later incentives.
- **Conceptual entities:** Technician, Attendance, TechnicianStanding, PerformanceSignal.
- **Interactions:** complaints/visits (assignment & evidence), hr(later) (incentive gate), policy-config (SLA/thresholds), notifications.
- **Emits:** `AssignmentAccepted/Rejected`, `VisitDelayed`, `PerformanceFlagged`, `TechnicianBlocked`.
- **Rules:** eligible = Active + Present + standing≠Blocked 🧩/💡 (D-12); visit proof combines signals 🧩 (D-11).

## E. Inventory & Spare Parts
- **Boundary:** stock truth at branch/technician level; masters (local copies, SAP-synced later).
- **Responsibilities:** inward & outward stock; **fresh/faulty**; **locations/bins**; issue to technician; return defective; **returnable/non-returnable movements**; **challan / stock transfer**; retail sale; **stock adjustment & reconciliation**; part master, model master, **BOM**, alternate parts, discontinued parts, e-catalogue/document refs; **parts request → approval** 🧩; **parts-unavailable handling** 🧩.
- **Conceptual entities:** Part/Model/BOM/AlternatePart/DiscontinuedPart (masters), StockItem (location/bin, fresh/faulty, qty), StockMovement (inward/outward/RGP/NRGP/challan/retail/adjust), PartsRequest, Reconciliation.
- **Interactions:** complaints/visits (consumption + part-used), claims (part-used reporting), integrations/SAP (inward docs, challan), notifications.
- **Emits:** `StockReceived`, `PartIssued`, `PartConsumed`, `DefectiveReturned`, `ChallanDispatched`, `ReorderTriggered`, `StockAdjusted`.
- **Rules:** every movement traceable + audited 🧩; alternate/discontinued/reorder/replacement branching ✅💡 (D-15); masters central-owned (D-21).

## F. AMC (Service Contract) Management
- **Boundary:** sell & govern service contracts and their effect on warranty/claims.
- **Responsibilities:** lead & conversion; sale/registration; **customer & product linkage**; certificate/document generation + T&C; **validity & expiry**; AMC-related inventory (slabs) & service workflows; **renewal tracking + expired-AMC handling**.
- **Conceptual entities:** AmcLead, AmcContract, AmcSlab/Pack, AmcOrder, AmcCertificateRef.
- **Interactions:** customers, inventory (slab stock/orders), complaints (contract-covered service), integrations/SAP (orders), notifications (reminders).
- **Emits:** `AmcSold`, `AmcExpiring`, `AmcExpired`, `AmcRenewed`.
- **Rules:** expiry → renewal lead window ❓D-16; complaint under expired AMC = chargeable ❓D-16; payout/pricing not hardcoded.

## G. Claims & Financial Operations
- **Boundary:** turns verified service into money; owns PI/invoice/payment.
- **Responsibilities:** eligibility from **verified** completion; **configurable, versioned SSI payout matrix**; claim preparation & approval; **Proforma Invoice**; **GST tax invoice** workflow; claim rejection & correction; **invoice cancellation/revision**; payment tracking; financial audit trail.
- **Conceptual entities:** ClaimLine, PayoutMatrix(version), ProformaInvoice, TaxInvoice, CreditNote, Payment.
- **Interactions:** complaints (eligible lines), policy-config (payout matrix/tax), integrations (payment, GST/e-sign), hr(later) (incentive gate), reports.
- **Emits:** `ClaimEligible`, `SSIApproved/Rejected`, `PIApproved`, `InvoiceIssued/Cancelled/Revised`, `PaymentRecorded`.
- **Rules:** **SSI rates configurable + versioned, never hardcoded from observed values** 🧩 (D-18); cancel via GST credit-note path ❓D-20; incentive release gated on verification/approval 🧩 (D-18).

## H. Reports & Analytics
- **Boundary:** read/query across modules; export.
- **Responsibilities:** the audited report set — **Complaint, Parts-Used, Attendance, Engineer RGP, Inward, MSL, Parts-Pending, Transaction** ✅ — plus operational, financial, technician-performance, and management reports.
- **Architecture:** read-model / query services with filter params mirroring the audit (date-by, scope, status, warranty, brand, division, etc.); export to CSV/XLSX/PDF; heavy reports can use read replicas later (not now).
- **Interactions:** reads everything (scope-filtered); writes nothing.
- **Rules:** report access is permission + scope gated.

## I. HR & Workforce — LATER PHASE (architected, not built)
- **Boundary:** a future module slotting into the same monolith; **restricted permissions**.
- **Responsibilities (future):** employees; attendance; leave; salary/payroll; deductions; payslips; **commission/incentives** (configurable, **eligible only after verified & approved service**); approval workflows.
- **Interactions (future):** technicians (identity/performance), claims (verified service → incentive eligibility), rbac (strict sensitive-data permissions), audit.
- **Now:** reserve module seam + the incentive-eligibility event (`ServiceVerified`/`PaymentRecorded`) so HR attaches later without restructuring.

---

## Inter-module interaction map (key flows)

```mermaid
sequenceDiagram
    participant OPS as Operations
    participant CMP as Complaints
    participant TECH as Technicians
    participant VIS as Visits
    participant INV as Inventory
    participant MGR as Manager
    participant CLM as Claims
    OPS->>CMP: log + validate service request
    CMP->>TECH: assign (eligible tech)
    TECH-->>CMP: accept / reject(reason)
    CMP->>VIS: schedule visit(s)
    VIS->>INV: parts request → issue/consume
    VIS->>MGR: completed + report + proof
    MGR-->>CMP: verify (or reject→rework)
    CMP->>CLM: ComplaintClosedVerified → eligible line
    CLM->>CLM: SSI payout (config) → PI → invoice
```

## Cross-cutting dependencies (every module)
- **RBAC + scope** gate all access. · **Audit** records important ops. · **Policy-config** supplies unconfirmed/variable values. · **Notifications** fan out. · **Integrations** are adapter-isolated. See [03](03-user-access-architecture.md), [05](05-integration-architecture.md), [06](06-security-and-audit-architecture.md).
