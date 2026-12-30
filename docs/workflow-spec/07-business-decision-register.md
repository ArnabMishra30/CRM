# 07 — Business Decision Register

> Deliverable 7. Every unresolved business rule, with: **what needs confirmation · why it matters · recommended default · what stays configurable.**
> Nothing here is assumed decided. A recommended default is a *proposal* to accept or override. **P** priority: 🔴 blocks architecture · 🟠 needed before that module · 🟢 can defer.
> Tag of origin: ✅ gap in verified flow · 🧩 owner-introduced · 💡 proposed.

---

## A. Customer & Complaint
| ID | Decision needed | Why it matters | Recommended default | Configurable? | P |
|----|-----------------|----------------|---------------------|---------------|---|
| **D-01** | Duplicate-customer rule + merge authority + match keys | Dirty data breaks complaint/AMC/claim linkage | Match on **mobile** (hard) + name/serial (soft); auto-flag, **supervisor merges**; bot creates **Provisional** | Match threshold, keys | 🔴 |
| **D-02** | Dealer user scope (register customers? log complaints? see only own?) | Security + data ownership | Dealer may register + log, **record-level access to own customers only** | Per-dealer permissions | 🔴 |
| **D-03** | Unknown product/serial at complaint time | Warranty + claim depend on product | Allow "unverified product" flag; verify before closure | On/off | 🟠 |
| **D-04** | Duplicate *open* complaint for same product | Double work / double claim | Warn + link; block second claim on same issue | Warn vs block | 🟠 |
| **D-05** | Split **Completed → Verified → Closed**; meaning of **Handover** | Defines who finishes vs who closes; claim gate | Adopt 3-state split; **Handover = transfer to another HSP/CPD** | Labels | 🔴 |
| **D-06** | Cancellation & reopening rules (who, reason, time window, post-claim) | Prevents abuse; affects claims | Cancel only **pre-closure** (+reason); reopen within **N days** (reason); reopen after claim → claim adjustment | Window N, authority | 🔴 |
| **D-07** | Is **manager verification mandatory** before claim eligibility? | Core contradiction G1 | **Yes** — closed implies verified | — (policy) | 🔴 |
| **D-08** | Technician accept/reject **response window** + no-response action | SLA + fairness | **30 min** to respond; else **auto-reassign** + supervisor alert | Window, auto on/off | 🟠 |
| **D-09** | Customer feedback / CSAT: capture channel + dissatisfaction path | Quality loop; not in Stage 1 | Post-closure **SMS/WhatsApp rating**; low score → dissatisfaction case | Channel, threshold | 🟠 |
| **D-10** | Visit abort reasons + reschedule limit | Multiple-visit control | Reason list (customer absent/site unsafe/incomplete parts); **max 3 reschedules** → escalate | Reasons, max | 🟢 |

## B. Technician
| ID | Decision needed | Why it matters | Recommended default | Configurable? | P |
|----|-----------------|----------------|---------------------|---------------|---|
| **D-11** | GPS-not-conclusive: what **pairs** with GPS as proof | Owner's explicit rule | GPS **+ one of** {customer OTP, geotagged photo, customer sign-off} | Which proofs required | 🔴 |
| **D-12** | Technician performance thresholds + **blocking** effect | Links quality → eligibility + incentives | Watch at **3** delays/30d; Block at **5** or a valid behaviour complaint; block → no assignment + incentive hold | Thresholds, actions | 🟠 |
| **D-13** | SLA definitions (per call type?) + alert timings | Delay monitoring core | SLA by **service call type**; alert at **80%** and **breach**; mandatory delay reason | SLA values, alert % | 🔴 |

## C. Inventory & AMC
| ID | Decision needed | Why it matters | Recommended default | Configurable? | P |
|----|-----------------|----------------|---------------------|---------------|---|
| **D-14** | Reconciliation cadence + adjustment authority | Trust in stock used by claims/reports | **Monthly** count; variance adjust needs **supervisor**; large variance → central | Cadence, limits | 🟠 |
| **D-15** | Parts request **approval** authority + threshold + alternate selection | Cost control + unavailable handling | Auto-approve **in-warranty low-value**; **HSP approves** else; **CPD** for high value; alternate chosen by store | Value thresholds | 🟠 |
| **D-16** | AMC expiry reminder window + expired-AMC complaint handling | Renewal revenue; warranty logic | Remind at **30 & 7 days**; complaint under expired AMC = **out-of-warranty/chargeable** | Windows | 🟠 |

## D. Claims & Financial
| ID | Decision needed | Why it matters | Recommended default | Configurable? | P |
|----|-----------------|----------------|---------------------|---------------|---|
| **D-17** | Does CRM **record payments** (partial, TDS) or mirror Hintastica? | Settlement visibility | Record receipts incl. **partial + TDS**; status Partially-Paid/Paid | Granularity | 🟠 |
| **D-18** | SSI payout **matrix**: dimensions, owner, versioning, per-location? + incentive gating | The core money rule; **biggest unknown** | Dimensions **call-type × warranty (× category)**; **CPD owns**, **versioned**, effective-dated; incentive released only after paid/verified | Rates, dimensions, per-location | 🔴 |
| **D-19** | SSI/PI **rejection** reasons + correction window | Owner-added reject path | Reason list; correct & resubmit within the claim period | Reasons, window | 🟠 |
| **D-20** | Invoice **cancellation/revision** policy (GST credit note, time limit) | Statutory correctness | GST **credit note** for cancel; revision = new invoice linked; within FY | Limits | 🟠 |

## E. Access, Audit, Integrations, Facts
| ID | Decision needed | Why it matters | Recommended default | Configurable? | P |
|----|-----------------|----------------|---------------------|---------------|---|
| **D-21** | RBAC role catalogue + record-level scoping rules | Security backbone | Roles per [03](03-role-responsibility-matrix.md); scope by **location** (HSP) and **owner** (dealer) | Full matrix | 🔴 |
| **D-22** | Audit-log scope + retention | Compliance | Log all status/approval/stock/invoice/permission/payroll events; retain **≥ 7 years** (financial) | Scope, retention | 🟠 |
| **D-23** | Escalation **resolution states** + who closes | Close the loop | Open → In-Progress → Resolved → Closed; HSP resolves, care desk closes | States | 🟢 |
| **D-24** | Is **CPD = Finance**, or separate approvers? | Role design | Treat as **separate roles**, may map to same person | — | 🟠 |
| **D-25** | **Supervisor vs Manager** — one role or two? | Verification authority | Single **Supervisor/Manager** role initially | Split later | 🟢 |
| **D-26** | Company-code entity map (2000/4000/6000) + CPD/BPD meaning | Data correctness | Confirm: 4000=sanitaryware ✅; 2000/6000=? ; CPD=Consumer, BPD=Building/Bath | reference data | 🟠 |
| **D-27** | Engineer app: is there an **existing** one, or is our **PWA** the first? | Scope + migration | Our **PWA is the technician app** (new) | — | 🔴 |
| **D-28** | WhatsApp/IVR: build integrations **now** or stub interfaces? | Scope of phase 1 | **Stub** channel adapters; manual + internal logging first | Enable later | 🟠 |
| **D-29** | SAP: real sync in our CRM, or out of scope initially? | Big integration | **Out of scope initially**; model SAP fields, no live sync | Enable later | 🔴 |
| **D-30** | Warranty computation source (model/labour/part layering + WRN) | Drives chargeability + claim | Compute from **purchase date + model/part warranty master**; WRN optional | Rules | 🟠 |

---

### How to respond
For each row, reply **Accept default** / **Override (…)** / **Defer**. The 🔴 rows (D-01, D-02, D-05, D-06, D-07, D-11, D-13, D-18, D-21, D-27, D-29) should be settled before Prompt 2 (architecture). 🟠 can be settled per-module during build; 🟢 can stay configurable.
