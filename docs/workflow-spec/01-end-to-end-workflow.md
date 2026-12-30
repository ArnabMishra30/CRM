# 01 — Complete Real-Life End-to-End Workflow

> Deliverable 1. The whole service operation as one story, then the module dependency map, then a consistency review (Task G).
> Tags: ✅[V] verified · 🧩[O] owner · 💡[P] proposed · ❓[U] unconfirmed (→ [07](07-business-decision-register.md)).

---

## 1. The service operation in one paragraph (plain English)
A **customer** (and their **product**) must exist in the system before anything else — created by an authorized **employee** or **dealer user**, never by the customer (there is no customer portal). When something breaks, a **complaint** is logged (internally, by dealer, or via WhatsApp/IVR). The complaint is validated (warranty in/out, product, serial) and **assigned to a technician**, who must **accept or reject** it. On acceptance a **visit is scheduled**; the technician **checks in on site (GPS + evidence)**, diagnoses, and either fixes it from stock, **requests parts**, or raises a **replacement**. The technician files a **job report with photos**; the customer confirms (**OTP/sign-off**); a **manager verifies** the report (and can reject it). The complaint is **closed**. Each closed, verified complaint becomes a **claimable line** with an **SSI payout**; monthly these roll into a **Proforma Invoice**, which is **approved** and turned into a **GST tax invoice** billed to Hintastica; payment is tracked. Technician **incentives** (HR, later phase) are released only after this service verification. Running in parallel the whole time: **escalations** (TAT breaches), **customer-dissatisfaction** handling, **reopening**, **inventory movements** (inward/outward/RGP/defective/reconciliation), **AMC** sales and renewals, and **audit logging** of every important action.

---

## 2. End-to-end flow (happy path + main branches)

```mermaid
flowchart TD
    A["Customer + Product exist<br/>(employee/dealer registers) 🧩"] --> B["Complaint logged<br/>internal / dealer / WhatsApp / IVR ✅🧩"]
    B --> C{"Validate:<br/>product, serial,<br/>warranty IN/OUT ✅"}
    C -->|Invalid / duplicate| C1["Correct or cancel ❓"]
    C -->|Valid| D["Assign technician ✅"]
    D --> E{"Technician<br/>accept / reject? 🧩"}
    E -->|Reject + reason| D2["Supervisor reassigns 🧩"] --> D
    E -->|Accept| F["Schedule visit<br/>SLA clock starts 🧩"]
    F --> G{"On time?"}
    G -->|Delayed| G1["Mandatory delay reason<br/>+ alert supervisor 🧩"] --> F
    G -->|Visit| H["GPS check-in<br/>+ location evidence 🧩"]
    H --> I["Diagnose"]
    I --> J{"Parts needed?"}
    J -->|In van/HSP stock| K["Consume part ✅"]
    J -->|Must request| J1["Parts request → approval ❓"] --> J2{"Available?"}
    J2 -->|Yes| J3["Issue RGP/NRGP to tech ✅"] --> K
    J2 -->|No / discontinued| J4["Alternate part / MSL PO /<br/>parts-pending / replacement ✅💡"]
    J -->|Not repairable| R["Replacement inquiry ✅"]
    K --> L["GPS check-out ✅🧩"]
    R --> L
    J4 --> L
    L --> M["Job report + photos<br/>+ customer OTP/sign-off 🧩"]
    M --> N{"Manager verifies<br/>job report? 🧩"}
    N -->|Reject| N1["Rework / re-visit 🧩"] --> F
    N -->|Verify| O["Close complaint<br/>CR No + CR amount ✅"]
    O --> P{"Customer satisfied?"}
    P -->|Dissatisfied| P1["Reopen / dissatisfaction case ❓"] --> F
    P -->|OK| Q["Closed + warranty outcome recorded ✅"]
    Q --> S["Eligible for claim?<br/>(closed + verified) 🧩"]
    S --> T["SSI payout per line<br/>(configurable matrix) 🧩"]
    T --> U["Monthly Proforma Invoice ✅"]
    U --> V{"Claim approved? ✅"}
    V -->|Rejected| V1["Correct & resubmit ❓"] --> U
    V -->|Approved| W["GST tax invoice → Hintastica ✅"]
    W --> X["Payment tracked ❓"]
    X --> Y["Technician incentive released<br/>(HR, later phase) 🧩"]

    %% parallel lanes
    F -.TAT breach.-> Z["Escalation ticket ✅"]
    Z -.-> F
```

### Parallel / always-on processes
- **Escalation** ✅[V] — a TAT breach at any open stage spawns an escalation ticket; resolved with pending-reason + remark + expected-closure-date.
- **Inventory lifecycle** ✅[V] — SAP inward → bin → Fresh/Faulty stock → issue (RGP/NRGP) → consume → defective return → challan out → **reconciliation** 🧩[O].
- **AMC** ✅[V] — lead → sale → certificate → slab stock/purchase/SAP; **expiry & renewal** ❓[U].
- **Audit logging** 🧩[O] — every important operation (status change, approval, stock move, invoice, permission change) is logged.

---

## 3. Cross-module dependency map

```mermaid
flowchart LR
    CUST["Customer Mgmt 🧩"] --> CMP["Complaint Mgmt ✅🧩"]
    PROD["Product/Model/Warranty master ✅"] --> CMP
    CMP --> TECH["Technician Mgmt ✅🧩"]
    TECH --> INV["Inventory / Parts ✅🧩"]
    INV --> CMP
    CMP --> CLM["Claims & Financial ✅🧩"]
    TECH --> CLM
    CLM --> HR["HR / Payroll & Incentives 🧩(later)"]
    CMP --> RPT["Reports ✅"]
    INV --> RPT
    TECH --> RPT
    AMC["AMC ✅"] --> CUST
    AMC --> INV
    RBAC["Access Control + Audit 🧩"] -.governs.-> CUST & CMP & TECH & INV & CLM & HR & AMC
```

**Key dependency rules**
1. **No complaint without a customer + product** (Customer Mgmt and Product master are prerequisites). ✅/🧩
2. **No claim without a closed, manager-verified complaint.** 🧩[O] (adds manager verification as a gate before claim eligibility — new vs Stage 1, where closure alone fed claims.)
3. **No technician incentive (HR) without an approved claim / verified service.** 🧩[O]
4. **Technician eligibility for assignment depends on attendance** (present) and standing (not blocked for repeated delays). 🧩[O]
5. **Parts consumption links Inventory ↔ Complaint ↔ Claim** (part-used feeds reports and defective-return). ✅

---

## 4. Lifecycle ownership summary (who drives each stage)
| Stage | Primary driver | Approver / gate |
|-------|----------------|-----------------|
| Customer & product registration | Employee / Dealer user 🧩 | dedupe check ❓ |
| Complaint logging & validation | Care desk / HSP / channel bot ✅🧩 | — |
| Assignment & accept/reject | HSP/Supervisor → Technician ✅🧩 | technician acceptance 🧩 |
| Visit, GPS, diagnosis, parts | Technician ✅🧩 | parts approval ❓ |
| Job report & evidence | Technician 🧩 | **Manager verification** 🧩 |
| Closure & CR capture | HSP/Technician ✅ | manager-verified gate 🧩 |
| Escalation | Care desk raises / HSP responds ✅ | expected-closure ✅ |
| Claim → PI → invoice | HSP → CPD/Finance ✅ | SSI/PI approval ✅ |
| Incentive release | HR/Payroll 🧩 | service verification 🧩 |

---

## 5. What changed vs the Stage-1 reference portal (owner additions)
The reference HSP portal **does not** visibly implement these; the owner has **added** them 🧩[O]:
- Technician **accept/reject with reason**; SLA & delayed-visit **alerts**; **GPS check-in/out** with evidence; **OTP/customer confirmation**; **manager verification / rejection** of job reports; repeated-delay & behaviour **monitoring**.
- Explicit **customer registration with unique ID** by employees/dealers (reference created customers implicitly inside complaint/AMC).
- **Granular RBAC + record-level access + audit logs.**
- **HR/payroll/incentives** (later phase) gated on service verification.
- Explicit **parts request & approval**, **parts-unavailable** handling, **inventory reconciliation**, **AMC renewal**, **claim rejection/correction**, **invoice cancellation/revision**.

---

## 6. Consistency review (Task G) — contradictions, missing transitions, disconnected modules

### 6.1 Contradictions to resolve
| # | Issue | Detail | Resolution → |
|---|-------|--------|--------------|
| G1 | **Closure vs claim gate** | Stage 1: closure (CR capture) feeds claims directly. Owner: manager must verify job report. If a complaint is *closed* but *not manager-verified*, is it claimable? | [D-07](07-business-decision-register.md) — propose: closure requires verification, so "closed" implies "verified". |
| G2 | **Who closes a complaint** | Stage 1 shows HSP capturing CR amount; owner adds manager verification. Does the technician "complete", and HSP/manager "close"? | [D-05](07-business-decision-register.md) — propose split: `Completed` (tech) → `Verified` (manager) → `Closed`. |
| G3 | **GPS as proof** | Owner: "GPS alone must not be conclusive proof." So check-in cannot by itself prove a visit. | [D-11](07-business-decision-register.md) — require GPS **+** (OTP or photo or customer sign-off). |
| G4 | **Customer master vs implicit creation** | Stage 1 had no customer master; owner requires explicit registration + unique ID. Complaints via WhatsApp/IVR may arrive for unknown customers. | [D-01](07-business-decision-register.md) — bot-created provisional customer, later verified/merged. |

### 6.2 Missing transitions (statuses implied but never defined)
- Complaint: **Cancelled**, **Reopened**, **On-Hold (Parts Pending)**, **Rejected-by-Technician**, **Completed vs Verified vs Closed**. → [04](04-status-transitions.md), [D-05](07-business-decision-register.md).
- Visit: a complaint may have **multiple visits** — needs a child "Visit" entity with its own status. 🧩[O] → [04](04-status-transitions.md).
- Claim: **Rejected → Corrected → Resubmitted**; Invoice **Cancelled/Revised**. → [06](06-claims-financial-workflow.md).

### 6.3 Disconnected modules (need an explicit link)
- **Technician performance** (delays, behaviour complaints) → must feed **assignment eligibility** and **HR incentives**. Currently no link defined. 🧩[O]/💡[P] → [D-12](07-business-decision-register.md).
- **Customer dissatisfaction / feedback** → not present in Stage 1; needs a capture point and a link to reopening + technician quality. ❓[U] → [D-09](07-business-decision-register.md).
- **AMC expiry** → should trigger renewal lead + affect warranty/claim logic; no link today. ❓[U] → [D-16](07-business-decision-register.md).
- **Inventory reconciliation** → no defined cadence/authority; needed to trust Fresh/Faulty counts used by claims/reports. 🧩[O] → [D-14](07-business-decision-register.md).
