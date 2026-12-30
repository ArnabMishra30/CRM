# Environment Variables

> Written for: engineers configuring and deploying the backend.

Configuration is loaded and **validated** at startup by `src/config/env.js`
(Zod). A missing or malformed required value fails fast with a clear message —
the process does not start half-configured. `src/config/index.js` groups the
validated values into a frozen `config` object; application code reads `config`,
never `process.env` directly.

Copy `backend/.env.example` to `backend/.env` and fill in real values. **Never
commit a real `.env`.** The example file contains only placeholders.

## Runtime

| Variable | Required | Default | Notes |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `production` / `test` change logging, error detail, and reset-token exposure |
| `PORT` | no | `4000` | HTTP listen port |
| `CORS_ORIGINS` | no | `http://localhost:3000` | Comma-separated exact origins. Avoid `*` outside dev |

> The API base path is fixed at `/api/v1` in code; only host/port vary per environment.

## Database

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | **yes** | Prisma PostgreSQL URL. Use a **non-owner** application role (`soms_app`) in production so the append-only `REVOKE`s in `prisma/sql/revoke-ledger-writes.sql` actually constrain writes |

## Auth / JWT

| Variable | Required | Default | Notes |
|---|---|---|---|
| `JWT_ACCESS_SECRET` | **yes** | — | ≥32 chars. Must differ from the refresh secret |
| `JWT_REFRESH_SECRET` | **yes** | — | ≥32 chars. Must differ from the access secret |
| `JWT_ACCESS_TTL` | no | `15m` | Short-lived access token |
| `JWT_REFRESH_TTL` | no | `30d` | Refresh token lifetime (server-side revocable) |
| `JWT_ISSUER` | no | `soms` | `iss` claim |
| `JWT_AUDIENCE` | no | `soms-api` | `aud` claim |

Generate secrets with e.g. `openssl rand -base64 48`. Never reuse a secret
across environments.

## Password / login policy

| Variable | Default | Notes |
|---|---|---|
| `PASSWORD_MIN_LENGTH` | `10` | Minimum password length |
| `LOGIN_MAX_ATTEMPTS` | `5` | Consecutive failures before lockout |
| `LOGIN_LOCK_MINUTES` | `15` | Lockout window (counted from the append-only audit log) |

Password hashing uses Node's built-in **scrypt** — no native dependency, no
bcrypt.

## OTP

| Variable | Default | Notes |
|---|---|---|
| `OTP_LENGTH` | `6` | Digits |
| `OTP_TTL_MINUTES` | `10` | Validity window |
| `OTP_MAX_ATTEMPTS` | `5` | Wrong-code attempts before invalidation |
| `OTP_RESEND_COOLDOWN_SECONDS` | `60` | Minimum gap between resends |

OTP codes are stored hashed (SHA-256), consumed one-time, and never logged. In
non-production the generated code is returned in the API response to allow local
testing; in production it is withheld (it would be delivered via SMS once a
provider is wired).

## Rate limiting

| Variable | Default | Notes |
|---|---|---|
| `RATE_LIMIT_WINDOW_MS` | `60000` | General limiter window |
| `RATE_LIMIT_MAX` | `120` | General requests per window per IP (health/ready are exempt) |
| `AUTH_RATE_LIMIT_MAX` | `10` | Tighter limit for login/refresh/forgot/reset |

## Logging

| Variable | Default | Notes |
|---|---|---|
| `LOG_LEVEL` | `info` | `trace`…`fatal` |
| `LOG_PRETTY` | `false` | Pretty output in dev; JSON when `false`. Sensitive fields are redacted regardless |

## Integrations (SAP)

| Variable | Default | Notes |
|---|---|---|
| `SAP_MODE` | `stub` | Keep `stub` until a real endpoint and credentials exist. The app never fabricates SAP responses |
| `SAP_BASE_URL` | empty | SAP endpoint (unused while stubbed) |
| `SAP_CLIENT_ID` | empty | SAP credential (unused while stubbed) |
| `SAP_CLIENT_SECRET` | empty | SAP credential (unused while stubbed) |

## Outbox / jobs

| Variable | Default | Notes |
|---|---|---|
| `OUTBOX_POLL_INTERVAL_MS` | `15000` | Outbox drain interval |
| `JOBS_ENABLED` | `true` | Set `false` to run an HTTP-only instance (no background jobs) |

## Seed (first-run bootstrap only)

| Variable | Default | Notes |
|---|---|---|
| `SEED_ADMIN_EMAIL` | `admin@example.com` | Used only by `npm run db:seed` to create the first Admin if none exists |
| `SEED_ADMIN_PASSWORD` | placeholder | The seeded admin is forced to reset on first login. Never commit a real value |

## Secret handling

- `.env.example` only — never commit a real `.env`.
- Rotate any credential that has ever been shared.
- Logs redact `authorization`, `cookie`, `password`, `token`, `otpCode`,
  `secret` and related paths.
- Variable **names** may appear in docs and code; **values** never do.
