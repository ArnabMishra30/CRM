# 10 — Unverified Features & Open Questions

> Updated 2026-12-05 — **all 9 modules now walked (Class A)**. This log now tracks only the small residue + items that are out of the HSP login's scope.

## Class C — Not yet seen / needs clarification (residual)
| # | Item | What is needed | Status |
|---|------|----------------|--------|
| C6 | Login screen (fields, captcha/OTP) | screenshot | open (session started already logged-in) |
| C8 | Validation rules on create/edit forms | observe forms (no submit) | open (read-only audit) |
| C9 | Full dropdown value lists (Pending Reason of Escalation, Call Type, Panel Type, Discount Status, AMC Lead Status, complaint Status set) | open dropdowns | open |
| C13 | Customer feedback / CSAT | locate | **not found anywhere** — likely not in HSP scope (ask owner if it exists at all) |
| C14 | Role views other than HSP (engineer app, CPD/HO console, BPD) | out of this login's scope | open (needs other logins) |
| C15 | Multi-location behaviour of one HSP login | confirm | open |
| C16 | Report **output** columns/totals + export format | run one report (owner) | open |
| C17 | Part Pending Report filter screen | screenshot | open (menu item only) |
| C18 | Exact **payout-rate matrix** (call-type × warranty × category → ₹) | owner/rate card | open — **key Stage-2 input** |

## Class B — Inferred, to confirm (ask owner)
| # | Item | Basis | Confirm by |
|---|------|-------|-----------|
| B2 | CPD = Consumer Products Div, BPD = Building/Bath Products Div | Hindware structure + labels | ask owner |
| B3 | Company codes: 2000 & 6000 = appliances entities; **4000 = sanitaryware/faucets** (verified on part/discontinued masters) | appears on records | confirm exact entity map |
| B4 | Complaint status order Pending→Assigned→Closed/Handover | screens | follow one record |
| B5 | Customer/digital-warranty notifications (SMS/WhatsApp/email) | channels present | ask owner |
| B6 | SSI labour-claim **approval happens upstream** (HSP sees lines already Approved) | PI shows Approved/Accepted | confirm who approves |
| B7 | Parts masters are **read-only to HSP** (no add/edit controls seen) | only Search/Download/view popups | confirm |

## Resolved (now Class A, in other files)
- **Reports** (8 reports + filters) → [08](08-reports-and-analytics.md) · **HSP Claim** (PI → GST invoice) → [08](08-reports-and-analytics.md) §3, [04](04-form-fields.md) §J · **Parts Management** (6 masters) → [04](04-form-fields.md) §K.
- Dashboard landing ("Welcome…", no KPI widgets) + **empty "Important Note!" banner** → [01](01-navigation-map.md), [08](08-reports-and-analytics.md), [09](09-integrations-and-notifications.md). *(was C7)*
- **Product/model master = Model Master (LOC); warranty = Model/Labour/Part warranty with validity dates** → [04](04-form-fields.md) §K. *(resolves C12 — WRN is the customer-side reg; model/part warranty is the master-side)*
- ~~C10/C11 (customer/dealer master)~~ — **no such master in the HSP role**; customers/dealers exist only inside complaint/AMC records. Record as a Stage-2 design decision, not a missing screen.
- ~~C3/C4/C5~~ resolved (see above).
- Full top-nav + menu tree → [01](01-navigation-map.md) · Module inventory (9/9) → [02](02-module-inventory.md) · ~50 screens → [03](03-screen-inventory.md) · data models → [04](04-form-fields.md) · status values → [07](07-status-lifecycle.md) · SAP/WhatsApp/IVR/GST/Aadhaar integrations → [09](09-integrations-and-notifications.md).
- ~~B1 (SPA behind auth)~~ — corrected: **server-rendered PHP multi-page app**.
