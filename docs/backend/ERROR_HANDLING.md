# Error Handling

> Written for: engineers and client developers handling API responses.

## Envelope

Every response uses one shape (`lib/apiResponse.js`):

```json
// success
{ "success": true, "data": { … }, "meta": { … }, "requestId": "…" }

// error
{ "success": false, "error": { "code": "…", "message": "…", "details": { … } }, "requestId": "…" }
```

`requestId` matches the `X-Request-Id` header and the server log line for that
request — quote it in bug reports.

## How errors flow

Services throw typed `AppError`s (`lib/errors.js`). The central
`errorHandler` middleware is the single place that converts a thrown error into
the envelope:

- An **operational** `AppError` (4xx) is returned as-is and logged at `warn`.
- A recognised **Prisma** error is mapped (`mapPrismaError`): `P2002` → 409
  conflict, `P2025` → 404, `P2003` → 409.
- Anything else is logged in full server-side (with the request id) and returned
  as a generic **500 `INTERNAL`** — internal messages and stack traces are never
  sent to the client (in non-production the message is included in `details` to
  aid local debugging).

Async controllers are wrapped by `asyncHandler`, so a rejected promise always
reaches the handler instead of hanging the request.

## Error codes

| Code | HTTP | Meaning |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Zod validation failed; `details` is a field→messages map |
| `UNAUTHENTICATED` | 401 | Missing/invalid authentication |
| `INVALID_CREDENTIALS` | 401 | Wrong email/password (no enumeration) |
| `TOKEN_EXPIRED` | 401 | Access/refresh token expired |
| `TOKEN_INVALID` | 401 | Token malformed, wrong type, or already rotated |
| `ACCOUNT_LOCKED` | 401 | Temporary lockout or admin `LOCKED` status |
| `ACCOUNT_INACTIVE` | 401 | Account not `ACTIVE` (PENDING/INACTIVE) |
| `FORBIDDEN` | 403 | Missing required permission |
| `OUT_OF_SCOPE` | 403 | Record outside the user's branch/dealer/self scope |
| `NOT_FOUND` | 404 | Resource or route not found |
| `CONFLICT` | 409 | Uniqueness/relation conflict (e.g. duplicate) |
| `CONCURRENCY_CONFLICT` | 409 | Optimistic-lock version mismatch — reload & retry |
| `RULE_VIOLATION` | 422 | A business rule was violated (eligibility, one-payout, insufficient stock, OTP, …) |
| `INVALID_STATE_TRANSITION` | 422 | Illegal state-machine transition |
| `RATE_LIMITED` | 429 | Too many requests |
| `DEPENDENCY_UNAVAILABLE` | 503 | External dependency unavailable or stubbed (e.g. SAP not live) |
| `INTERNAL` | 500 | Unexpected error (details withheld in production) |

## Client guidance

- `CONCURRENCY_CONFLICT` is safe to retry after reloading the record (inventory
  writes already retry internally a few times before surfacing it).
- `RULE_VIOLATION` and `INVALID_STATE_TRANSITION` are deterministic — do not
  retry without changing the request; `details` explains what is allowed.
- Secrets, tokens, OTP codes and passwords never appear in any error payload or
  log (logger redaction + deliberate audit omissions).
