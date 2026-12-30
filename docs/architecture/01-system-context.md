# 01 — System Context

> Who/what interacts with SOMS, and where its boundary sits. No customer-facing portal.

## 1. Actors (human)
| Actor | Experience | Summary |
|-------|-----------|---------|
| **Admin / System Administrator** | Admin console | RBAC, policy config, masters, integration config, audit review. |
| **Manager** (single role initially 🧩) | Management console | Dashboards, **job-report verification**, reassignment/intervention, claim & stock-adjustment approvals, reports. *(Absorbs "supervisor" actions — per owner, no separate Supervisor role yet.)* |
| **Support / Operations user** (incl. Care Desk) | Operations workspace | Register customers, log/triage service requests, assign technicians, run inventory/AMC ops, handle escalations. |
| **Technician** | **Mobile-first PWA** | Accept/reject, visits, GPS check-in/out, OTP/photo proof, parts request, job reports. |
| **Dealer user** (external, permitted) | Operations workspace (restricted, record-scoped) | Register own customers + log service requests only (scope ❓D-02). |
| **Finance / Claims approver** | Management console | SSI/PI approval, GST invoice, cancellation/revision, payment tracking. *(May map to same person as Manager — D-24.)* |
| **HR / Payroll** (later phase) | Restricted HR area | Employee lifecycle, payroll, incentive release. |

> **Customer** is a *subject*, not a user — no login. They interact only via OTP / sign-off during a visit, and via SMS/WhatsApp notifications.

## 2. External systems
| External system | Direction | Initial treatment |
|-----------------|-----------|-------------------|
| **SAP (ERP)** | in/out (stock docs, invoices, orders, master sync) | **Boundary modelled, no live sync** — adapter + data fields only (❓D-29). |
| **WhatsApp bot / IVR** | inbound (auto-log service requests) | **Stub adapter**; manual + internal intake first (❓D-28). |
| **SMS / Email gateway** | outbound (notifications, OTP) | Adapter; pluggable provider. |
| **Payment / remittance** | inbound (claim settlement) | Boundary + manual recording initially (❓D-17). |
| **GST e-invoice / e-sign** | outbound (tax invoice, Aadhaar-style sign) | Boundary modelled; generation local, statutory sign pluggable. |
| **Object/file storage** | in/out (photos, reports, certificates) | Storage abstraction (local → object store). |
| **Maps/geocoding** (optional) | outbound (reverse-geocode GPS) | Optional adapter for check-in evidence. |

## 3. Context diagram

```mermaid
flowchart LR
    ADMIN(["Admin"]) --- SOMS
    MGR(["Manager"]) --- SOMS
    OPS(["Support / Ops"]) --- SOMS
    DLR(["Dealer user"]) --- SOMS
    FIN(["Finance"]) --- SOMS
    TECH(["Technician (PWA)"]) --- SOMS
    CUST(["Customer (no login)"]) -. OTP / notifications .- SOMS

    SOMS{{"SOMS<br/>Service Operations Mgmt System"}}

    SOMS <-. adapter .-> SAP["SAP ERP (modelled, no live sync)"]
    SOMS <-. stub .-> MSG["WhatsApp / IVR"]
    SOMS -. outbound .-> COMMS["SMS / Email / OTP"]
    SOMS <-. adapter .-> PAY["Payment / remittance"]
    SOMS -. outbound .-> GST["GST e-invoice / e-sign"]
    SOMS <--> FILES[("File / image storage")]
    SOMS -. optional .-> MAPS["Geocoding"]
```

## 4. System boundaries
**Inside SOMS:** all service-operations business logic, RBAC/policy, audit, document generation (invoices/certificates), notification orchestration, file metadata, business-policy configuration.
**Outside (adapters):** SAP master/stock truth, messaging transport, payment settlement, statutory e-sign, geocoding, raw file bytes (delegated to storage).
**Explicitly excluded:** customer self-service portal; native mobile apps; live SAP/WhatsApp/IVR in the first release.

## 5. Data ownership at the boundary
- **SOMS owns:** customers, service requests, visits, technicians, local stock movements, claims/PIs, AMC records, audit, policies.
- **SAP remains source of truth** for central masters/stock/orders once integrated; until then SOMS holds its own editable-by-config copies and marks SAP-origin fields read-only-when-synced.
- **PII handling:** customer personal data stays inside SOMS; never sent to external services except required notification transport (minimised payloads).
