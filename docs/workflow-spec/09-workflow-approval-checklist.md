# 09 — Final Workflow Approval Checklist

> Deliverable 9. Tick each item to confirm the business workflow is correct and complete. Architecture (Prompt 2) should start only once the 🔴 blockers and the module sign-offs are done.
> Mark: ✅ approved · ✏️ approved with change (note it) · ❌ not yet.

## A. Module workflows reviewed & correct
- [ ] Customer management (register, duplicates, provisional) — [02 §A](02-module-workflows.md)
- [ ] Complaint lifecycle (log → … → close, cancel, reopen, escalate) — [02 §B](02-module-workflows.md)
- [ ] Technician management (accept/reject, SLA, GPS, verification, performance) — [02 §C](02-module-workflows.md)
- [ ] Inventory & parts (inward, request/approval, unavailable, defective, reconciliation) — [05 Part 1](05-inventory-amc-workflows.md)
- [ ] AMC (lead→sale, certificate, SAP, expiry/renewal) — [05 Part 2](05-inventory-amc-workflows.md)
- [ ] Claims & financial (SSI, PI, GST invoice, rejection, cancellation, payment) — [06](06-claims-financial-workflow.md)
- [ ] Reports (8 reports) — carried from [../reference-audit/08](../reference-audit/08-reports-and-analytics.md)
- [ ] Access control & audit — [02 §D](02-module-workflows.md)
- [ ] HR (later phase) scope acknowledged — [02 §E](02-module-workflows.md)

## B. Cross-cutting correctness
- [ ] End-to-end flow matches real operations — [01](01-end-to-end-workflow.md)
- [ ] Role responsibilities are right (who performs/approves) — [03](03-role-responsibility-matrix.md)
- [ ] Status transition tables are complete; no dead-ends — [04](04-status-transitions.md)
- [ ] All Task-C missing workflows are captured — [08](08-missing-requirements-register.md)
- [ ] No contradictions remain (G1–G4 resolved) — [01 §6](01-end-to-end-workflow.md)

## C. 🔴 Blocker decisions settled (must-have before architecture)
- [ ] D-01 duplicate-customer rule & merge authority
- [ ] D-02 dealer user scope
- [ ] D-05 Completed→Verified→Closed split + Handover meaning
- [ ] D-06 cancellation & reopening rules
- [ ] D-07 manager verification mandatory before claim
- [ ] D-11 GPS + which paired proof
- [ ] D-13 SLA definitions + alert timings
- [ ] D-18 SSI payout matrix (dimensions/owner/versioning) + incentive gating
- [ ] D-21 RBAC role catalogue + record-level scoping
- [ ] D-27 technician PWA is the (new) app
- [ ] D-29 SAP sync out of scope initially (model fields only)

## D. 🟠 Module-level decisions acknowledged (can finalize per module)
- [ ] D-03, D-04, D-08, D-09, D-12, D-14, D-15, D-16, D-17, D-19, D-20, D-22, D-24, D-26, D-28, D-30 reviewed — [07](07-business-decision-register.md)

## E. Scope confirmation
- [ ] Phase-1 scope = Customer + Complaint + Technician + Inventory + Claims + Reports + RBAC/Audit
- [ ] Deferred = HR/payroll, live SAP sync, live WhatsApp/IVR, AMC renewal automation (confirm which)
- [ ] "No customer portal" confirmed
- [ ] Reference audit remains the baseline, preserved — [../reference-audit/](../reference-audit/)

## F. Sign-off
- [ ] **Business workflow approved — proceed to Prompt 2 (architecture).**
- Approver: __________________  Date: __________  Notes: __________________
