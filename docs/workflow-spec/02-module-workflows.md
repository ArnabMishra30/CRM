# 02 — Module-Wise Workflow Documentation

> Deliverable 2. Workflows for **Customer**, **Complaint**, **Technician**, **Access Control & Audit**, and **HR (later)**.
> Inventory & AMC → [05](05-inventory-amc-workflows.md). Claims & financial → [06](06-claims-financial-workflow.md).
> Each workflow documents: **Trigger · Role · Preconditions · Steps · Status transitions · Approval · Notifications · Exceptions · Audit**.
> Tags: ✅[V] · 🧩[O] · 💡[P] · ❓[U]. `D-xx` = decision in [07](07-business-decision-register.md).

---

# A. Customer Management

## W-CUST-01 · Register customer 🧩[O]
- **Trigger:** New customer contact (walk-in, phone, dealer, or first complaint/AMC).
- **Role:** Authorized employee (care desk / HSP) or **permitted dealer user**. ❓Dealer scope → D-02.
- **Preconditions:** Caller is authenticated; has create-customer permission.
- **Steps:** (1) Search existing by mobile/name → (2) if none, capture name, mobile, alt mobile, email, address, city, state, pincode → (3) system assigns **unique Customer ID** (`C########` ✅ format) → (4) optionally link product(s).
- **Status transitions:** `(none)` → **Active**.
- **Approval:** None for employee; dealer-created may need review ❓D-02.
- **Notifications:** 💡 optional welcome SMS (no portal, so informational only).
- **Exceptions:** Possible duplicate → W-CUST-02; invalid mobile → block.
- **Audit:** 🧩 who created, when, source channel.

## W-CUST-02 · Duplicate handling / merge ❓[U] → D-01
- **Trigger:** Registration or bot intake matches an existing mobile/name/serial.
- **Role:** Care desk / supervisor (merge authority ❓D-01).
- **Preconditions:** Match score above threshold ❓D-01.
- **Steps:** (1) System flags potential duplicate on save → (2) reviewer compares records → (3) **keep / merge / mark distinct** → (4) on merge, complaints/AMC/history re-point to the surviving Customer ID.
- **Status transitions:** candidate → **Merged (retired)** / **Confirmed distinct**.
- **Approval:** Merge requires supervisor. 💡
- **Notifications:** 💡 internal only.
- **Exceptions:** Conflicting history → manual resolution; never auto-merge across different serial-numbered products ❓D-01.
- **Audit:** 🧩 merge source/target IDs, actor, reason (irreversible → must be logged).

## W-CUST-03 · Provisional customer from bot (WhatsApp/IVR) 💡[P] → D-01
- **Trigger:** Complaint arrives from WhatsApp/IVR for an unknown number.
- **Role:** System (bot) creates provisional; care desk verifies.
- **Steps:** (1) Auto-create **Provisional** customer from caller number → (2) attach complaint → (3) care desk completes/verifies details → (4) run dedupe (W-CUST-02).
- **Status transitions:** **Provisional** → **Active** / **Merged**.
- **Approval:** none to create; verification before claim-eligible closure 💡.
- **Notifications:** none.
- **Exceptions:** Provisional never used for AMC sale until verified 💡.
- **Audit:** 🧩 channel + raw identifier.

---

# B. Complaint Management

## W-CMP-01 · Log complaint (multi-source) ✅[V] 🧩[O]
- **Trigger:** Customer issue reported — internal support, dealer user, WhatsApp bot, IVR, or manual. ✅
- **Role:** Care desk / HSP / dealer user / channel bot.
- **Preconditions:** Customer exists (or provisional W-CUST-03); product identifiable.
- **Steps:** (1) Identify customer + product (model, **serial**, purchase date) → (2) system computes **warranty IN/OUT** from purchase + warranty master ✅ → (3) capture call type, service call type, defect reported, IVR language, source/"Logged By" ✅ → (4) generate **Complaint No** (`I<L>######` ✅) → (5) route to triage/assignment.
- **Status transitions:** `(none)` → **Pending**. ✅
- **Approval:** None.
- **Notifications:** 💡 customer acknowledgement (SMS/WhatsApp); care-desk queue update.
- **Exceptions:** Unknown product/serial → flag "unverified product" ❓D-03; duplicate open complaint for same product → warn ❓D-04.
- **Audit:** 🧩 source channel, logged-by, warranty computation inputs.

## W-CMP-02 · Validate & triage 💡[P]
- **Trigger:** New **Pending** complaint.
- **Role:** Care desk / HSP.
- **Steps:** (1) Confirm warranty status & chargeability → (2) set priority/category → (3) check duplicates/open complaints → (4) decide assign vs cancel.
- **Status transitions:** **Pending** → **Validated** (→ ready to assign) / **Cancelled** (W-CMP-10).
- **Approval:** none (cancellation may need reason ❓D-06).
- **Notifications:** internal.
- **Exceptions:** Out-of-warranty → inform customer of charges before visit 💡.
- **Audit:** 🧩 triage decision + actor.

## W-CMP-03 · Assign technician ✅[V] 🧩[O]
- **Trigger:** Complaint validated / ready.
- **Role:** HSP / Supervisor (Engg Assign) ✅.
- **Preconditions:** Technician is **Active** and **Present (attendance)** and **eligible** (not blocked) 🧩 → W-TECH-02 / D-12.
- **Steps:** (1) Select complaint → (2) choose eligible technician → (3) assign ✅ → (4) SLA clock + scheduled visit set 🧩.
- **Status transitions:** **Validated** → **Assigned**. ✅
- **Approval:** none.
- **Notifications:** 🧩 push to technician PWA; customer "technician assigned".
- **Exceptions:** No eligible technician → stays in queue + alert supervisor 💡.
- **Audit:** 🧩 assigner, technician, timestamp.

## W-CMP-04 · Technician accept / reject 🧩[O] → D-08
- **Trigger:** Assignment received on technician PWA.
- **Role:** Technician.
- **Preconditions:** Complaint **Assigned**.
- **Steps:** (1) Technician reviews → (2) **Accept** → schedule confirmed; or (3) **Reject with mandatory reason** → back to supervisor.
- **Status transitions:** **Assigned** → **Accepted** / **Rejected-by-Technician**.
- **Approval:** Reject reason logged; repeated rejects flagged 💡.
- **Notifications:** 🧩 supervisor on reject; customer on accept.
- **Exceptions:** No response within window ❓D-08 → auto-reassign + alert.
- **Audit:** 🧩 accept/reject, reason, time-to-respond.

## W-CMP-05 · Reassignment 🧩[O] ✅(ReAssign exists)
- **Trigger:** Technician reject, no-response, delay breach, unavailability, or supervisor decision.
- **Role:** Supervisor / HSP (Engg ReAssign ✅).
- **Steps:** (1) Pick reason → (2) select new eligible technician → (3) reassign; SLA handling per D-13.
- **Status transitions:** **Rejected-by-Technician / Assigned / Accepted** → **Assigned** (new tech).
- **Approval:** Supervisor.
- **Notifications:** 🧩 old & new technician, customer.
- **Exceptions:** Multiple reassignments → escalation trigger 💡.
- **Audit:** 🧩 chain of assignments + reasons.

## W-CMP-06 · Visit & multiple visits per complaint 🧩[O]
- **Trigger:** Accepted complaint with scheduled visit.
- **Role:** Technician.
- **Preconditions:** Acceptance; attendance present.
- **Steps per visit:** (1) **GPS check-in** + location evidence 🧩 → (2) diagnose → (3) parts (W-INV in [05]) or replacement (W-CMP-08) → (4) work done / solution → (5) **GPS check-out** 🧩 → (6) job report (W-CMP-07). A complaint may need **several visits** (parts awaited, customer unavailable) — each is a child **Visit** record 🧩.
- **Status transitions (complaint):** **Accepted** → **In-Progress** → (**On-Hold / Parts-Pending** loop) → **Completed**. Visit: **Scheduled → In-Progress → Done / Aborted**.
- **Approval:** none per visit; closure gated later.
- **Notifications:** 🧩 customer en-route/arrival; supervisor on abort.
- **Exceptions:** Customer absent → visit **Aborted** + reschedule; site unsafe → abort with reason ❓D-10.
- **Audit:** 🧩 per-visit GPS, timestamps, evidence, parts used.

## W-CMP-07 · Job report, evidence & customer confirmation 🧩[O]
- **Trigger:** Work completed on a visit.
- **Role:** Technician (file) → Customer (confirm).
- **Steps:** (1) Technician uploads **job report + photographs + service evidence** 🧩 (Stage 1 already has job-sheet/images/video upload points ✅) → (2) **customer OTP / sign-off** 🧩 → (3) submit for manager verification.
- **Status transitions:** **Completed (pending verification)**.
- **Approval:** → W-CMP-09 (manager).
- **Notifications:** 🧩 OTP to customer; manager queue.
- **Exceptions:** Customer can't confirm (no phone) → alternate proof per D-11; GPS alone **not** sufficient 🧩G3.
- **Audit:** 🧩 report, media, OTP result, who/when.

## W-CMP-08 · Replacement inquiry ✅[V]
- **Trigger:** Product not repairable / replacement warranted.
- **Role:** Technician + HSP (Replacement Form – CPD ✅).
- **Steps:** (1) Upload product images, technical/inspection report, job sheet, customer invoice, replacement video ✅ → (2) **Create Inquiry** ✅ → (3) CPD/HO decision ❓D-15.
- **Status transitions:** complaint → **On-Hold (Replacement)**; inquiry → Raised → Approved/Rejected ❓.
- **Approval:** CPD/HO. ❓D-15.
- **Notifications:** 🧩 customer + HSP on decision.
- **Exceptions:** Rejected → revert to repair path.
- **Audit:** 🧩 evidence + decision.

## W-CMP-09 · Manager verification / rejection of job report 🧩[O] → D-07
- **Trigger:** Complaint **Completed (pending verification)**.
- **Role:** Manager / Supervisor.
- **Steps:** (1) Review report, evidence, GPS, OTP → (2) **Verify** → eligible for closure & claim; or (3) **Reject** with reason → rework/re-visit.
- **Status transitions:** **Completed** → **Verified** (→ **Closed**) / back to **In-Progress**.
- **Approval:** Manager is the approver.
- **Notifications:** 🧩 technician on reject; HSP on verify.
- **Exceptions:** Repeated rejections → quality flag on technician (D-12).
- **Audit:** 🧩 verify/reject, reason, reviewer. **Gate for claim eligibility (G1).**

## W-CMP-10 · Closure & CR capture ✅[V] 🧩[O]
- **Trigger:** Complaint **Verified**.
- **Role:** HSP (Update screen ✅).
- **Steps:** (1) Capture **CR No + CR Amount** ✅ (chargeable cases), invoice no, work done → (2) set warranty outcome → (3) **Close**.
- **Status transitions:** **Verified** → **Closed** / **Handover** ✅ (handover = transfer to another party ❓D-05).
- **Approval:** verified gate (G2).
- **Notifications:** 🧩 customer closure + feedback request (W-CMP-12).
- **Exceptions:** Dispute on charges → hold ❓D-06.
- **Audit:** 🧩 CR, amounts, closer.

## W-CMP-11 · Cancellation & reopening ❓[U] → D-06
- **Trigger:** Customer withdrew / logged in error (cancel); issue recurs or closure disputed (reopen).
- **Role:** Care desk/HSP (cancel); HSP/Supervisor (reopen).
- **Steps (cancel):** (1) select → (2) **mandatory reason** → (3) **Cancelled** (only before closure ❓D-06). **(reopen):** (1) select closed complaint → (2) reason + window check ❓D-06 → (3) **Reopened** → re-enter visit flow; link to original.
- **Status transitions:** any pre-closure → **Cancelled**; **Closed** → **Reopened**.
- **Approval:** reopen may need supervisor; reopen after claim submitted needs claim handling ❓D-06/D-20.
- **Notifications:** 🧩 customer + technician.
- **Exceptions:** Reopen of an already-claimed complaint → must adjust claim (link to [06]).
- **Audit:** 🧩 reason, actor, original→new link.

## W-CMP-12 · Customer dissatisfaction / feedback ❓[U] → D-09
- **Trigger:** Post-closure feedback, or complaint about technician behaviour.
- **Role:** Care desk captures; supervisor acts.
- **Steps:** (1) Capture rating/feedback (channel ❓D-09) → (2) if negative → open **dissatisfaction case** → (3) investigate (ties to technician quality D-12) → (4) reopen if warranted (W-CMP-11).
- **Status transitions:** feedback → Logged → Actioned/Closed.
- **Approval:** supervisor for reopen.
- **Notifications:** 🧩 internal; optional customer follow-up.
- **Exceptions:** Behaviour complaint → technician performance record (D-12).
- **Audit:** 🧩 feedback + actions.

## W-CMP-13 · Escalation (parallel) ✅[V]
- **Trigger:** TAT breach / care-desk escalation at any open stage ✅.
- **Role:** Care desk raises (`HSILUSR####` ✅); HSP responds.
- **Steps:** (1) Ticket `ESC…` created ✅ → (2) reason + source ✅ → (3) HSP response: **pending reason + remark + expected closure date** ✅ → (4) resolve.
- **Status transitions:** **Open** → (Resolved/Closed ❓).
- **Approval:** none; TAT-governed.
- **Notifications:** 🧩 HSP + supervisor; customer on major delay.
- **Exceptions:** Repeated escalations → management review 💡.
- **Audit:** ✅ escalation history timeline (time elapsed).

---

# C. Technician Management

## W-TECH-01 · Technician onboarding ✅[V]
- **Trigger:** New engineer joins HSP.
- **Role:** HSP admin (Add Engineer User ✅).
- **Steps:** capture Login Id, name, type=Engineer, App ID, mobile, email, company code, location, address ✅ → **Active**.
- **Status transitions:** → **Active (A)** / **Deactive (D)** ✅.
- **Approval:** HSP admin.
- **Notifications:** PWA credentials to technician 💡.
- **Exceptions:** duplicate mobile/App ID → block.
- **Audit:** 🧩 create/activate/deactivate.

## W-TECH-02 · Attendance → assignment eligibility 🧩[O] ✅(attendance exists)
- **Trigger:** Daily attendance; assignment attempt.
- **Role:** Technician marks; system gates.
- **Steps:** (1) Attendance **P/A** ✅ → (2) only **Present + Active + not-blocked** technicians are assignable 🧩 (new link vs Stage 1).
- **Status transitions:** attendance P/A; eligibility derived.
- **Approval:** none.
- **Notifications:** supervisor on absence affecting open jobs 💡.
- **Exceptions:** absent mid-job → reassignment (W-CMP-05).
- **Audit:** 🧩 attendance + eligibility decisions.

## W-TECH-03 · SLA & delayed-visit monitoring 🧩[O] → D-13
- **Trigger:** SLA/scheduled-visit clock running.
- **Role:** System monitors; supervisor intervenes.
- **Steps:** (1) Track scheduled vs actual → (2) on approaching/overdue → **alert** 🧩 → (3) technician must enter **mandatory delay reason** 🧩 → (4) supervisor may reassign.
- **Status transitions:** adds **Delayed** flag on visit/complaint.
- **Approval:** supervisor for intervention.
- **Notifications:** 🧩 technician, supervisor; customer on major delay.
- **Exceptions:** repeated delays → performance record (D-12) + escalation.
- **Audit:** 🧩 SLA timestamps, delay reasons, interventions.

## W-TECH-04 · GPS check-in / check-out 🧩[O] → D-11
- **Trigger:** Visit start/end.
- **Role:** Technician PWA (with location permission).
- **Steps:** (1) Grant permission → (2) check-in with GPS + timestamp + optional photo → (3) …work… → (4) check-out with GPS + timestamp.
- **Status transitions:** feeds visit In-Progress/Done.
- **Approval:** none, but **GPS alone is not conclusive proof** 🧩 — must be paired with OTP/photo/sign-off (D-11).
- **Notifications:** 🧩 customer arrival.
- **Exceptions:** permission denied / no signal → fallback evidence required ❓D-11.
- **Audit:** 🧩 coordinates, accuracy, timestamps, device.

## W-TECH-05 · Job report & manager verification 🧩[O]
→ Same as **W-CMP-07 + W-CMP-09** (documented under Complaint). Technician files report + evidence; **manager verifies/rejects**; incentives depend on it.

## W-TECH-06 · Performance & behaviour monitoring 🧩[O] → D-12
- **Trigger:** Repeated delays, rejected reports, customer behaviour complaints.
- **Role:** Supervisor / Manager / HR.
- **Steps:** (1) Aggregate signals (delays, rejects, dissatisfaction) → (2) thresholds ❓D-12 → (3) actions: warning, **assignment block**, incentive hold, review.
- **Status transitions:** technician standing: **Good / Watch / Blocked**.
- **Approval:** manager to block/unblock.
- **Notifications:** 🧩 technician + HR.
- **Exceptions:** false complaints → dismissed with note.
- **Audit:** 🧩 all signals + actions (affects pay → must be defensible).

---

# D. Access Control & Audit

## W-AC-01 · Granular RBAC 🧩[O] → D-21
- **Trigger:** User/role provisioning.
- **Role:** System administrator.
- **Steps:** (1) Define roles → (2) grant **module + action** permissions 🧩 → (3) **record-level access** where needed (e.g. dealer sees only own customers; HSP sees own location) 🧩 → (4) assign users.
- **Status transitions:** permission grants active/revoked.
- **Approval:** admin; sensitive grants (payroll) dual-control 💡.
- **Notifications:** 🧩 on privilege change.
- **Exceptions:** least-privilege default; deny by default.
- **Audit:** 🧩 every permission change logged.

## W-AC-02 · Audit logging of important operations 🧩[O]
- **Trigger:** Any important operation (status change, approval, stock move, invoice issue/cancel, merge, permission change, payroll action).
- **Role:** System (automatic).
- **Steps:** record actor, action, entity, before/after, timestamp, source.
- **Approval:** n/a.
- **Notifications:** n/a (queryable).
- **Exceptions:** logs are append-only / tamper-evident 💡.
- **Audit:** this *is* the audit; retention policy ❓D-22.

---

# E. HR / Payroll & Incentives (LATER PHASE) 🧩[O]

> Documented for completeness; **not** in the first build scope. Detail deferred to its own stage.

## W-HR-01 · Employee lifecycle & transfer/deactivation 🧩[O]
- **Trigger:** Hire / transfer between locations / exit.
- **Role:** HR admin.
- **Steps:** create employee → transfer (reassign location, carry history) → deactivate (revoke access, block assignment).
- **Status transitions:** **Active → Transferred → Inactive**.
- **Approval:** HR; access change via W-AC-01.
- **Notifications:** 🧩 affected supervisors.
- **Exceptions:** open jobs on transfer/exit → mandatory reassignment first.
- **Audit:** 🧩 lifecycle events.

## W-HR-02 · Incentive release gated on service verification 🧩[O] → D-18
- **Trigger:** Payroll/commission run.
- **Role:** Payroll admin (restricted permission).
- **Steps:** (1) Compute incentives from verified/approved service + claims → (2) **release only after required verification/approval** 🧩 → (3) payslip.
- **Status transitions:** incentive: **Pending → Eligible (verified) → Released**.
- **Approval:** restricted payroll role; dual-control 💡.
- **Notifications:** 🧩 employee payslip.
- **Exceptions:** disputed service → incentive held.
- **Audit:** 🧩 computation inputs + approver (financial).

> Payroll (salary, deductions, leave, payslips) = later-phase detail; listed in [08](08-missing-requirements-register.md).
