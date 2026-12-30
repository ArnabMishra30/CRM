# 09 — Seed Data & Initialisation Plan

> **Plan only — no seed scripts are written in Prompt 3.** This describes *what* an initial database needs to be usable, so Prompt 4 can implement it. **No fabricated customer-specific values** (tax rates, company codes, payout amounts, prices) are proposed as real — only structure + safe generic defaults, all overridable.

## 1. Two tiers of initial data
| Tier | Meaning | Examples |
|------|---------|----------|
| **System seed** (required for the app to run) | fixed, not customer-specific | permission catalogue, base roles, number-sequence definitions, enum-backed status meanings |
| **Tenant setup** (per customer, entered at onboarding) | customer-specific, **configured not hardcoded** | organization/branches, company codes, GST rates, SLA targets, payout matrix, AMC plans, brands/divisions/models |

Prompt 4 implements tier 1 as an idempotent seed; tier 2 is **entered by Admin via the app** (or an onboarding import), never baked into code.

## 2. System seed (safe, generic)
1. **Permission catalogue** — one row per `module:action` the app checks (e.g. `complaint:create`, `complaint:verify`, `claim:approve`, `stock:adjust`, `rbac:manage`, `hr:salary:read`). Derived from [03](03-identity-rbac-schema.md) + the module list in [../architecture/04-business-module-architecture.md](../architecture/04-business-module-architecture.md). This is the authoritative list the UI and middleware read.
2. **Base roles** (configurable, not hardcoded in logic): **Admin**, **Manager**, **Technician**, plus **Call-Centre/Front-Desk**, **Store/Inventory**, **Finance/Claims** as starting points — all editable. **One Manager role only** (no Supervisor) per the confirmed decision (ADR-11). Role→permission links seed sensible defaults; Admin can re-map freely (configurable RBAC).
3. **Number sequences** — definitions for every business code (`complaintNo`, `escalationNo`, `piNo`, `invoiceNo`, `contractNo`, …) with a **placeholder format** (prefix/width/reset policy) the customer overrides at setup.
4. **Reason-code starter set** — generic, neutral entries per `ReasonCategory` (e.g. reject: "customer unavailable"; cancel: "duplicate"); not copied from the reference system.
5. **Status meanings** — statuses live in enums (code-level); no seed rows needed. A lookup note is kept in case custom statuses are later required (DB-D1).

## 3. Tenant setup checklist (entered via app at onboarding — not seeded)
- **Organization + branches** (and inventory locations per branch).
- **Company codes / billing entities (Principals)** — ❓D-26; left blank until the customer provides them.
- **GST tax configs** — real HSN + CGST/SGST/IGST set by the customer's finance team; **no rates shipped**.
- **SLA policies** — default targets proposed as *editable placeholders* (e.g. respond-same-day, resolve-within-N) pending D-13; customer confirms.
- **Payout matrix** — first ACTIVE version authored by the customer; **no payout amounts seeded** (D-18). Schema supports it; values are the customer's.
- **Masters** — brands, divisions, categories, product models, spare parts, BOM, warranty policies — imported from the customer's catalogue (SAP/CSV later), not from Hindware.
- **AMC plans** — the customer's packs/prices.
- **First Admin user** — created during install (secure one-time setup), then Admin provisions the rest. (The reference portal's shared admin login is **never** stored or reused — see memory + security notes; recommend rotating it.)

## 4. Initialisation order (dependency-safe, for Prompt 4)
```
permissions → roles → role_permissions
organization → branches → inventory_locations
number_sequences, reason_codes
users (first Admin) → user_roles
company_codes, billing_entities, gst_tax_configs   (tenant)
brands → divisions → categories → models → spare_parts → boms → warranty_policies
sla_policies, business_policies
payout_matrix (+ rules), amc_plans
```

## 5. Idempotency & environments
- Seed by stable natural keys (`permission.key`, `role.key`, sequence name) with upserts → re-runnable without duplicates.
- **Dev/test** may load generic demo data (clearly fake customers/products) for UI work; **production** gets system seed + real tenant setup only. Demo data never ships to prod.
- No migrations are run and no DB is connected in Prompt 3; this plan is executed only after approval.

## Open items
D-13 (SLA defaults to confirm before they stop being placeholders), D-18 (payout values — customer-supplied), D-26 (company codes), default role→permission mapping to be reviewed with the owner before go-live.
