# Test Results — Phase 1

All results below were **executed** against the current build/running backend on the dates of
implementation. Nothing here is assumed.

## Static checks (frontend)
| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | **0 errors** |
| ESLint | `npx next lint` | **0 warnings / 0 errors** |
| Production build | `npx next build` | **clean — 29 routes compiled** |

## Backend unit/API tests
`npx vitest run` → **68 passed · 46 skipped · 0 failed** (114 total, 10 files passed, 1 skipped).

New tests added this phase:
- `tests/unit/finance-config.test.js` — **7** cases for `findAmbiguousRulePairs` (ambiguity
  detection: wildcard vs specific, equal-specificity co-matchable pairs, warranty grouping).
- `tests/unit/storage.test.js` — **8** cases: `sniffMime` magic bytes, `extForMime`,
  `localStorageAdapter` path-traversal refusal, `publicAttachment` omits `fileKey`.

The **46 skipped** tests are `tests/integration/flows.test.js` DB-integration flows. They
self-skip without a disposable `TEST_DATABASE_URL`; running them against the dev/demo database
would be destructive, which the prompt forbids. They are gated, not failing.

## Live endpoint smoke tests (admin token, running backend)
Executed with Node `fetch` against `http://localhost:4000/api/v1`.

| Suite | Result | Notes |
|---|---|---|
| Finance-config + complaint visits/reports + attachments list + claims lists | **13/13** | payout matrix returns 3 rules, validate → 0 conflicts (unambiguous, as designed) |
| Notifications | **4/4** | list is bare array + `meta.pagination`; unread-count numeric; read-all 200 |
| Dashboard report summaries | **5/5** | complaints / claims / inventory / technicians / amc summaries 200 with expected keys |
| File-upload security | **8/8** | valid PNG→201, no `fileKey` leak, content 200 `image/png`, meta 200, MIME/content mismatch→422, executable→422, unauthenticated→401 |

**Total live checks this phase: 30/30 PASS.** (An earlier same-build run additionally confirmed
out-of-scope technician download/upload → 403; attachment code is unchanged since.)

## RBAC / scope
- `tests/unit/rbac.test.js` (6) and `tests/unit/scope.test.js` (8) pass.
- `GET /rbac/users` selects identity + roles/scopes and **never** the password field (verified in
  code and response keys).
- Attachment routes enforce record-level scope through the owning complaint.

## Demo seed idempotency
`npm run db:seed` then `npm run db:seed:demo` run repeatedly without creating duplicates
(guarded upserts/existence checks). The demo run reports financial config ensured and
"demo claim created + submitted via claim service".

## Not executed (stated honestly)
- Cross-viewport **visual** responsive QA — no headless browser available (see `RESPONSIVE_QA.md`).
- DB-integration flow tests — require an isolated `TEST_DATABASE_URL` (intentionally gated).
- Time-based SLA auto-breach over real elapsed time.
