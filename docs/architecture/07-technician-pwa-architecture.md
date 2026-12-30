# 07 — Technician PWA Architecture

> Mobile-first **Progressive Web App** inside the same Next.js frontend. No native app. Same backend/API, scoped to "assigned-to-me".

## 1. Why a PWA (not native)
- Installable (home-screen), push-capable, offline-aware — without app-store overhead.
- One codebase/design system with the web app; faster iteration; owner explicitly chose PWA (D-27: this **is** the technician app, nothing legacy to integrate).
- Delivered via Next.js: `manifest.json`, a **service worker**, HTTPS, responsive mobile-first layout.

## 2. Navigation & screens (technician experience)
| Screen | Purpose |
|--------|---------|
| **Today / My Work** | today's assignments, SLA countdowns, overdue flags |
| **Assignment detail** | customer (scoped), product/serial, warranty/AMC, defect, **Accept / Reject(+reason)** |
| **Schedule / route** | scheduled visits; mark en-route |
| **Visit** | **GPS check-in**, diagnosis, **parts request/consume**, work notes, **GPS check-out** |
| **Proof capture** | **customer OTP** entry and/or **geotagged photo** and/or **sign-off** |
| **Job report** | findings, parts used, photos, solution → submit for verification |
| **My stock** | parts currently issued to me (RGP/NRGP), returns |
| **Performance / history** | my past jobs, delays, standing (read-only) |
| **Profile / attendance** | mark attendance (affects eligibility), status |

Navigation is a simple bottom-tab mobile pattern; only technician-permitted actions render.

## 3. Assignment workflow (in PWA)
```mermaid
flowchart TD
    N["Push: new assignment"] --> V["View assignment"]
    V --> D{"Accept or Reject?"}
    D -->|Reject + reason| X["Back to Manager/Ops → reassign"]
    D -->|Accept| S["Scheduled (SLA clock visible)"]
    S --> ER["Mark en-route"] --> VISIT
    S -. delay .-> DR["Enter mandatory delay reason → alert"]
```
- Accept/reject with mandatory reject reason (🧩 D-08); no-response window → auto-reassign server-side.
- SLA countdown + pre-breach/breach alerts surfaced on-device.

## 4. Visit workflow & proof
```mermaid
flowchart TD
    CI["GPS check-in<br/>(coords+time+device)"] --> DIAG["Diagnose"]
    DIAG --> P{"Parts?"}
    P -->|have| USE["Consume part"]
    P -->|need| REQ["Request part → approval → issue"]
    USE --> WORK["Do work / or replacement"]
    REQ --> WORK
    WORK --> PROOF["Capture proof:<br/>OTP and/or photo and/or sign-off"]
    PROOF --> CO["GPS check-out"]
    CO --> JR["Job report + photos → submit"]
    JR --> MV["Manager verification (server)"]
```
- **GPS is not sole proof** — must pair with OTP/photo/sign-off (🧩 D-11); exceptions need a reason + Manager review ([06](06-security-and-audit-architecture.md)).
- **OTP**: server issues a short-TTL code to the customer (SMS/WhatsApp); technician enters it; validated server-side.
- A complaint can have **multiple visits**; each visit is its own record with its own proof.

## 5. Job reports & evidence
- Structured report (findings, parts used, solution) + photos/service evidence.
- Uploads go through `StoragePort` with scope-tagged metadata; submission moves the complaint to **Completed (pending verification)**.
- Manager verifies/rejects server-side; rejection returns actionable feedback to the technician's device.

## 6. Offline behaviour & synchronization
Field work has patchy connectivity. Strategy = **offline-tolerant capture, online-required confirmation**.

| Capability | Offline? | Notes |
|-----------|----------|-------|
| View cached assignments/details | ✅ | cached on last sync |
| GPS check-in/out capture | ✅ (queued) | coords+timestamps stored locally, synced later |
| Photo / notes / job report draft | ✅ (queued) | stored in IndexedDB, uploaded on reconnect |
| **Customer OTP validation** | ❌ | needs server; use **photo/sign-off** fallback offline, OTP when back online (D-11) |
| Accept/reject, parts approval, verification | ❌ | require server; queued intents reconciled on reconnect |
| Claims/finance | ❌ | not a technician function |

**Sync model:** a local **outbox queue** (IndexedDB) of captured actions with client timestamps; on reconnect the service worker replays them to the API, which treats server time as authoritative and resolves conflicts (e.g., reassigned-while-offline → reject the stale action with a clear message). Keep offline scope **minimal and safe** — never let offline create financial or cross-record effects.

## 7. PWA technical notes
- `manifest.json` (name, icons, theme, display=standalone), service worker (app-shell cache + runtime cache + background sync where supported).
- Push notifications for assignments/alerts (with permission); SMS fallback when push unavailable.
- Mobile-first components (large tap targets, camera/geolocation APIs, minimal data entry).
- Performance budget: small bundles, lazy-load non-today screens; works on low-end Android.
- Security: same auth; tokens in memory + httpOnly refresh cookie; wipe local queue on logout; device-loss → server token revocation.

## 8. Explicitly out of scope
Native apps; continuous background GPS tracking; offline financial actions; offline RBAC changes.
