# 04 — Status Transition Tables

> Deliverable 4. State machines for complaint, visit, technician assignment/standing, escalation, parts request, claim/PI/invoice, AMC.
> Tags: ✅[V] value verified in Stage 1 · 🧩[O] owner-required · 💡[P] proposed · ❓[U] needs decision.
> Any status not ✅ is a **proposal to confirm** (see [07](07-business-decision-register.md)). Final set is locked at approval.

---

## 1. Complaint status machine 🧩/💡 (extends verified ✅ Pending/Assigned/Closed/Handover)

```mermaid
stateDiagram-v2
    [*] --> Pending: logged ✅
    Pending --> Validated: triage 💡
    Pending --> Cancelled: logged in error ❓
    Validated --> Assigned: assign tech ✅
    Validated --> Cancelled: withdrawn ❓
    Assigned --> Accepted: tech accepts 🧩
    Assigned --> RejectedByTech: tech rejects+reason 🧩
    RejectedByTech --> Assigned: reassign ✅
    Accepted --> InProgress: visit check-in 🧩
    InProgress --> PartsPending: await parts 💡
    PartsPending --> InProgress: parts issued ✅
    InProgress --> OnHoldReplacement: replacement raised ✅
    OnHoldReplacement --> InProgress: decision back 💡
    InProgress --> Completed: work done + report 🧩
    Completed --> Verified: manager verifies 🧩
    Completed --> InProgress: manager rejects 🧩
    Verified --> Closed: CR captured ✅
    Verified --> Handover: transfer ✅❓
    Closed --> Reopened: recurs/disputed ❓
    Reopened --> InProgress
    Cancelled --> [*]
    Closed --> [*]
```

| From | Event | To | Role | Tag |
|------|-------|----|------|-----|
| (none) | log complaint | **Pending** | care desk/channel | ✅ |
| Pending | triage/validate | **Validated** | care desk | 💡 |
| Pending/Validated | logged in error | **Cancelled** | care desk | ❓D-06 |
| Validated | assign technician | **Assigned** | HSP/supervisor | ✅ |
| Assigned | technician accepts | **Accepted** | technician | 🧩 |
| Assigned | technician rejects (+reason) | **RejectedByTech** | technician | 🧩D-08 |
| RejectedByTech | reassign | **Assigned** | supervisor | ✅ |
| Accepted | GPS check-in | **InProgress** | technician | 🧩 |
| InProgress | await parts | **PartsPending** | system | 💡 |
| InProgress | replacement raised | **OnHoldReplacement** | technician/HSP | ✅ |
| InProgress | work done + report | **Completed** | technician | 🧩 |
| Completed | manager verifies | **Verified** | manager | 🧩D-07 |
| Completed | manager rejects | **InProgress** | manager | 🧩 |
| Verified | CR captured | **Closed** | HSP | ✅ |
| Verified | transfer | **Handover** | HSP | ✅ (meaning ❓D-05) |
| Closed | recurs/disputed | **Reopened** | HSP/supervisor | ❓D-06 |

> **Key change vs Stage 1:** the single implicit "close" is split into **Completed (tech) → Verified (manager) → Closed (HSP/CR)** to honour manager verification (G1/G2, D-07).

---

## 2. Visit status machine 🧩[O] (new child entity — "multiple visits per complaint")

```mermaid
stateDiagram-v2
    [*] --> Scheduled: created 🧩
    Scheduled --> EnRoute: tech departs 💡
    EnRoute --> InProgress: GPS check-in 🧩
    Scheduled --> Aborted: customer absent/unsafe ❓
    InProgress --> Done: check-out + report 🧩
    Aborted --> Scheduled: reschedule 💡
    Done --> [*]
```

| From | Event | To | Tag |
|------|-------|----|-----|
| (none) | schedule visit | **Scheduled** | 🧩 |
| Scheduled | check-in (GPS) | **InProgress** | 🧩 |
| Scheduled | customer absent/site unsafe | **Aborted** (+reason) | ❓D-10 |
| InProgress | check-out + report | **Done** | 🧩 |
| Aborted | reschedule | **Scheduled** | 💡 |

> A complaint aggregates its visits; complaint closure requires at least one **Done**, manager-verified visit.

---

## 3. Technician assignment & standing 🧩[O]

**Assignment (per complaint):**
| From | Event | To | Tag |
|------|-------|----|-----|
| Unassigned | assign | **Assigned** | ✅ |
| Assigned | accept | **Accepted** | 🧩 |
| Assigned | reject (+reason) / no-response | **Rejected / Lapsed** | 🧩D-08 |
| Accepted | reassign (delay/unavailable) | **Reassigned** | ✅🧩 |

**Standing (per technician, rolling):** 💡/❓D-12
| Standing | Meaning | Effect |
|----------|---------|--------|
| **Good** | within thresholds | fully assignable |
| **Watch** | nearing delay/quality thresholds | assignable + flagged |
| **Blocked** | exceeded thresholds / behaviour case | **not assignable**, incentive hold |

**Eligibility to be assigned** = Active ✅ **AND** Present (attendance) ✅🧩 **AND** standing ≠ Blocked 💡.

---

## 4. Escalation ticket ✅[V]
| From | Event | To | Tag |
|------|-------|----|-----|
| (none) | TAT breach / care-desk raise | **Open** | ✅ |
| Open | HSP response (pending reason + remark + ECD) | **In-Progress / Pending** | ✅/❓ |
| In-Progress | resolved | **Closed / Resolved** | ❓D-23 |

Type: **Normal** ✅ (others ❓). Carries expected-closure-date + elapsed timer ✅.

---

## 5. Parts request (per complaint/visit) 💡/❓ → D-15
| From | Event | To | Tag |
|------|-------|----|-----|
| (none) | technician requests part | **Requested** | 💡 |
| Requested | approver reviews | **Approved / Rejected** | ❓D-15 |
| Approved | stock available | **Issued (RGP/NRGP)** | ✅ |
| Approved | stock unavailable | **Backorder (MSL PO) / Alternate / Discontinued** | ✅💡 |
| Issued | consumed on job | **Consumed** | ✅ |
| Consumed | defective returned | **Returned (defective)** | ✅ |

Detail in [05](05-inventory-amc-workflows.md).

---

## 6. Claim line, PI & invoice ✅/❓ → [06](06-claims-financial-workflow.md)

**Claim line (per closed+verified complaint):**
| From | Event | To | Tag |
|------|-------|----|-----|
| (none) | complaint closed+verified | **Eligible** | 🧩 |
| Eligible | SSI review | **SSI-Approved / SSI-Rejected** | ✅ (reject path ❓D-19) |
| SSI-Rejected | corrected | **Eligible** (resubmit) | ❓D-19 |
| SSI-Approved | added to month PI | **Claimed** | ✅ |

**Proforma Invoice (monthly):**
| From | Event | To | Tag |
|------|-------|----|-----|
| (none) | month roll-up | **Generated** | 💡 |
| Generated | submit | **Submitted** | 💡 |
| Submitted | approve | **Approved** (✅ seen) / **Rejected** | ✅/❓ |
| Approved | GST invoice issued | **Invoiced** | ✅ |
| Invoiced | paid | **Paid** | ❓D-17 |
| Invoiced | cancel/revise | **Cancelled / Revised** | ❓D-20 |

> Statuses **Approved** + **Accepted=YES** are ✅ verified; the earlier states (Generated/Submitted) and Paid/Cancelled/Revised are 💡/❓.

---

## 7. AMC ✅/❓
| Entity | Verified | To confirm |
|--------|----------|-----------|
| AMC sale / order | **Completed** ✅; Payment Completed ✅ | pending/failed states ❓ |
| AMC contract | — | **Active → Expiring → Expired → Renewed / Lapsed** ❓D-16 |
| AMC lead | **Open (All)** ✅; Interested Y/N ✅ | converted/lost ❓ |

---

## 8. Customer ❓/💡
| From | Event | To | Tag |
|------|-------|----|-----|
| (none) | register | **Active** | 🧩 |
| (bot) | provisional create | **Provisional** | 💡D-01 |
| Provisional | verified | **Active** | 💡 |
| any | duplicate merge | **Merged (retired)** | ❓D-01 |
