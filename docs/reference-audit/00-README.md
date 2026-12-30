# Hindware After Sales CRM — Reference System Audit (Stage 1)

> **Status: ✅ WALKTHROUGH COMPLETE — awaiting final summary sign-off.** Verified via a live HSP admin session (ML710 — SUVRA APPLIANCES) from owner-supplied screenshots, 2026-12-05.
> **All 9 top modules and ~50 screens are Class-A verified.** Residual open items are minor/out-of-scope (login screen, report output grids, other role logins) — see [10](10-unverified-features.md).
> It is a **server-rendered PHP app** (vendor: Candour Software) with **SAP, GST e-invoicing + Aadhaar e-sign, WhatsApp bot and IVR** integration — the HSP (service-partner) portal of the Hindware After Sales CRM.

Reference system under audit: `https://crm.hindware.com/`
Audit owner: project owner (authorized admin/employee access)
Audit performed by: Claude (acting as BA / CRM Architect / QA / Dev Lead)

---

## Evidence classification (applies to every finding in every file)

| Tag | Meaning | Required to use it |
|-----|---------|--------------------|
| **A** | **Directly verified** — observed first-hand in the authenticated CRM | Screenshot, HAR entry, or DOM excerpt cited in the "Evidence" column |
| **B** | **Inferred** — reasonably deduced, not directly seen | The basis for the inference must be stated |
| **C** | **Not accessible / needs clarification** — could not reach, or ambiguous | Note exactly what is blocking or what question remains |

**Default state of every unfilled row below is `C`** until it is inspected.

---

## How evidence was gathered
**Owner-supplied screenshots** (+ a few sample PDFs) of the live ML710 HSP session, 2026-12-05. No automated access to the reference app; no records were created, edited or submitted. Screenshots are also kept at `C:\Personal\hindware\screenshots`.

## Guardrails (do-not list, per owner instruction)
- No records created, edited, approved, assigned, or deleted.
- No bypassing of security or access restrictions.
- No copying of private customer data into this repo.
- No feature marked verified without Class-A evidence.

---

## File index
| File | Contents |
|------|----------|
| [01-navigation-map.md](01-navigation-map.md) | Global navigation, menu tree, routes |
| [02-module-inventory.md](02-module-inventory.md) | Every module and whether it was reachable |
| [03-screen-inventory.md](03-screen-inventory.md) | Per-screen records (purpose, actions, permissions) |
| [04-form-fields.md](04-form-fields.md) | Fields, types, required, dropdowns, validation per form |
| [05-business-workflows.md](05-business-workflows.md) | End-to-end lifecycles |
| [06-role-permission-matrix.md](06-role-permission-matrix.md) | Roles × actions × modules |
| [07-status-lifecycle.md](07-status-lifecycle.md) | Status values and allowed transitions per entity |
| [08-reports-and-analytics.md](08-reports-and-analytics.md) | Reports, filters, calculations, exports, dashboard stats |
| [09-integrations-and-notifications.md](09-integrations-and-notifications.md) | SMS/email/WhatsApp, external systems, notifications |
| [10-unverified-features.md](10-unverified-features.md) | Running log of Class-B/C items and open questions |
| [11-feature-parity-checklist.md](11-feature-parity-checklist.md) | Reference feature → to-build scope (Stage 2 input) |

---

## Running tallies (as of 2026-12-05)
- Top modules discovered: **9** (+ Reset Password, Logout)
- Modules inspected (Class A): **9 of 9** ✅
- Screens inspected (Class A): **~50** (incl. 8 reports, HSP Claim PI + invoice, 6 parts masters)
- Open clarifications (Class C): see [10-unverified-features.md](10-unverified-features.md) (C6, C8–C9, C13–C18) — residual/out-of-scope
- Role verified: **HSP** (ML710) across all modules. Other roles (engineer app, CPD/HO, BPD) need their own logins.
- Biggest Stage-2 unknown: the **SSI payout-rate matrix** (C18).
