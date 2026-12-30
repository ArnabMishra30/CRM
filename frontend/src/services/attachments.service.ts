import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import { ApiError } from '@/lib/api-error';
import { tokenStore } from '@/lib/token-store';
import { PUBLIC_API_BASE_URL } from '@/lib/env';
import type { ApiEnvelope } from '@/types/api';

/**
 * Evidence attachments (backend `/attachments`). Uploads are multipart, so they
 * bypass the JSON api-client and post FormData directly with the bearer token.
 * The private storage key is never exposed; bytes are fetched from an
 * authenticated content endpoint and shown via an object URL.
 */

export type AttachmentEntity = 'COMPLAINT' | 'VISIT' | 'JOB_REPORT' | 'QUOTATION' | 'SALE';

export interface Attachment {
  id: string;
  entityType: AttachmentEntity;
  entityId: string;
  category?: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksum?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  capturedAt?: string | null;
  uploadedByUserId?: string | null;
  createdAt: string;
  /** Absolute API path (/api/v1/attachments/:id/content) — fetch with a token. */
  contentUrl: string;
}

export interface UploadEvidenceInput {
  entityType: AttachmentEntity;
  entityId: string;
  file: File;
  category?: string;
  asProof?: boolean;
  latitude?: number;
  longitude?: number;
  capturedAt?: string;
}

export const attachmentsService = {
  async list(entityType: AttachmentEntity, entityId: string): Promise<Attachment[]> {
    return pluckArray<Attachment>(
      await api.get('/attachments', { query: { entityType, entityId } }),
      'attachments',
    );
  },

  async upload(input: UploadEvidenceInput): Promise<Attachment> {
    const fd = new FormData();
    fd.append('entityType', input.entityType);
    fd.append('entityId', input.entityId);
    if (input.category) fd.append('category', input.category);
    if (input.asProof != null) fd.append('asProof', input.asProof ? 'true' : 'false');
    if (input.latitude != null) fd.append('latitude', String(input.latitude));
    if (input.longitude != null) fd.append('longitude', String(input.longitude));
    if (input.capturedAt) fd.append('capturedAt', input.capturedAt);
    fd.append('file', input.file, input.file.name);

    const token = tokenStore.get();
    let res: Response;
    try {
      res = await fetch(`${PUBLIC_API_BASE_URL}/attachments`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
        credentials: 'omit',
      });
    } catch {
      throw new ApiError({ code: 'NETWORK_ERROR', message: 'Unable to reach the server. Check your connection and try again.', status: 0 });
    }

    let json: ApiEnvelope<Attachment> | null = null;
    try { json = (await res.json()) as ApiEnvelope<Attachment>; } catch { json = null; }
    if (json && json.success === true) return json.data;

    const code = json && json.success === false ? json.error.code : res.status === 401 ? 'UNAUTHENTICATED' : 'INTERNAL_ERROR';
    const message = json && json.success === false ? json.error.message : `Upload failed (${res.status}).`;
    throw new ApiError({ code, message, status: res.status });
  },

  /** Fetch private bytes with the bearer token and return an object URL to render. */
  async fetchBlobUrl(id: string): Promise<string> {
    const token = tokenStore.get();
    const res = await fetch(`${PUBLIC_API_BASE_URL}/attachments/${id}/content`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'omit',
    });
    if (!res.ok) throw new ApiError({ code: 'NOT_FOUND', message: `Could not load file (${res.status}).`, status: res.status });
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  isImage(a: Pick<Attachment, 'mimeType'>): boolean {
    return typeof a.mimeType === 'string' && a.mimeType.startsWith('image/');
  },
};

export default attachmentsService;
