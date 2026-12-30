# Financial Configuration

Makes SSI payout and tax/billing configuration manageable through authorized UI, backed by
existing Prisma models. No schema change was made.

## Screen
`/finance-config` — `management` experience, gated by `finance:config:read`
(`src/app/(app)/finance-config/page.tsx` → `src/features/finance-config/FinanceConfigView.tsx`).
Three tabs: **Billing entities**, **GST/tax**, **SSI payout matrix**.

## Permissions
| Permission | Grants |
|---|---|
| `finance:config:read` | view all financial configuration |
| `finance:config:write` | create/edit billing entities, GST configs, DRAFT matrices and their rules |
| `finance:config:activate` | activate / archive a payout matrix |

Satisfied by `finance:*` (manager) and `*` (admin) via the permission-prefix rule
(`permissionSatisfies`). Support/dealer/technician hold none.

## Backend
Module `backend/src/modules/finance-config/*`, mounted at `/finance-config`.

| Method | Path | Perm |
|---|---|---|
| GET | `/finance-config/billing-entities` | read |
| POST / PATCH | `/finance-config/billing-entities[/:id]` | write |
| GET | `/finance-config/gst-configs` | read |
| POST / PATCH | `/finance-config/gst-configs[/:id]` | write |
| GET | `/finance-config/payout-matrices` | read |
| POST | `/finance-config/payout-matrices` | write |
| GET | `/finance-config/payout-matrices/:id` | read |
| PATCH | `/finance-config/payout-matrices/:id` | write |
| GET | `/finance-config/payout-matrices/:id/validate` | read |
| POST | `/finance-config/payout-matrices/:id/activate` | activate |
| POST | `/finance-config/payout-matrices/:id/archive` | activate |
| POST | `/finance-config/payout-matrices/:id/rules` | write |
| PATCH / DELETE | `/finance-config/payout-rules/:ruleId` | write |

Models used (existing): `BillingEntity`, `GstTaxConfig`, `PayoutMatrix`, `PayoutMatrixRule`.

## Payout-rule resolution & ambiguity
- Resolution (`claim.service.js`): warranty status must match; each matching set dimension
  scores +1; `null` is a wildcard; a set-but-mismatched dimension disqualifies the rule. Highest
  score wins. **A score tie → `AMBIGUOUS` and the claim is refused** (fail-safe); no rule → `NO_RULE`.
- The **Validate** action (`GET .../validate`) runs the pure `findAmbiguousRulePairs` detector and
  lists any co-matchable equal-specificity rule pairs so an admin can resolve conflicts before
  activating. Unit-tested (`tests/unit/finance-config.test.js`, 7 cases).

## Safety rules enforced
- **Historical immutability:** activating a new matrix archives the previous ACTIVE one but does
  **not** alter any existing claim's snapshotted payout amounts.
- **Fail-safe selection:** ambiguous rule selection throws rather than guessing a payout.
- **No real business values** are hardcoded anywhere in code or defaults. Demo values live only in
  the demo seed and are labelled DEMO (see below).

## Demo configuration (non-production)
`npm run db:seed:demo` (idempotent) creates, if absent:
- Billing entity **"DEMO Billing Entity — SOMS Demo Services Pvt Ltd (fictional)"**,
  GSTIN `NOT-A-REAL-GSTIN`, PAN `NOT-REAL-PAN`.
- GST config **"DEMO GST 18% (HSN 8509)"** (CGST 9 / SGST 9 / IGST 18).
- **ACTIVE** payout matrix **"DEMO Payout Matrix" v1** with 3 unambiguous IN-warranty rules
  (breakdown 500 / service-request 350 / install 800 — demonstration amounts).
- One real claim created + submitted via `claimService` on a demo complaint, so the
  claim→SSI→snapshot chain is demonstrable end-to-end.

These values exist **only** in the demo seed and must never be used as production defaults.
