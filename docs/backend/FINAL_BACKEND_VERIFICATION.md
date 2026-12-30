# Final Backend Verification (Prompt 5)

> Written for: the project owner and the engineers who will run and extend the SOMS backend.

Independent verification of the SOMS backend against a **live local PostgreSQL 18**
database, including migration execution, DB-constraint and role checks, a
comprehensive integration-test suite run against the real database, a security
pass, and a module-by-module workflow audit. Defects found were fixed and are
listed below.

**Final verdict: READY WITH CONDITIONS** — the backend is functionally complete
and verified against a real database; the conditions are owner-supplied policy
values and the external integrations that remain stubs (SMS/email/SAP). See §10.

---

## 1. Implementation coverage matrix

| Module | Required workflows | Implemented | Integration-tested | Notes / missing |
|---|---|---|---|---|
| Auth | login, invalid creds (no enumeration), refresh rotation, reuse/theft detection, logout revocation, password reset/activation, lockout | ✅ | ✅ | token-expiry covered at unit level (jwt.test.js) |
| RBAC & scopes | role/permission union, scope union, GLOBAL/BRANCH/DEALER/SELF, unauthorized access, live permission change | ✅ | ✅ | PRODUCT_DIVISION scope implemented, not separately tested |
| Customers | create, duplicate detection, authoritative merge, merge history, merge-twice conflict, unauthorized merge | ✅ | ✅ | — |
| Complaints & service | create + warranty/SLA snapshot, validate, assign, single-current reassign, accept/reject, Completed→Verified→Closed, illegal-transition refusal | ✅ | ✅ | reopen/cancel implemented; reopen tested at unit level |
| Technicians | create, skills, attendance, standing signals, assignment scoping | ✅ | ✅ (assignment/scope) | standing recompute implemented, not integration-tested |
| Visits & OTP | schedule, check-in/out, GPS supporting-only, OTP expiry/attempts/single-use/resend throttle, primary-proof gate | ✅ | ✅ | — |
| Inventory | inward/consume, derived balance, negative-stock refusal, optimistic concurrency, ledger immutability, reconciliation | ✅ | ✅ | see §7 note on sequence contention |
| Parts management | part master, part request/approve/consume, alternates | ✅ | ✅ (consume path via inventory) | request/approve tested at unit/path level |
| AMC | order vs payment status split, atomic slab decrement, oversell refusal, renewal chaining | ✅ | ✅ | leads implemented, not integration-tested |
| Claims & finance | VERIFIED eligibility, one-payout-per-complaint, rule specificity, ambiguous-overlap refusal, submit/reject/resubmit history, proforma, tax-invoice revision (one active), credit note, payment | ✅ | ✅ | — |
| Reports | scope-filtered summaries, filters | ✅ | ✅ (scope filter) | pagination/filters implemented |
| HR | employees, leave, sensitive salary/payslip permission gate | ✅ | ✅ (sensitive gate) | salary amounts omitted from audit |
| Integrations | transactional outbox, dedup, retry/failure, in-app notifications | ✅ (in-app) / stub (SMS/email/SAP) | ✅ | SMS/email/SAP are deliberate stubs (§9) |
| Audit & config | append-only hash chain, rollback-safe audit, DB-level immutability | ✅ | ✅ | — |

No required workflow is replaced by generic CRUD; every tested path enforces its
business rules.

## 2. Database migration execution evidence

Both migrations applied cleanly (owner/migrator role `postgres`) to the dedicated
databases `soms_dev` and `soms_test` on local PostgreSQL 18.3:

```
$ npx prisma migrate deploy --schema=../prisma/schema.prisma
Applying migration `0001_init`
Applying migration `0002_scope_grant_dims_uq`
All migrations have been successfully applied.
```

## 3. Prisma validation

`npx prisma validate` → **schema valid**. `npx prisma format` → no changes
required.

## 4. PostgreSQL constraint verification (live `soms_test`)

| Check | Expected | Observed |
|---|---|---|
| Base tables | 98 (+`_prisma_migrations`) | 99 ✅ |
| Enum types | 53 | 53 ✅ |
| Foreign keys | 136 | 136 ✅ |
| `ON DELETE RESTRICT` FKs | present on financial/historical | 72 ✅ |
| `stock_balances_nobin_uq` (nullable-bin uniqueness) | present | ✅ |
| `tax_invoices_active_pi_uq` (one active invoice) | present | ✅ |
| `otp_pending_uq` (one pending OTP) | present | ✅ |
| `payout_rule_dims_uq` (SSI overlap guard) | present | ✅ |
| `scope_grants_dims_uq` (null-dim scope dedup) | present | ✅ |
| Attendance uniqueness | `(technicianId,date)` + `(employeeId,date)` | both ✅ |
| Outbox dedup | `outbox_events.dedupeKey` unique | ✅ |
| Stock concurrency | `stock_balances.version` integer | ✅ |

## 5. Database role and privilege verification

The app connects as a **non-owner runtime role** (`soms_app`); migrations run as
the owner (`postgres`). Privileges verified on the live DB:

| Table | INSERT | UPDATE | DELETE |
|---|---|---|---|
| `audit_logs`, `stock_movements`, `*_status_history`, `tax_invoice_lines`, `payments`, `credit_notes` | ✅ | ❌ | ❌ |
| `tax_invoices` | ✅ | **column-level only** (`status`, `cancellationReasonId`, `cancelledAt`) | ❌ |
| ordinary tables (e.g. `complaints`, `customers`) | ✅ | ✅ | ✅ |

Column-level check on `tax_invoices`: `status` UPDATE = **true**, `totalAmount`
UPDATE = **false** — monetary content is immutable, lifecycle status is not. The
ledger-immutability integration test confirms the app role cannot UPDATE a
`stock_movements` row (the DB rejects it with `42501 permission denied`).

Setup commands are in [SETUP.md](SETUP.md) and `prisma/sql/revoke-ledger-writes.sql`.

## 6. Integration test results

Run against `soms_test` (app as `soms_app`, owner connection for truncation):

```
TEST_DATABASE_URL=postgresql://soms_app:***@localhost:5432/soms_test \
TEST_OWNER_DATABASE_URL=postgresql://postgres:***@localhost:5432/soms_test \
  npx vitest run
```

**Total: 99 passed, 0 failed, 0 skipped** (9 files): 46 database-backed
integration tests + 53 unit/API tests. The integration suite exercises auth,
RBAC/scope, customers, complaints/visits/OTP, inventory, AMC, claims/finance,
reports, HR and audit/outbox end to end against the real database (see
`tests/integration/flows.test.js`). No test is skipped and none was removed to
make the suite pass.

## 7. Security review — findings and fixes

Practical static + dynamic review of the running backend.

**Verified sound (with evidence):**
- **AuthN/AuthZ**: protected routes require `authenticate` (401 without a token,
  tested); permissions enforced by `requirePermission` (403 tested); authority is
  loaded fresh per request so permission changes take effect immediately (tested).
- **Record-level authorization / IDOR**: every `getById`/mutation asserts scope
  (BRANCH/DEALER/SELF); out-of-scope access returns `OUT_OF_SCOPE` (tested for
  complaints, customers, merge).
- **SQL injection**: all access goes through Prisma's parameterized query builder;
  the only raw SQL is the migration and the test-only reset. Sorting is
  allow-listed (`resolvePaging` restricts `sortBy` to a per-endpoint whitelist) —
  arbitrary `orderBy` is impossible.
- **Mass assignment / scope escape**: `validate()` replaces the request with the
  Zod-parsed object (unknown keys stripped); update schemas deliberately omit
  ownership fields (e.g. `updateCustomerSchema` has no `dealerId`), so a client
  cannot move a record across a scope boundary.
- **Secret exposure**: `SAFE_USER_SELECT` excludes `passwordHash`; the login
  response contains no hash (tested); OTP codes, tokens and secrets are redacted
  in logs and never returned in production.
- **Refresh-token theft**: rotation + server-side revocation; reuse of a rotated
  token revokes the family (tested).
- **OTP brute force / replay**: attempt cap → FAILED, single-use consumption,
  resend throttle, expiry (all tested).
- **Password reset**: hashed single-use token, 1h expiry, no account enumeration
  (tested).
- **Audit/ledger tamper**: append-only hash chain + DB-level `REVOKE` (tested).
- **Rate limiting / CORS**: auth endpoints rate-limited; CORS is an explicit
  origin allow-list.

**Fixed during this verification** (see §11). **No known critical or
high-severity vulnerability remains.**

**Minor observations (not vulnerabilities):**
- Under genuinely concurrent stock movements, the loser of a race may surface as a
  `movementNo` uniqueness `CONFLICT` rather than a `CONCURRENCY_CONFLICT`; both are
  safe (no oversell, balance never negative), but `withConcurrencyRetry` only
  retries the latter. Consider also retrying the sequence/unique conflict. Low
  severity.
- `createCustomerSchema` lets a non-dealer caller set `dealerId` on creation; this
  is data entry, not privilege escalation, but could be tightened to the caller's
  scope.
- No file-upload endpoints exist in this build (attachments are referenced by id),
  so unsafe-upload handling is N/A.

A formal penetration test was **not** performed; this is a code-level and
behavioural review.

## 8. API coverage

`/api/v1` with ~129 route handlers across 10 module routers + health. Auth,
permission and scope requirements per route are documented in
[API_OVERVIEW.md](API_OVERVIEW.md); route files were re-read during this pass and
match the documented permissions (spot-checked: auth, customers, HR). A
consumption-focused reference for the frontend is in
[FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md).

## 9. External integrations: implemented vs stubbed

| Integration | State |
|---|---|
| In-app notifications | **Implemented** (writes `Notification`) |
| SMS / email | **Stub** — throws `DEPENDENCY_UNAVAILABLE`; outbox retries, never fabricates |
| SAP (inward/invoice posting) | **Stub** — `sapClient` throws; never returns a synthesized document |
| Transactional outbox + scheduler | **Implemented** (dedup + backoff retry, verified) |

## 10. Known limitations and owner decisions

- **Owner policy values** (configurable boundaries, not guessed): SLA defaults
  (D-13), SSI payout values (D-18), company/tax codes (D-26), reopen/revise policy
  (D-06/D-20), proof rule specifics (D-11), retention/tamper level (D-22). All are
  data in configurable tables; seed ships only generic templates.
- **Stubbed providers**: SMS, email, SAP (see §9) — require endpoints/credentials.
- **Audit chain** is a single global sequence; under high concurrency two rows may
  share a `prevHash` (a detectable fork) — documented, acceptable for
  tamper-evidence (D-22).

## 11. Defects discovered and fixed (during DB integration)

1. **`rbacService.grantScope` broken for null-dimension scopes** — used `upsert`
   on a compound unique containing nullable columns, which Prisma rejects, so
   *every* GLOBAL/branch-only/dealer-only grant threw. **Fixed**: null-aware
   `findFirst`+`create`; added migration `0002_scope_grant_dims_uq` (COALESCE
   uniqueness) so null-tuple grants dedup at the DB.
2. **`claimService` eligibility crashed on every complaint** — `loadComplaintDims`
   selected `productModel.productCategoryId`, but the field is `categoryId`, so
   `createEligible` threw a Prisma validation error for all complaints. **Fixed**:
   read `productModel.categoryId` (mapped to the `productCategoryId` payout
   dimension).
3. **Invoice revision blocked by the immutability REVOKE** — `reviseTaxInvoice`
   must move the superseded invoice `ISSUED → REVISED`, but `tax_invoices` had
   UPDATE fully revoked for the app role, so revision failed with permission
   denied. **Fixed**: keep monetary columns immutable, grant **column-level**
   `UPDATE(status, cancellationReasonId, cancelledAt)` only; documented in the
   revoke script and §8 of the DB design.

Changed files: `src/modules/rbac/rbac.service.js`,
`src/modules/claim/claim.service.js`, `prisma/sql/revoke-ledger-writes.sql`,
`prisma/migrations/0002_scope_grant_dims_uq/migration.sql`,
`tests/integration/*`, `vitest.config.js`,
`docs/database-design/08-indexes-constraints-and-integrity.md`, `docs/backend/*`.

## 12. Frontend integration readiness

Ready. Stable response envelope, documented error codes, JWT access/refresh with
rotation, per-route permission/scope contract, consistent pagination. See
[FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md). No frontend code was written
or modified.

## 13. Exact local setup and run commands

```bash
# One-time: create role + databases (as postgres), then migrate + grant + revoke
#   (see SETUP.md for the full provisioning script)

cd backend
npm install
npm run prisma:generate
npm run prisma:migrate:deploy        # owner URL; applies 0001 + 0002
npm run db:seed                      # permissions, role templates, bootstrap admin
npm run dev                          # http://localhost:4000/api/v1/health

# Tests (unit + API always; integration when a disposable test DB is provided)
TEST_DATABASE_URL=postgresql://soms_app:***@localhost:5432/soms_test \
TEST_OWNER_DATABASE_URL=postgresql://postgres:***@localhost:5432/soms_test \
  npx vitest run
```

**Final verdict: READY WITH CONDITIONS** (owner policy values + stubbed external
providers). The backend is complete, migrated and verified against a real
PostgreSQL database with a green 99-test suite; no placeholder remains in a core
workflow. No frontend implementation was started.
