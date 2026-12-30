# 06 — Audit, Configuration & Integration Schema

> Audit logs, the business-policy/config registry, SLA config, notifications, and integration logs/outbox. Implements [../architecture/05-integration-architecture.md](../architecture/05-integration-architecture.md) and [06-security-and-audit-architecture.md](../architecture/06-security-and-audit-architecture.md).

## 1. Audit (`audit_logs`) — append-only
- One row per important operation: `actorUserId` (soft FK), `actorRole`, `action` (e.g. `complaint.verify`, `invoice.cancel`, `customer.merge`, `rbac.grant`), `module`, `entityType`+`entityId` (polymorphic), `beforeData`/`afterData` (JSON), `scopeContext`, `ip`, `userAgent`, `requestId`, `outcome` (ALLOWED/DENIED).
- **Append-only by policy** — no update/delete via the app. **Hardened (Prompt 3.1):** DB-level `REVOKE UPDATE, DELETE` on `audit_logs` (and the ledgers/financial tables), plus optional `rowHash`/`prevHash` columns forming a tamper-evident hash chain. Enforcement level + retention is the D-22 policy decision — see [08 §8f](08-indexes-constraints-and-integrity.md).
- Indexed by `(entityType,entityId)`, `actorUserId`, `module`, `createdAt` for fast "history of X" and "actions by Y" queries.
- **Covered operations** (principle #11): status transitions, assignment/accept/reject, **manager verification**, closure/cancel/reopen, all stock movements & adjustments, parts approvals, claim/SSI/PI/invoice/credit-note/payment, AMC sale/renewal, **customer merge**, permission/role changes, HR/payroll (later), login/failed-login, integration pushes/pulls.

## 2. Business configuration / policy registry
Keeps unconfirmed & customer-specific values **out of code**:
| Table | Holds | Why a table |
|-------|-------|-------------|
| `business_policies` | versioned misc policies (reopen window, performance thresholds, visit-proof combination, accept-response window) as structured JSON | values differ per customer + change over time; versioned + effective-dated |
| `sla_policies` | SLA by service category / complaint type / priority / company; `responseMinutes`, `resolutionHours`, `warnAtPercent` | SLA is configurable (🧩 D-13) |
| `gst_tax_configs` | CGST/SGST/IGST rates, HSN, effective dates | tax must stay customer-configurable |
| `company_codes` | configurable company codes | no hardcoding |
| `reason_codes` | all reason lists by `ReasonCategory` | one table instead of many tiny ones |
| `billing_entities` | Principal(s) claims are billed to | configurable |
| `number_sequences` | business-code generation (`complaintNo`, `piNo`…) | formatting configurable per customer |

- `business_policies` uses JSON **only** for the policy value (genuinely variable shape); SLA/payout/tax use typed columns because their shapes are stable and queryable.

## 3. SLA configuration & tracking
- `sla_policies` defines targets; at complaint creation/assignment the service computes `complaints.slaResponseDueAt` / `slaResolutionDueAt` and stores them (snapshot). `slaBreached` flags breach.
- **No separate SLA-tracking table** — SLA performance reports derive from these timestamps + status history (avoids a redundant table).

## 4. Notifications
- `notifications` — per-user messages across channels (IN_APP/SMS/EMAIL/PUSH) with delivery `status` (PENDING→SENT→DELIVERED/FAILED→READ) and optional `entityType/entityId` deep-link.
- `notification_preferences` — per-user, per-category, per-channel opt-in.
- Delivery is driven by domain events ([04-business-module-architecture](../architecture/04-business-module-architecture.md)); the transport itself goes through adapters (below). OTP delivery reuses the notification transport but the OTP record lives in `otp_verifications` (visit domain).

## 5. Integration (adapter-friendly, SAP modelled only)
| Table | Purpose |
|-------|---------|
| `integration_configs` | per-integration enable + settings (SAP, WHATSAPP, IVR, SMS, EMAIL, PAYMENT, EINVOICE, STORAGE); starts disabled/stub |
| `integration_logs` | inbound/outbound call log (status, payload JSON, error, entity link) |
| `outbox_events` | **transactional outbox** — reliable outbound dispatch without a broker/Redis (status, attempts/`maxAttempts`, `lastError`, availableAt). **Idempotent (Prompt 3.1):** unique `dedupeKey` stops a producer writing the same event twice; consumers must also dedupe on the handled event id downstream |
| `external_references` | map internal entity ↔ external id (SAP/WhatsApp) where no dedicated field exists |
- **SAP**: modelled via `sap_inward_documents/_lines` (data) + `integration_configs` (disabled) + `external_references`/`sapDocNo` columns — **no live sync** (🧩 D-29).
- **WhatsApp/IVR**: inbound stub logs to `integration_logs`, creates provisional customer + draft complaint (🧩 D-28).
- JSON is used for `settings`, `payload`, `rawPayload` — non-relational by nature.

## Open items
D-22 (audit retention + tamper-evidence level), D-13 (SLA defaults), D-28/D-29 (integration enablement), D-09 (feedback/CSAT capture — currently via `business_policies` + notification until a dedicated model is confirmed).
