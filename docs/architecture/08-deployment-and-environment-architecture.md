# 08 — Deployment & Environment Architecture

> Practical, cost-conscious hosting. **No Docker or Redis required.** Separate frontend and backend deploys, one PostgreSQL.

## 1. Environments
| Env | Purpose | Data | Notes |
|-----|---------|------|-------|
| **Development** | local build | seed/fake data | each dev runs FE + BE + local Postgres; adapters stubbed; console notifications |
| **Staging** | UAT / owner review | anonymised/sample | mirrors prod config; integrations still stubbed unless testing one |
| **Production** | live ops | real | restricted access; backups + monitoring on |

Config differs only by **environment variables** — same code artifacts promoted dev → staging → prod.

## 2. Topology (simple, scalable later)
```mermaid
flowchart TB
    subgraph Edge
      NGINX["Reverse proxy (nginx/Caddy)<br/>TLS termination, routing"]
    end
    FE["Frontend: Next.js<br/>(Node server or static+SSR host)"]
    BE["Backend: Express (Node, ESM)<br/>run under PM2/systemd"]
    DB[("PostgreSQL<br/>managed or VPS")]
    FILES[("File storage<br/>local disk → S3-compatible")]
    NGINX --> FE
    NGINX --> BE
    BE --> DB
    BE --> FILES
```
- **Two deploy units**: `frontend` (Next.js) and `backend` (Express). They may share one VPS initially or be separate hosts.
- **Frontend hosting options:** a Node host (self-managed) or a managed Next.js host; both fine. Backend: Node process managed by **PM2 or systemd**, behind nginx/Caddy.
- **Scale path (later, not now):** run N backend instances behind the proxy (stateless API + JWT makes this easy); add a managed Postgres with read replica for reports; add object storage. No architectural change needed.

## 3. Why no Docker/Redis initially
- **Docker:** optional convenience, not required; plain Node + PM2 + managed Postgres is simpler/cheaper for the first release. Containerising later is non-breaking.
- **Redis:** not needed — sessions use JWT (stateless) + DB-backed refresh/revocation; the event bus is in-process; the integration **outbox** is a DB table; caching (if needed) starts in-memory. Add Redis only if/when horizontal scale or shared cache demands it.

## 4. Configuration, environment variables & secrets
- **12-factor style**: all config via env; nothing environment-specific in code.
- Typical vars (names only): `DATABASE_URL`, `JWT_SECRET`/`JWT_REFRESH_SECRET`, `APP_URL`/`API_URL`, `STORAGE_*`, `SMTP_*`/`SMS_*`, `SAP_*` (disabled), `MESSAGING_*` (stub), `EINVOICE_*` (stub), `PAYMENT_*` (manual), feature toggles (`FEATURE_SAP_SYNC=false`, etc.).
- **Secrets**: stored in the host's secret manager or a protected `.env` (never committed; see repo ignore rules). Rotation supported. **No secret ever printed, logged, or committed.**
- **Business-policy config** (SLA, SSI matrix, thresholds) lives in the **database** (editable in Admin), *not* env — so non-engineers change rules safely with audit.

## 5. Logging, monitoring, backups
| Concern | Approach |
|---------|----------|
| **App logs** | structured JSON logs (request id, user, scope, latency); no PII/secrets in logs; log levels per env |
| **Error tracking** | an error-monitoring service (e.g., Sentry-class) in staging/prod |
| **Uptime/health** | `/health` + `/ready` endpoints; external uptime check; basic metrics (req rate, error rate, latency) |
| **DB backups** | managed automated snapshots **or** scheduled `pg_dump`; retention + periodic **restore test**; PITR if managed |
| **File backups** | storage provider replication (object store) or disk backup (local) |
| **Audit** | audit log is a first-class dataset — backed up with the DB, long retention ([06](06-security-and-audit-architecture.md)) |
| **Alerting** | on error-rate spikes, downtime, failed backups, SLA-breach jobs |

## 6. Release & data lifecycle
- **CI** (lint, test, build) on push; manual promote to staging → prod.
- **DB migrations** via Prisma Migrate (schema authored in Prompt 3); migrations run as a gated deploy step with backup-before-migrate.
- **Zero-ish-downtime**: backward-compatible migrations; stateless API allows rolling restart.
- **Seeding**: default roles/permissions + policy defaults seeded on first deploy (configurable thereafter).

## 7. Cost posture
Start on **one small VPS (or small managed trio: web + api + managed Postgres)** + object storage; scale vertically first, then horizontally as above. Avoid paying for Kubernetes/Redis/queues before there is load that needs them.

## 8. Deployment decisions
Hosting choice (self-managed VPS vs managed) — owner preference; managed-Postgres vs self-hosted (recommend managed for backups/PITR); FE host choice. Captured as open items in [09](09-architecture-decisions-and-open-items.md).
