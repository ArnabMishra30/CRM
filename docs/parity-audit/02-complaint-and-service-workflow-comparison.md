# 02 — Complaint & Service Workflow Comparison

> How the SOMS complaint→service→verification→closure spine compares to the HSP reference workflow (`docs/reference-audit/05-business-workflows.md`, `07-status-lifecycle.md`). Evidence `path:line`; live results from `07-real-life-test-scenarios.md`.

## 1. Status lifecycle

**HSP (reference):** Pending → Assigned → Closed, with a **Handover** state. Verification is informal.

**SOMS (`backend/src/modules/complaint/complaint.lifecycle.js:15-28`, Object.freeze map, enforced by `assertComplaintTransition` :51-59):**

```
PENDING → VALIDATED | CANCELLED
VALIDATED → ASSIGNED | CANCELLED
ASSIGNED → ACCEPTED | VALIDATED | CANCELLED
ACCEPTED → IN_PROGRESS | VALIDATED | CANCELLED
IN_PROGRESS → PARTS_PENDING | ON_HOLD_REPLACEMENT | COMPLETED | CANCELLED
PARTS_PENDING → IN_PROGRESS | CANCELLED
ON_HOLD_REPLACEMENT → IN_PROGRESS | CANCELLED
COMPLETED → VERIFIED | IN_PROGRESS        (IN_PROGRESS = report-rejected rework)
VERIFIED → CLOSED | REOPENED
CLOSED → REOPENED
REOPENED → VALIDATED | ASSIGNED | IN_PROGRESS | CANCELLED
CANCELLED → (terminal)
```

**Classification: ENHANCED / DIFFERENT (intentional).** SOMS deliberately **does not** implement HSP's "Handover" state (an approved design decision), and adds an explicit **manager-verification gate** (COMPLETED→VERIFIED) plus a controlled **reopen** path. This is a stricter, auditable state machine. Every transition writes `ComplaintStatusHistory` (append-only; DELETE/UPDATE revoked at DB role, revoke-ledger-writes.sql).

## 2. End-to-end workflow A — Customer → Complaint

| Step | HSP | SOMS evidence | Class |
|---|---|---|---|
| Customer registration | in complaint/AMC record | dedicated `POST /customers` customer.service.js:34, auto `customerCode` :39 | ENHANCED |
| Unique customer ID | CUST-style | `nextCode('CUSTOMER','CUST{seq:6}')` | MATCH |
| Search | Customer No. search | `GET /customers?search` + normalizedPhone | MATCH |
| Duplicate detection | manual | `GET /customers/duplicates` customer.service.js:160; create returns `possibleDuplicates` :36 | ENHANCED |
| Merge | n/a | `POST /customers/merge` (perm `customer:merge`) preserves history, MERGED snapshot :187-246 | ENHANCED |
| Product/warranty assoc. | Job View fields | `POST /customers/:id/products` + warrantyStart/End :74-87 | MATCH |
| Complaint registration | manual/channel | `POST /complaints` :42, status PENDING, `complaintNo` :58-60 | MATCH |
| Classification/priority | call type | `complaintTypeId`, `priority` LOW/MED/HIGH/CRITICAL | MATCH |
| SLA assignment | implicit | **snapshot computed+persisted at VALIDATE** :131-159 | ENHANCED |
| Warranty IN/OUT | manual | auto from product.warrantyEnd vs now :44-55 | ENHANCED |

**Live:** TEST01 create→201 (`CMP2612000003`, PENDING); TEST08 duplicate warning + manager merge (support blocked 403). **PASS.**

## 3. End-to-end workflow B — Complaint → Technician service

| Step | SOMS endpoint | Evidence | Live |
|---|---|---|---|
| Assign | `POST /complaints/:id/assign` | assignment.service.js:25; sets `currentAssignmentId`, VALIDATED→ASSIGNED | TEST01 PASS |
| Reassign | `POST /complaints/:id/reassign` | :64, old row→REASSIGNED + supersededById, repoints current | — |
| Accept/Reject | `POST /complaints/:id/respond` | :110; only assigned tech (:118); REJECT→VALIDATED, stores reason, clears current | TEST01 (accept), **TEST02 (reject→reassign→accept) PASS** |
| Multiple visits | `POST /complaints/:id/visits` | visit.service.js:58, visitNo=max+1 | TEST01/03 |
| Visit start/end | check-in/check-out | :77/:100; ACCEPTED→IN_PROGRESS on check-in | TEST01 PASS |
| GPS evidence | lat/lng captured | GPS proof forced `isPrimary:false` (:131) | TEST01 (supporting only) |
| Customer OTP | otp generate/verify | hashed sha256 (:28-30), one-time, throttled; dev returns code (:178) | **TEST01 PASS** (primary proof) |
| Photo upload | addProof PHOTO | **metadata only — bytes not uploaded** (`JobDetailView.tsx:382`) | PARTIAL |
| Diagnosis/work | draft report | jobReport.service.js:37 findings/solution/workDone | TEST01 |
| Delay reason | — | not a discrete field | gap |
| Parts request | `POST /complaints/:id/parts` | partRequest.service.js:17 | TEST03 PASS |
| Parts approve/consume | approve + inventory consume | :43; consume inventory.service.js:177 → PARTS_PENDING→IN_PROGRESS | **TEST03 PASS** |
| Job report submit | `POST /complaints/reports/:id/submit` | :62; **requires ≥1 PRIMARY proof** (:79-82); IN_PROGRESS→COMPLETED | TEST01 PASS |
| Manager verify | `POST /complaints/reports/:id/verify` | perm `complaint:verify`; COMPLETED→VERIFIED | **TEST01 PASS** |
| Reject report | `.../reject` | COMPLETED→IN_PROGRESS rework | code-verified |
| Closure | `POST /complaints/:id/close` | VERIFIED→CLOSED | TEST01 PASS |
| Reopen | `POST /complaints/:id/reopen` | VERIFIED/CLOSED→REOPENED; `reopenCount++`; sets `requiresFinancialReview` if a claim line exists (:195) | code-verified |

### Proof policy (matches approved design)
GPS is **supporting, never conclusive** — `addProof` forces `primary = proofType !== 'GPS'` (visit.service.js:131); completion requires a **primary** proof (OTP or photo). The frontend cannot mark VERIFIED/CLOSED directly — those are separate permissioned endpoints. **This is exactly the approved proof model.**

## 4. Gaps in the service workflow

| Gap | Class | Detail |
|---|---|---|
| Photo/video **bytes** upload | PARTIAL | only filename+timestamp reference recorded; no file-upload endpoint (JobDetailView.tsx:382) |
| Explicit **delay-reason** capture | MISSING | no discrete delay-reason on visit (workNotes free-text only) |
| **Replacement form (CPD)** data | PARTIAL | `ON_HOLD_REPLACEMENT` status only; no form capture |
| **CR number / CR amount** | PARTIAL | only `isChargeable` boolean |
| **Escalation bulk update / HSP response screen** | PARTIAL | single escalation lifecycle present (escalation.service.js) |
| **Printable complaint slip / job sheet** | MISSING | no PDF generation |

## 5. Verdict for this spine
The complaint→service→verification→closure workflow is **substantially equivalent and in parts enhanced** (stricter state machine, enforced primary-proof, manager-verify gate, append-only history). It is the strongest area of SOMS. Residual gaps are media upload, a few capture fields, and printing — none of which block the core operation.
