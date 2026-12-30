# 01 — Entity Relationship Diagram

> Split into logical domains for readability. Cardinality shown on each relationship. Soft FKs (actor/config refs) are omitted from the diagrams to keep them legible — they are listed in [02-table-catalog.md](02-table-catalog.md). Enums are not drawn.

## Domain 1 — Identity & Access
```mermaid
erDiagram
  ORGANIZATION ||--o{ BRANCH : has
  BRANCH ||--o{ BRANCH : "parent of"
  BRANCH ||--o{ DEALER : hosts
  BRANCH ||--o{ USER : "home branch"
  DEALER ||--o{ USER : "dealer users"
  USER ||--o{ USER_ROLE : has
  ROLE ||--o{ USER_ROLE : assigned
  ROLE ||--o{ ROLE_PERMISSION : grants
  PERMISSION ||--o{ ROLE_PERMISSION : in
  USER ||--o{ SCOPE_GRANT : scoped-by
  USER ||--o{ REFRESH_TOKEN : owns
  USER ||--o| TECHNICIAN : "is (optional)"
  USER ||--o| EMPLOYEE : "is (optional)"
```

## Domain 2 — Organisation & Masters
```mermaid
erDiagram
  PRODUCT_DIVISION ||--o{ PRODUCT_CATEGORY : groups
  PRODUCT_CATEGORY ||--o{ PRODUCT_CATEGORY : "subcategory of"
  BRAND ||--o{ PRODUCT_MODEL : brands
  PRODUCT_CATEGORY ||--o{ PRODUCT_MODEL : categorises
  PRODUCT_MODEL ||--o{ BOM : "has BOM"
  SPARE_PART ||--o{ BOM : "in BOM"
  SPARE_PART ||--o{ ALTERNATE_PART : "main"
  SPARE_PART ||--o{ ALTERNATE_PART : "alternate"
  PRODUCT_MODEL ||--o{ WARRANTY_POLICY : "model warranty"
  SPARE_PART ||--o{ WARRANTY_POLICY : "part warranty"
  PRODUCT_MODEL ||--o{ ECATALOGUE_DOCUMENT : "catalogue"
  SERVICE_CATEGORY ||--o{ COMPLAINT_TYPE : groups
```
Config/master singletons (no diagram edges): `CompanyCode`, `ReasonCode`, `GstTaxConfig`, `BillingEntity`, `BusinessPolicy`, `NumberSequence`. (`SlaPolicy` now links to `Complaint` — see Domain 4.)

## Domain 3 — Customer
```mermaid
erDiagram
  CUSTOMER ||--o{ CUSTOMER_ADDRESS : has
  CUSTOMER ||--o{ CUSTOMER_CONTACT : has
  CUSTOMER ||--o{ CUSTOMER_PRODUCT : owns
  CUSTOMER ||--o{ CUSTOMER_MERGE : "survivor of"
  CUSTOMER ||--o| CUSTOMER_MERGE : "merged as (sole merge link)"
  PRODUCT_MODEL ||--o{ CUSTOMER_PRODUCT : "model of"
  DEALER ||--o{ CUSTOMER : "created by"
```

## Domain 4 — Complaint & Service
```mermaid
erDiagram
  CUSTOMER ||--o{ COMPLAINT : raises
  CUSTOMER_PRODUCT ||--o{ COMPLAINT : "about"
  CUSTOMER_ADDRESS ||--o{ COMPLAINT : "service at"
  BRANCH ||--o{ COMPLAINT : owns
  SLA_POLICY ||--o{ COMPLAINT : "SLA applied"
  COMPLAINT ||--o{ COMPLAINT_STATUS_HISTORY : logs
  COMPLAINT ||--o{ ASSIGNMENT : "assigned (history)"
  COMPLAINT ||--o| ASSIGNMENT : "current"
  TECHNICIAN ||--o{ ASSIGNMENT : receives
  COMPLAINT ||--o{ VISIT : "has visits"
  ASSIGNMENT ||--o{ VISIT : "under"
  TECHNICIAN ||--o{ VISIT : performs
  VISIT ||--o{ VISIT_PROOF : proven-by
  VISIT ||--o{ OTP_VERIFICATION : confirms
  COMPLAINT ||--o{ JOB_REPORT : "reported"
  VISIT ||--o{ JOB_REPORT : "for visit"
  TECHNICIAN ||--o{ JOB_REPORT : "reported by"
  COMPLAINT ||--o{ PART_REQUEST : needs
  SPARE_PART ||--o{ PART_REQUEST : "of part"
  SPARE_PART ||--o{ PART_REQUEST : "alternate part"
  COMPLAINT ||--o{ ESCALATION : escalated
  ESCALATION ||--o{ ESCALATION_HISTORY : timeline
  COMPLAINT ||--o{ REPLACEMENT_INQUIRY : "replacement"
```

## Domain 5 — Inventory (ledger)
```mermaid
erDiagram
  INVENTORY_LOCATION ||--o{ STORAGE_BIN : has
  INVENTORY_LOCATION ||--o{ STOCK_BALANCE : "balances"
  SPARE_PART ||--o{ STOCK_BALANCE : "of part"
  SPARE_PART ||--o{ STOCK_MOVEMENT : "moves"
  INVENTORY_LOCATION ||--o{ STOCK_MOVEMENT : "from"
  INVENTORY_LOCATION ||--o{ STOCK_MOVEMENT : "to"
  CHALLAN ||--o{ CHALLAN_LINE : lines
  CHALLAN ||--o{ STOCK_MOVEMENT : "via"
  INVENTORY_LOCATION ||--o{ CHALLAN : "from/to"
  PURCHASE_ORDER ||--o{ PURCHASE_ORDER_LINE : lines
  BRANCH ||--o{ PURCHASE_ORDER : raises
  INVENTORY_LOCATION ||--o{ PURCHASE_ORDER : "for location"
  RETAIL_SALE ||--o{ RETAIL_SALE_LINE : lines
  STOCK_RECONCILIATION ||--o{ STOCK_RECONCILIATION_LINE : lines
  INVENTORY_LOCATION ||--o{ STOCK_RECONCILIATION : "counted at"
  SAP_INWARD_DOCUMENT ||--o{ SAP_INWARD_LINE : lines
  TECHNICIAN ||--o| INVENTORY_LOCATION : "engineer stock"
  COMPLAINT ||--o{ STOCK_MOVEMENT : "consumed on"
```

## Domain 6 — AMC
```mermaid
erDiagram
  AMC_PLAN ||--o{ AMC_CONTRACT : "plan"
  CUSTOMER ||--o{ AMC_CONTRACT : holds
  CUSTOMER ||--o{ AMC_LEAD : "lead for"
  AMC_CONTRACT ||--o{ AMC_CONTRACT_PRODUCT : covers
  AMC_CONTRACT ||--o{ AMC_STATUS_HISTORY : logs
  AMC_CONTRACT ||--o| AMC_CONTRACT : "renewed from"
  AMC_PLAN ||--o{ AMC_STOCK_BALANCE : "slab stock"
  BRANCH ||--o{ AMC_STOCK_BALANCE : "at branch"
  AMC_PLAN ||--o{ AMC_STOCK_MOVEMENT : "slab ledger"
  BRANCH ||--o{ AMC_STOCK_MOVEMENT : "at branch"
  AMC_ORDER ||--o{ AMC_ORDER_LINE : lines
  AMC_PLAN ||--o{ AMC_ORDER_LINE : "of plan"
  AMC_CONTRACT ||--o{ COMPLAINT : "covers service"
```

## Domain 7 — Claims & Financial
```mermaid
erDiagram
  PAYOUT_MATRIX ||--o{ PAYOUT_MATRIX_RULE : contains
  COMPLAINT ||--o| CLAIM_LINE : "becomes"
  CLAIM_LINE ||--o{ CLAIM_STATUS_HISTORY : "decision history"
  PAYOUT_MATRIX ||--o{ CLAIM_LINE : "priced by (snapshot)"
  PROFORMA_INVOICE ||--o{ CLAIM_LINE : "rolls up"
  BRANCH ||--o{ PROFORMA_INVOICE : issues
  PROFORMA_INVOICE ||--o{ TAX_INVOICE : "revisions (1 active)"
  BILLING_ENTITY ||--o{ TAX_INVOICE : "billed to"
  TAX_INVOICE ||--o{ TAX_INVOICE_LINE : lines
  TAX_INVOICE ||--o{ CREDIT_NOTE : "cancel/revise"
  TAX_INVOICE ||--o{ PAYMENT : "paid by"
  TAX_INVOICE ||--o| TAX_INVOICE : "revised from"
```

## Domain 8 — Audit, Config, Integration
```mermaid
erDiagram
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ NOTIFICATION_PREFERENCE : prefers
  INTEGRATION_CONFIG }o--o{ INTEGRATION_LOG : "key"
  OUTBOX_EVENT }o--o{ EXTERNAL_REFERENCE : "(independent)"
```
`AuditLog`, `IntegrationLog`, `OutboxEvent`, `ExternalReference`, `BusinessPolicy` are **polymorphic/standalone** (link to any entity via `entityType`+`entityId`) — no hard edges by design.

## Domain 9 — Technician & HR (future)
```mermaid
erDiagram
  USER ||--o| TECHNICIAN : is
  EMPLOYEE ||--o| TECHNICIAN : "is (later)"
  BRANCH ||--o{ EMPLOYEE : employs
  TECHNICIAN ||--o{ ATTENDANCE : marks
  EMPLOYEE ||--o{ ATTENDANCE : "attendance (future)"
  TECHNICIAN ||--o{ TECHNICIAN_SKILL : "has skill"
  SKILL ||--o{ TECHNICIAN_SKILL : "skill of"
  TECHNICIAN ||--o{ TECHNICIAN_PERFORMANCE_SIGNAL : "performance"
  EMPLOYEE ||--o{ LEAVE_REQUEST : requests
  LEAVE_TYPE ||--o{ LEAVE_REQUEST : "type"
  EMPLOYEE ||--o{ SALARY_STRUCTURE : "pay (sensitive)"
  PAYROLL_PERIOD ||--o{ PAYSLIP : "period"
  EMPLOYEE ||--o{ PAYSLIP : "payslip (sensitive)"
  INCENTIVE_RULE ||--o{ INCENTIVE_RECORD : "rule"
  EMPLOYEE ||--o{ INCENTIVE_RECORD : earns
```

## Major cross-module relationships (why they exist)
1. **Customer → CustomerProduct → Complaint** — a complaint is always about a customer's owned product (model/serial/warranty), enabling warranty determination and claim pricing.
2. **Complaint → Assignment → Visit → VisitProof/OtpVerification** — the accountability chain; multiple assignments (reassignment history) and multiple visits per complaint, each with multi-signal proof.
3. **Complaint ⇒ ClaimLine ⇒ ProformaInvoice ⇒ TaxInvoice ⇒ Payment** — the money chain; a claim exists only for a verified-closed complaint, and the applied payout is snapshotted.
4. **StockMovement is the hub of inventory** — every balance change references a part, locations, and (where relevant) a complaint/visit/challan, so part-used/RGP/inward reports derive from one ledger.
5. **AmcContract → Complaint** — service can be covered by an active AMC, affecting warranty/charge logic.
6. **Technician ↔ Assignment/Visit/Attendance/PerformanceSignal** — drives eligibility and (future) incentives; Technician links to User now and Employee later without reshaping identity.
7. **Everything → AuditLog** (polymorphic) and **config tables** (SLA/payout/tax/reason/company) — cross-cutting, keeping business values configurable and actions traceable.
