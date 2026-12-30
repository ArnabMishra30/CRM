# Integrations

> Written for: engineers wiring external systems and operating the outbox.

**Nothing in this build calls a live external system.** SMS, email and SAP are
stubbed. The backend never fabricates an external response: a stubbed call
throws `DEPENDENCY_UNAVAILABLE` (503) and the work is retried, never faked.

## Transactional outbox

There is no message broker (Redis/Kafka are prohibited). Side effects that must
survive a crash are written to the `OutboxEvent` table **inside the same
database transaction** as the business change (`events/outbox.js` →
`enqueue(tx, {...})`). A duplicate `dedupeKey` is swallowed (`P2002`), so
enqueueing is idempotent.

A background job (`jobs/scheduler.js`, interval `OUTBOX_POLL_INTERVAL_MS`) drains
pending events:

- Each event is routed by `eventType` through `integrations/dispatcher.js`.
- Success → marked `DISPATCHED`. An event is **never** marked dispatched unless
  its handler returned successfully.
- Failure → retry with backoff; the event stays pending. A handler that fails
  because a dependency is unavailable throws `DependencyUnavailableError`.
- Handlers must be **idempotent** — an event may be delivered more than once.

## Event types and status

| Event type | Status | Behaviour |
|---|---|---|
| `notification.inapp` | **Implemented** | Writes a `Notification` row (`IN_APP`). No external provider needed. |
| `notification.sms` | Stub | Throws `DEPENDENCY_UNAVAILABLE` — no SMS provider wired. |
| `notification.email` | Stub | Throws `DEPENDENCY_UNAVAILABLE` — no email provider wired. |
| `sap.inward.post` | Stub | Delegates to `sapClient`; throws because SAP is not live. |
| `sap.invoice.post` | Stub | Delegates to `sapClient`; throws because SAP is not live. |

An unknown `eventType` is a producer bug: it is logged loudly and fails (after
retries) rather than being silently dropped.

## SAP client (`integrations/sap/sapClient.js`)

A deliberate stub. `isLive()` returns `false` while `SAP_MODE=stub`, and every
method throws `DependencyUnavailableError`. It never returns a synthesized
document number, posting id, or status. Wiring SAP for real means:

1. Provision `SAP_BASE_URL`, `SAP_CLIENT_ID`, `SAP_CLIENT_SECRET`.
2. Set `SAP_MODE=live`.
3. Replace the throwing method bodies with real HTTP calls, keeping the same
   method signatures so the dispatcher and outbox are unchanged.
4. Keep every call idempotent (pass the SOMS document code as the external
   idempotency key) because the outbox may redeliver.

## Wiring a real notification provider

Implement the `notification.sms` / `notification.email` handler in
`dispatcher.js` (send via the provider SDK), leave the enqueue sites untouched,
and make the send idempotent on `dedupeKey`. Until then these channels stay
stubbed and the in-app channel carries user-facing notifications.

## Jobs

| Job | Trigger | Purpose |
|---|---|---|
| `outbox-drain` | every `OUTBOX_POLL_INTERVAL_MS` | dispatch pending outbox events |
| `sla-sweep` | interval | mark `slaBreached` complaints and auto-escalate as the `SYSTEM` actor |

Both are guarded against overlapping runs. All jobs stop on graceful shutdown.
Set `JOBS_ENABLED=false` to run an instance that serves HTTP only (e.g. behind a
load balancer where one instance owns the jobs).
