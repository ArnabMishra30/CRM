# 03 — Role-Wise Responsibility Matrix

> Deliverable 3. Who does what, and who approves, across every module.
> Legend: **P** = performs · **A** = approves/gates · **C** = contributes/assists · **I** = informed · — = no access.
> Tags: ✅[V] role verified in Stage 1 · 🧩[O] owner-introduced · 💡[P] proposed · ❓[U] scope to confirm.

## Roles
| Code | Role | Source | Notes |
|------|------|--------|-------|
| CUST | Customer | 🧩 | **No portal.** Subject of records; confirms via OTP/sign-off only. |
| DLR | Dealer user | 🧩 | May register customers + log complaints (scope ❓D-02). |
| CD | Care Desk (internal) | ✅ | `HSILUSR####`; logs/escalates complaints. |
| HSP | HSP / Service-Centre admin | ✅ | The verified ML710 role; runs local ops. |
| TECH | Technician / Engineer | ✅🧩 | Mobile PWA; accept/reject, visits, reports. |
| SUP | Supervisor / Manager | 🧩 | Verifies reports, intervenes, reassigns. |
| CPD | CPD / HO (central) | ✅(B) | Owns masters, replacement decisions, claim approval. |
| FIN | Finance / Claims approver | 🧩(B) | PI/invoice/payment. (May = CPD.) |
| STORE | Store / Inventory user | ✅ | Often the HSP; stock movements. |
| HR | HR / Payroll admin | 🧩 | Later phase; restricted. |
| SYS | System administrator | 🧩 | RBAC, audit, config. |

---

## A. Customer & Product
| Responsibility | CUST | DLR | CD | HSP | SUP | CPD | SYS | Tag |
|---|---|---|---|---|---|---|---|---|
| Register customer (unique ID) | — | P | P | P | I | — | — | 🧩 |
| Duplicate review / merge | — | — | C | P | A | — | — | ❓D-01 |
| Maintain product/model/warranty master | — | — | — | I (read) | — | **P/A** | — | ✅(central) |

## B. Complaint
| Responsibility | CUST | DLR | CD | HSP | TECH | SUP | CPD | Tag |
|---|---|---|---|---|---|---|---|---|
| Log complaint | C(req) | P | P | P | — | — | — | ✅🧩 |
| Validate / triage | — | — | P | P | — | C | — | 💡 |
| Assign technician | — | — | C | P | — | P | — | ✅ |
| Accept / reject assignment | — | — | — | I | **P** | I | — | 🧩 |
| Reassign | — | — | — | P | C | **P/A** | — | ✅🧩 |
| Execute visit (GPS, repair) | C(confirm) | — | — | — | **P** | I | — | 🧩 |
| Job report + evidence | C(OTP) | — | — | — | **P** | — | — | 🧩 |
| **Verify job report** | — | — | — | C | — | **A** | — | 🧩D-07 |
| Close + CR capture | — | — | — | **P** | — | A(gate) | — | ✅ |
| Cancel / reopen | — | — | P(cancel) | P | — | A(reopen) | — | ❓D-06 |
| Escalation response | — | — | P(raise) | **P** | — | I | I | ✅ |
| Replacement inquiry | — | — | — | P | C | — | **A** | ✅❓D-15 |
| Dissatisfaction / feedback | C | — | P | C | — | A | — | ❓D-09 |

## C. Technician
| Responsibility | TECH | HSP | SUP | HR | SYS | Tag |
|---|---|---|---|---|---|---|
| Onboard engineer user | — | P | C | I | — | ✅ |
| Attendance (P/A) | P | C | I | — | — | ✅ |
| SLA / delay monitoring | C(reason) | C | **P/A** | — | — | 🧩D-13 |
| GPS check-in/out | **P** | — | I | — | — | 🧩D-11 |
| Performance / behaviour review | — | C | **P/A** | C | — | 🧩D-12 |
| Block / unblock assignment | — | C | **A** | C | — | 💡D-12 |

## D. Inventory & Parts
| Responsibility | TECH | STORE/HSP | SUP | CPD | SYS | Tag |
|---|---|---|---|---|---|---|
| Receive SAP inward + bin | — | **P** | I | I | — | ✅ |
| Parts request | **P** | C | — | — | — | 💡D-15 |
| Approve parts request | — | P | A | A(high-value?) | — | ❓D-15 |
| Issue to engineer (RGP/NRGP) | I | **P** | — | — | — | ✅ |
| Parts-unavailable decision | C | P | C | **A** | — | ✅💡 |
| Defective receive / challan | P(return) | **P** | — | I(WH) | — | ✅ |
| Retail sale | — | **P** | — | — | — | ✅ |
| Reconciliation / adjustment | — | P | **A** | A | — | 🧩D-14 |

## E. AMC
| Responsibility | HSP | CPD | FIN | SYS | Tag |
|---|---|---|---|---|---|
| Lead → sale | **P** | C | — | — | ✅ |
| Certificate | P(system) | — | — | — | ✅ |
| Slab purchase / SAP | **P** | A? | I | — | ✅❓ |
| Expiry → renewal | P | I | — | C(reminder) | ❓D-16 |

## F. Claims & Financial
| Responsibility | HSP | CPD | FIN | HR | SYS | Tag |
|---|---|---|---|---|---|---|
| Eligibility (closed+verified) | C | — | — | — | P(system) | 🧩 |
| SSI payout (matrix) | I | **A(rates)** | C | — | P(compute) | 🧩D-18 |
| SSI approve / reject line | — | **A** | C | — | — | ✅❓D-19 |
| Generate monthly PI | **P** | I | C | — | — | ✅ |
| Approve PI | — | **A** | A | — | — | ✅ |
| Issue GST invoice | **P** | I | I | — | — | ✅ |
| Cancel / revise invoice | — | A | **P/A** | — | — | 🧩D-20 |
| Payment tracking | — | I | **P** | — | — | ❓D-17 |
| Incentive release | — | — | A | **P** | — | 🧩D-18 |

## G. Access Control & Audit
| Responsibility | SYS | SUP | CPD | HR | Tag |
|---|---|---|---|---|---|
| Define roles & permissions | **P** | C | C | C | 🧩D-21 |
| Record-level access rules | **P** | C | C | — | 🧩 |
| Grant sensitive (payroll) access | **P/A** | — | — | A | 💡(dual-control) |
| Audit log review | P | C | C | C | 🧩D-22 |

## H. HR / Payroll (later)
| Responsibility | HR | SUP | FIN | SYS | Tag |
|---|---|---|---|---|---|
| Employee lifecycle / transfer / deactivate | **P** | C | — | C(access) | 🧩 |
| Attendance / leave | P | C | — | — | 🧩later |
| Salary / deductions / payslip | **P(restricted)** | — | A | — | 🧩later |
| Incentive (service-verified) | **P** | C | A | — | 🧩D-18 |

> **Unconfirmed role scopes** → Decision Register: dealer scope (D-02), CPD-vs-Finance split (D-24), supervisor vs manager distinction (D-25).
