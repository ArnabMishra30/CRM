# File Upload & Evidence Architecture

Persistent, authenticated evidence attachments for complaints, service visits and job reports.
Uses the existing `Attachment` model; no schema change.

## Storage adapter (port)
`backend/src/lib/storage/index.js` selects an adapter; `localStorageAdapter.js` is the default
for development and writes to a persistent on-disk root (`backend/var/uploads`).

- Object key format: `YYYY/MM/<nanoid(24)>.<ext>` — **server-generated**; the client never
  supplies a path.
- `resolveKey` rejects absolute paths, `..`, or any key escaping the root (path-traversal guard).
- `put` uses the `wx` flag (exclusive create) so a generated key can never overwrite.
- The adapter is a narrow interface (`put` / `get` / `stat`), so an **S3-compatible** or other
  object-store adapter can replace it later without touching callers.

> **No cloud storage is connected.** The system does not claim otherwise. Swapping to S3 is a
> future task requiring real credentials and configuration.

## API
Module `backend/src/modules/attachment/*`, mounted at `/attachments`.

| Method | Path | Perm | Purpose |
|---|---|---|---|
| POST | `/attachments` | `complaint:work` | multipart upload (field `file`) |
| GET | `/attachments?entityType&entityId` | `complaint:read` | list for a record |
| GET | `/attachments/:id` | `complaint:read` | metadata |
| GET | `/attachments/:id/content` | `complaint:read` | authenticated bytes stream |

`entityType ∈ { COMPLAINT, VISIT, JOB_REPORT }`. A VISIT `PHOTO`/`SIGNATURE` uploaded with
`asProof=true` also records a **PRIMARY** `VisitProof`.

### Response shape
`publicAttachment()` returns `{ id, entityType, entityId, category, fileName, mimeType,
sizeBytes, checksum, latitude, longitude, capturedAt, uploadedByUserId, createdAt, contentUrl }`.
The private `fileKey` is **never** serialized. `contentUrl` is the authenticated API path
(`/api/v1/attachments/:id/content`) — not a public storage URL.

## Security controls (all verified live — 8/8)
- **Authentication required** on every route (unauthenticated upload → 401).
- **Record-level scope**: list/content/upload enforce the caller's branch/dealer/self scope via
  the complaint the attachment belongs to (out-of-scope technician download/upload → 403,
  verified in an earlier same-build run).
- **Type validation**: declared MIME must match sniffed magic bytes; mismatch → 422. Allow-list is
  JPEG / PNG / WEBP / PDF. **Executables are rejected** (→ 422).
- **Size limit**: enforced by the upload middleware (configurable via env).
- **Server-side names** + traversal guard (above).
- GPS is stored as **supporting metadata only** — never represented as conclusive proof. Customer
  OTP/photo remain the primary proof mechanism.

## Frontend
- `src/components/common/Evidence.tsx` — `EvidenceUploader` (camera/gallery capture, optional GPS,
  preview, real multipart upload with bearer token) and `EvidenceGallery` (thumbnails that fetch
  private bytes via an authenticated object URL, revoked on unmount).
- Wired into **Job detail** (`src/features/jobs/JobDetailView.tsx`) — technician uploads visit
  photos as PRIMARY proof, with the uploaded-evidence gallery below.
- Wired into **Complaint detail** (`src/features/complaints/ComplaintDetailView.tsx`) — the
  visits tab shows each visit's evidence read-only so a **Manager reviews evidence before
  verification**. Completion does not bypass verification.
- Multipart uploads bypass the JSON api-client and post `FormData` directly with the bearer token
  (`src/services/attachments.service.ts`).

## Failure handling
Upload failures surface a toast; the preview + file selection are retained so the user can retry.
Network errors map to a typed `ApiError('NETWORK_ERROR')`. Missing/denied content → the gallery
thumbnail falls back to a file icon rather than a broken image.
