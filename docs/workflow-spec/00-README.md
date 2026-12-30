# Stage 1B — Business Workflow Verification (Prompt 1 of 5)

> **Status: 🟢 DRAFT FOR OWNER REVIEW — 2026-12-05.** No code, no database design. This stage verifies and completes the *business* workflow before any architecture work.
> **The Stage-1 reference audit is preserved and untouched** in [../reference-audit/](../reference-audit/) (files 00–11). This folder *extends* it; it does not overwrite audit evidence.

## Purpose
Take the verified reference-portal behaviour (Stage 1) **plus** the project owner's confirmed business requirements, and produce a single, contradiction-free, end-to-end **business workflow specification** that a business stakeholder can read and approve — the input to Prompt 2 (architecture).

## How this relates to the Stage-1 audit
| Stage-1 audit (`reference-audit/`) | This folder (`workflow-spec/`) |
|---|---|
| **What the reference portal does** (evidence) | **What our CRM should do** (verified + required + proposed) |
| Screens, fields, routes, statuses as observed | Workflows, triggers, approvals, exceptions, transitions |
| Frozen evidence — do not edit | Living spec — iterated until approved |

## Evidence / confidence classification (used in every file)
Every workflow step, rule, status, and responsibility carries one tag:

| Tag | Meaning | Source of truth |
|-----|---------|-----------------|
| ✅ **[V] Verified** | Existing HSP functionality confirmed first-hand in Stage 1 (Class A) | `reference-audit/` |
| 🧩 **[O] Owner** | Requirement **explicitly provided** by the project owner | Prompt 1 business requirements |
| 💡 **[P] Proposed** | Enhancement **proposed by Claude** — not requested, not yet confirmed | this analysis |
| ❓ **[U] Unconfirmed** | A business rule we must **decide before build** | → Decision Register (`07`) |

> **Rule honoured:** no invented rule is presented as confirmed. Anything not ✅ or 🧩 is marked 💡 or ❓ and routed to the Decision Register.

## File index (maps to the 10 requested deliverables)
| File | Deliverable |
|------|-------------|
| [01-end-to-end-workflow.md](01-end-to-end-workflow.md) | **1.** Complete real-life end-to-end workflow (+ cross-module consistency review, Task G) |
| [02-module-workflows.md](02-module-workflows.md) | **2.** Module-wise workflow documentation — Customer, Complaint, Technician, Access/Audit, HR |
| [03-role-responsibility-matrix.md](03-role-responsibility-matrix.md) | **3.** Role-wise responsibility matrix |
| [04-status-transitions.md](04-status-transitions.md) | **4.** Complaint & technician status transition tables (+ escalation, parts, claim, AMC) |
| [05-inventory-amc-workflows.md](05-inventory-amc-workflows.md) | **5.** Inventory & AMC workflows |
| [06-claims-financial-workflow.md](06-claims-financial-workflow.md) | **6.** Claims & financial workflow |
| [07-business-decision-register.md](07-business-decision-register.md) | **7.** Business decision register |
| [08-missing-requirements-register.md](08-missing-requirements-register.md) | **8.** Missing requirements register |
| [09-workflow-approval-checklist.md](09-workflow-approval-checklist.md) | **9.** Final workflow approval checklist |
| [10-open-questions-summary.md](10-open-questions-summary.md) | **10.** Concise summary of what still needs owner input |

## Confirmed technology direction (for context only — not designed here)
Next.js + TypeScript (frontend) · Express.js + JavaScript ESM (backend, **no TS**) · PostgreSQL · Prisma · Zod · modular monolith · separate FE/BE projects · no Docker/Redis initially · technician = mobile-first PWA · **no customer-facing portal**.

## Scope guardrails for this stage (owner's strict rules)
- ❌ No code. ❌ No database design/finalization. ❌ No changes to the live portal or real records. ❌ No copying of customer PII.
- ❌ Do not start Prompt 2 automatically. ✅ Preserve Stage-1 audit. ✅ Use Mermaid where useful. ✅ Keep it readable for a business stakeholder.

## How to read, if you have 10 minutes
1. [01 — end-to-end](01-end-to-end-workflow.md) for the whole picture.
2. [07 — decision register](07-business-decision-register.md) and [10 — open questions](10-open-questions-summary.md) for what we need from you.
3. [09 — approval checklist](09-workflow-approval-checklist.md) to sign off.
