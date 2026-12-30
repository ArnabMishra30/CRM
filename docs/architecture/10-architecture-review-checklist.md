# 10 — Architecture Review Checklist

> Final validation. Cross-checks every requirement, workflow, and audited HSP capability against the architecture, flags gaps, and states readiness for database design (Prompt 3).

## 1. Coverage — Prompt-2 business modules → architecture home
| Module (Prompt §4) | Covered by | OK |
|--------------------|-----------|----|
| A. Dashboard | [04 §A](04-business-module-architecture.md), role dashboards [03 §5](03-user-access-architecture.md) | ✅ |
| B. Customer Management | [04 §B](04-business-module-architecture.md) (profile, addresses, dedupe/merge, dealer-created) | ✅ |
| C. Complaint & Service | [04 §C](04-business-module-architecture.md), statuses [../workflow-spec/04-status-transitions.md](../workflow-spec/04-status-transitions.md) | ✅ |
| D. Technician + visit verification | [04 §D](04-business-module-architecture.md), [07 PWA](07-technician-pwa-architecture.md), GPS/OTP [06 §7](06-security-and-audit-architecture.md) | ✅ |
| E. Inventory & Spare Parts | [04 §E](04-business-module-architecture.md) (all reference ops + request/approval, reconciliation) | ✅ |
| F. AMC | [04 §F](04-business-module-architecture.md) (lead→sale, cert, validity/expiry, renewal) | ✅ |
| G. Claims & Financial | [04 §G](04-business-module-architecture.md) (SSI config, PI, GST invoice, cancel/revise, payment) | ✅ |
| H. Reports | [04 §H](04-business-module-architecture.md) (8 audited + operational/financial/perf/mgmt) | ✅ |
| I. HR (later) | [04 §I](04-business-module-architecture.md) seam + incentive event | ✅ (deferred) |
| Access model (3 experiences) | [03](03-user-access-architecture.md) | ✅ |

## 2. Coverage — architecture ↔ `workflow-spec/02-module-workflows.md`
| Workflow group | Architectural home | OK |
|----------------|-------------------|----|
| Customer (W-CUST-01..03) | customers module [04 §B] | ✅ |
| Complaint (W-CMP-01..13) | complaints + visits [04 §C], statuses [wf 04] | ✅ |
| Technician (W-TECH-01..06) | technicians [04 §D] + PWA [07] | ✅ |
| Access/Audit (W-AC-01..02) | rbac [03] + audit [06] | ✅ |
| HR (W-HR-01..02) | hr seam [04 §I] + incentive event | ✅ (deferred) |
| Inventory (W-INV-01..08) | inventory [04 §E] | ✅ |
| AMC (W-AMC-01..04) | amc [04 §F] | ✅ |
| Claims (W-CLM-01..09) | claims [04 §G] + policy-config | ✅ |

## 3. Coverage — nine audited HSP modules (no capability dropped)
| Audited HSP module (reference) | SOMS architecture mapping | OK |
|-------------------------------|---------------------------|----|
| Dashboard | Dashboard module (role-specific) | ✅ |
| Call Creation (AMC lead/sell/userdata/complain view) | AMC [04 §F] + Complaint intake [04 §C] | ✅ |
| Inward Stock | Inventory inward movements [04 §E] / SAP boundary [05] | ✅ |
| Outward Stock | Inventory outward (issue/challan/retail) [04 §E] | ✅ |
| Inventory | Inventory stock/bins/fresh-faulty + masters [04 §E] | ✅ |
| Complaint Info | Complaint + Technician + Visit + Escalation + Replacement | ✅ |
| Reports | Reports module (8 audited reports) [04 §H] | ✅ |
| HSP Claim | Claims & Financial (SSI→PI→GST invoice) [04 §G] | ✅ |
| Parts Management | Inventory masters (part/model/BOM/alternate/discontinued/e-cat) [04 §E] | ✅ |
| (+ Reset Password / Logout) | auth module [03] | ✅ |

## 4. Coverage — owner's additional requirements
| Requirement | Covered | OK |
|-------------|---------|----|
| Granular RBAC (module+action+record-level), configurable | [03](03-user-access-architecture.md) | ✅ |
| One Manager role initially | ADR-11, [03] | ✅ |
| Technician accountability (accept/reject, SLA, delay reasons, reassignment) | [04 §D](04-business-module-architecture.md), [07] | ✅ |
| GPS + OTP/photo proof; GPS not sole proof; exceptions w/ review | [06 §7](06-security-and-audit-architecture.md), [07 §4](07-technician-pwa-architecture.md) | ✅ |
| Manager verification before claim | ADR-20, [04 §C/§G] | ✅ |
| Configurable + versioned SSI; no hardcoded rates | ADR-12, [04 §G], policy-config | ✅ |
| Audit logs for important ops | [06 §4](06-security-and-audit-architecture.md) | ✅ |
| Technician mobile-first PWA, no native | [07](07-technician-pwa-architecture.md) | ✅ |
| No customer portal | ADR-22, [01](01-system-context.md) | ✅ |
| SAP modelled/no live sync; WhatsApp/IVR stub | ADR-14/15, [05](05-integration-architecture.md) | ✅ |
| No Docker/Redis; separate FE/BE | ADR-18, [08](08-deployment-and-environment-architecture.md) | ✅ |
| HR future-proofed (restricted, incentive gated) | [04 §I], ADR-24 | ✅ |

## 5. Contradictions check
| Earlier item | Status in architecture |
|--------------|------------------------|
| G1 closure vs claim gate | Resolved — verification gates eligibility (ADR-20). |
| G2 who closes | Resolved — Completed(tech)→Verified(Manager)→Closed. |
| G3 GPS as proof | Resolved — multi-signal proof (ADR-21). |
| G4 customer master vs implicit | Resolved — explicit customers module + provisional/merge. |
| Supervisor vs Manager (D-25) | Resolved — single Manager role (ADR-11). |
➡ **No open architectural contradictions.**

## 6. Gaps / missing decisions (explicit — not silently assumed)
- **🔴 Blockers before Prompt 3 (database):** D-18 (SSI matrix), D-01 (dedupe/merge), D-02 (dealer scope), D-05/D-07 (closure/verification), D-06 (cancel/reopen post-claim), D-11 (proof combo), D-13 (SLA), D-21 (RBAC catalogue). These shape entities/relationships.
- **🟠 Can proceed, refine per module:** D-14, D-15, D-16, D-17, D-19, D-20, D-22, D-24, D-26, D-30.
- **Hosting choices (open):** managed vs self-hosted Postgres; FE host — owner preference ([08 §8](08-deployment-and-environment-architecture.md)).
- No requirement was dropped; every unknown is routed to policy-config or the decision register.

## 7. Readiness for database design (Prompt 3)
**Architecturally ready — conditionally.** The module boundaries, access model, integration seams, and cross-cutting services are complete and contradiction-free; the design can absorb any reasonable answer to the open items via policy-config, the generic scope model, and adapters.

**Recommended gate before Prompt 3:** settle the **🔴 blockers** (especially **D-18 SSI matrix**, **D-05/D-07 closure/verification**, **D-01/D-02/D-21 identity+scope+RBAC**, **D-11 proof**) — because these directly determine core entities and relationships the ERD must express. The 🟠 items can be modelled as configurable without blocking.

## 8. Sign-off
- [ ] Architecture reviewed and accepted
- [ ] 🔴 blocker decisions answered (or explicitly deferred with accepted risk)
- [ ] **Proceed to Prompt 3 — database design**
- Approver: __________________ Date: __________
