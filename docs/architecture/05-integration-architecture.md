# 05 — Integration Architecture

> All external touch-points sit behind **adapter interfaces** inside the `integrations` module. Implementations are swappable; the first release ships **stubs / model-only** adapters so the core system is fully functional without live external systems.

## 1. Adapter pattern (the rule for every integration)
```mermaid
flowchart LR
    SVC["Domain service<br/>(inventory / claims / amc / complaints / notifications)"]
    --> PORT["Port (interface)<br/>e.g. ErpPort, MessagingPort"]
    PORT --> IMPL1["Stub / Model impl (now)"]
    PORT -. later .-> IMPL2["Live impl (SAP API, WhatsApp, gateway)"]
```
- Domain code depends on the **port**, never a vendor SDK.
- Each adapter is **config-toggled** (`enabled: false` → stub) via policy-config/env.
- Inbound integrations (bot intake, payment) land through a thin controller → port → domain service.
- Outbound uses an **outbox pattern** (persist intent → dispatch) so nothing is lost when a live system is enabled later. No broker/Redis — a DB-backed outbox table + periodic dispatcher suffices.

## 2. SAP (ERP) boundary — modelled, **no live sync initially** (❓D-29)
- **Scope later:** stock inward docs, outward challans, invoices, AMC orders, master sync (parts/models).
- **Now:** define `ErpPort` (e.g., `pushChallan`, `pullInwardDocs`, `syncMasters`) with a **model-only implementation**; SAP-origin fields (SAP Doc#, Invoice#, doc type, WBS element, bins) exist on entities and are **editable locally until sync is enabled**, then become read-when-synced.
- **Direction when live:** mostly SAP → SOMS for masters/inward; SOMS → SAP for challans/claims. Reconciliation of SAP vs local counts flagged.
- **Risk:** SAP contract unknown → keep the port coarse; detailed mapping is a later spike.

## 3. Messaging — WhatsApp / IVR (❓D-28) — **stub adapters initially**
- **Purpose:** inbound auto-logging of service requests (reference did this via "WhatsApp bot" / "IVR").
- **Now:** `MessagingInboundPort` normalises an inbound message → provisional customer (D-01) + draft service request for Operations to confirm; a **stub** simulates this; manual + internal intake is the primary path first.
- **Later:** real WhatsApp Business / IVR providers behind the same port.
- **Outbound messaging** (updates to customers) uses the notification boundary (§5), not this inbound port.

## 4. Payment / remittance & GST invoicing boundary (❓D-17, D-20)
- **GST tax invoice generation** is **in-system** (numbering, CGST/SGST lines, HSN, totals, amount-in-words); **statutory e-sign / e-invoice** (Aadhaar-style signing, IRN) is a **pluggable port** (`EInvoicePort`) — stubbed first (generate unsigned/locally-signed PDF), live later.
- **Payment intake:** `PaymentPort` records remittances against invoices (full/partial/TDS) — manual entry now, gateway/bank-feed later.
- **Credit note / revision** flows through the same invoice service (D-20).

## 5. Email / SMS / Notification boundary
- Single **`NotificationPort`** with channel adapters: in-app, **SMS**, **email**, **push (PWA)**, and **OTP delivery**.
- Providers are config-selected; start with one SMS + one email provider (or console stub in dev).
- **OTP service** issues/validates purpose-scoped one-time codes for visit confirmation (short TTL, attempt-limited) — distinct from auth.
- Notification **triggers** are driven by domain events (e.g., `Assigned` → technician push; `AmcExpiring` → customer SMS) — see [04](04-business-module-architecture.md).
- **PII minimisation:** only the minimum identifier needed for transport leaves the system; customer personal data is never forwarded to analytics/third parties.

## 6. File & image storage
- **`StoragePort`** abstraction: local filesystem (dev / small deploy) → object storage (S3-compatible) later, same interface.
- Stores job photos, service evidence, job reports, AMC certificates, e-catalogue/document references, invoice PDFs.
- **Metadata in PostgreSQL** (owner, entity link, type, size, checksum, access scope); **bytes in storage**.
- **Access is permission-checked** and served via short-lived **signed URLs** — never public buckets. ([06](06-security-and-audit-architecture.md))
- Virus/type/size validation on upload; image EXIF/geo retained only where it is part of visit evidence (with consent).

## 7. Optional: geocoding
- `GeoPort` to reverse-geocode technician GPS for human-readable check-in location; optional, cache results; failure is non-blocking (store raw coords).

## 8. Integration summary
| Boundary | Port | Initial impl | Enable-later toggle | Decision |
|----------|------|--------------|---------------------|----------|
| SAP ERP | `ErpPort` | model-only | config | D-29 🔴 |
| WhatsApp/IVR inbound | `MessagingInboundPort` | stub | config | D-28 🟠 |
| SMS/Email/Push/OTP | `NotificationPort` | real(basic) / console-dev | config | — |
| GST e-sign / e-invoice | `EInvoicePort` | local generate, stub sign | config | D-20 🟠 |
| Payment/remittance | `PaymentPort` | manual entry | config | D-17 🟠 |
| File storage | `StoragePort` | local FS | config | — |
| Geocoding | `GeoPort` | optional/off | config | — |

**Principle:** the product is **fully usable with every external system stubbed**; turning one live is a config + adapter swap, not a redesign.
