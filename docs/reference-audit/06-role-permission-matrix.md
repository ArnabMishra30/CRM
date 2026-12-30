# 06 — Role & Permission Matrix

> Status: 🟡 The **HSP role is fully verified** across all 9 modules (the ML710 session). Other roles are inferred from labels/data (B) or not accessible (C).

## Roles identified
| Role | Evidence | Class |
|------|----------|-------|
| **HSP / Service Partner (location admin)** | the logged-in ML710 session — full access to Call Creation, Stock, Inventory, Complaint Info, Reports, HSP Claim, Parts Management | A |
| **Engineer / Technician** | "User Type: Engineer" roster; engineer app ("Updated via App?", Job Video); RGP issue/return | A (exists) / B (their own view) |
| **CPD / Central (Hindware HO)** | "AMC Sell - CPD", "Create Challan (CPD)", "Replacement Form (CPD)", company code 2000; defective challan flows TO CPD | B |
| **BPD** | AMC Lead Company = BPD; "CPD-BPD" labels | B |
| **Care Desk (Hindware internal)** | `HSILUSR####` as "Logged By" / "Escalated By"; "Source: Care Desk at Call" | A (exists) |
| **Dealer** | Dealer Name/Code/Mobile fields in Job View | B |
| **Customer** | receives AMC Doc, retail-sale document, digital warranty (WRN) | B |
| **Hintastica Pvt Ltd** | the entity HSP labour claims are **billed to** (GSTIN on PI); pays service partners | A (as billing party) |
| **Sourcing (central)** | "declared by sourcing" on Discontinued Parts; owns part/model masters | B |

## Permission matrix (HSP role) — Class A for HSP column
| Capability | HSP (ML710) | Engineer | CPD | Class |
|------------|-------------|----------|-----|-------|
| Create AMC lead / sell AMC | ✅ | ⬜ | ✅ (CPD sell) | A/B |
| View complaints | ✅ | own (app) | ✅ | A/B |
| Assign / reassign engineer | ✅ | ❌ | ⬜ | A |
| Close / handover complaint | ✅ (CR capture) | via app? | ⬜ | A/B |
| Respond to escalation | ✅ (HSP Response) | ❌ | raises | A/B |
| Issue stock to engineer | ✅ | ❌ | ⬜ | A |
| Receive/return defective stock | ✅ | returns | receives challan | A/B |
| Manage engineer users | ✅ (add/edit/activate) | ❌ | ⬜ | A |
| Create replacement inquiry | ✅ | ⬜ | approves? | A/B |
| Run reports (8 tabular) | ✅ | ⬜ | ✅ | A |
| View part/model masters (Parts Mgmt) | ✅ (read + Download) | ⬜ | ✅ (owns masters) | A/B |
| Raise/view HSP labour claim (PI) | ✅ (view PI, status, invoice) | ❌ | ✅ (**approves** SSI/PI) | A/B |
| Edit part/model master data | ❌ (read-only to HSP — view/download only) | ❌ | ✅ | B |

## Master-data ownership note (Class A/B)
Parts Management screens are **read + download** for the HSP (no add/edit controls seen — only Search, Download, Report, warranty-view popups, image Change). Master maintenance (part/model/warranty/discontinuation) sits **centrally** ("declared by sourcing"). The HSP **consumes** masters; it does not own them.

## To clarify (C)
- Whether one HSP login sees multiple locations (Location filters default "All Locations"/"Please Select" suggest multi-location capability).
- Exact engineer-app permissions and the CPD/HO console (separate system?).
- Who approves AMC purchase, replacement inquiries, and **SSI labour-claim lines** (HSP sees them already Approved → approval happens upstream, Class B).
