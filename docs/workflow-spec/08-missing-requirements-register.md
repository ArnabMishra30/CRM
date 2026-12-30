# 08 — Missing Requirements Register

> Deliverable 8. Every workflow that is **required but not present (or only partial) in the verified reference portal** — so nothing is lost between Stage 1 and the build.
> Source: ✅ gap in verified flow · 🧩 owner's Task-C list · 💡 proposed. "In Stage 1?" = was it observed in the reference portal.
> P: 🔴 phase-1 core · 🟠 phase-1 if feasible · 🟢 later phase.

| # | Missing / partial workflow | In Stage 1? | Source | Where specified | Decision | P |
|---|----------------------------|-------------|--------|-----------------|----------|---|
| M-01 | **Customer registration** with unique ID by employee/dealer | Implicit only (via complaint/AMC) | 🧩 | [02 W-CUST-01](02-module-workflows.md) | D-02 | 🔴 |
| M-02 | **Duplicate customer** detection + merge | No | 🧩/💡 | [02 W-CUST-02](02-module-workflows.md) | D-01 | 🔴 |
| M-03 | Provisional customer from **WhatsApp/IVR** | No | 💡 | [02 W-CUST-03](02-module-workflows.md) | D-01/D-28 | 🟠 |
| M-04 | **Complaint cancellation** (+reason, pre-closure) | No | 🧩 | [02 W-CMP-11](02-module-workflows.md) | D-06 | 🔴 |
| M-05 | **Complaint reopening** (+window, post-claim handling) | No | 🧩 | [02 W-CMP-11](02-module-workflows.md) | D-06 | 🔴 |
| M-06 | **Multiple visits** per complaint (child Visit entity) | No (single job view) | 🧩 | [02 W-CMP-06](02-module-workflows.md), [04 §2](04-status-transitions.md) | D-10 | 🔴 |
| M-07 | Technician **accept/reject** with reason | No | 🧩 | [02 W-CMP-04](02-module-workflows.md) | D-08 | 🔴 |
| M-08 | **Reassignment** with reason + chain | ReAssign screen ✅ (no reason captured) | 🧩 | [02 W-CMP-05](02-module-workflows.md) | D-08 | 🟠 |
| M-09 | **SLA / scheduled-visit monitoring** + delay alerts + mandatory delay reason | No | 🧩 | [02 W-TECH-03](02-module-workflows.md) | D-13 | 🔴 |
| M-10 | **GPS check-in/out** + location evidence (not conclusive alone) | No | 🧩 | [02 W-TECH-04](02-module-workflows.md) | D-11 | 🔴 |
| M-11 | **OTP / customer confirmation** of service | No | 🧩 | [02 W-CMP-07](02-module-workflows.md) | D-11 | 🔴 |
| M-12 | **Manager verification / rejection** of job report | No | 🧩 | [02 W-CMP-09](02-module-workflows.md) | D-07 | 🔴 |
| M-13 | Technician **performance / behaviour monitoring** + blocking | No | 🧩 | [02 W-TECH-06](02-module-workflows.md) | D-12 | 🟠 |
| M-14 | Attendance **affects assignment eligibility** | Attendance ✅; no eligibility link | 🧩 | [02 W-TECH-02](02-module-workflows.md) | D-12 | 🟠 |
| M-15 | **Parts request & approval** step | Issue exists ✅; no request/approval | 🧩 | [05 W-INV-02](05-inventory-amc-workflows.md) | D-15 | 🟠 |
| M-16 | **Parts-unavailable** handling (alternate / MSL / discontinued / parts-pending) | Masters exist ✅; no decision flow | 🧩 | [05 W-INV-04](05-inventory-amc-workflows.md) | D-15 | 🟠 |
| M-17 | **Warranty exceptions** (expired AMC, goodwill, disputed) | Warranty IN/OUT ✅; no exception path | 🧩 | [02 W-CMP-10](02-module-workflows.md), [05 W-AMC-04](05-inventory-amc-workflows.md) | D-16/D-30 | 🟠 |
| M-18 | **Inventory reconciliation** + audit history | Movement history ✅; no reconciliation | 🧩 | [05 W-INV-08](05-inventory-amc-workflows.md) | D-14 | 🟠 |
| M-19 | **AMC expiry & renewal** | No | 🧩 | [05 W-AMC-04](05-inventory-amc-workflows.md) | D-16 | 🟠 |
| M-20 | **Claim rejection & correction** | SSI Approved only ✅; no reject path | 🧩 | [06 W-CLM-06](06-claims-financial-workflow.md) | D-19 | 🟠 |
| M-21 | **Invoice cancellation / revision** (GST credit note) | No | 🧩 | [06 W-CLM-07](06-claims-financial-workflow.md) | D-20 | 🟠 |
| M-22 | **Payment tracking & history** | PI/invoice history ✅; no payment receipt | 🧩 | [06 W-CLM-08](06-claims-financial-workflow.md) | D-17 | 🟠 |
| M-23 | **Configurable SSI payout matrix** | Fixed payouts shown ✅; not configurable | 🧩 | [06 W-CLM-02](06-claims-financial-workflow.md) | D-18 | 🔴 |
| M-24 | **Customer dissatisfaction / feedback (CSAT)** | Not found | 🧩 | [02 W-CMP-12](02-module-workflows.md) | D-09 | 🟠 |
| M-25 | **Replacement inquiry decision** outcome/states | Form exists ✅; decision not captured | ✅🧩 | [02 W-CMP-08](02-module-workflows.md) | D-15 | 🟢 |
| M-26 | **Granular RBAC + record-level access** | HSP role only ✅ | 🧩 | [02 W-AC-01](02-module-workflows.md) | D-21 | 🔴 |
| M-27 | **Audit logs** for important operations | Partial (escalation history) ✅ | 🧩 | [02 W-AC-02](02-module-workflows.md) | D-22 | 🟠 |
| M-28 | **Employee transfer & deactivation** (open-job handling) | No | 🧩 | [02 W-HR-01](02-module-workflows.md) | D-21 | 🟢 |
| M-29 | **HR: payroll, leave, payslip, incentive gating** | No | 🧩 | [02 §E](02-module-workflows.md) | D-18 | 🟢 (later) |
| M-30 | **Login/auth** screen & session (not captured in Stage 1) | Not captured | ✅gap | — | D-21 | 🔴 |

## Coverage check against owner's Task-C list
Every item the owner listed under Task C is captured above:
Customer lifecycle & duplicates → M-01/M-02/M-03 · Complaint cancel/reopen → M-04/M-05 · Multiple visits → M-06 · Technician reassignment → M-07/M-08 · Parts request & approval → M-15 · Parts unavailable → M-16 · Warranty exceptions → M-17 · Replacement inquiries → M-25 · Escalation → (verified ✅ [02 W-CMP-13]) · Customer dissatisfaction → M-24 · Manager rejection of job reports → M-12 · Inventory reconciliation → M-18 · AMC expiry/renewal → M-19 · Claim rejection/correction → M-20 · Invoice cancellation/revision → M-21 · Employee transfer/deactivation → M-28 · Attendance → eligibility → M-14. ✅ **No Task-C item unaddressed.**
