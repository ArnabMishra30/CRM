'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, UploadCloud, FileText, Image as ImageIcon, Download } from 'lucide-react';
import { Button, LoadingState, EmptyState, ErrorState, Badge } from '@/components/ui';
import { useMutation } from '@/hooks/useMutation';
import { useApiResource } from '@/hooks/useApiResource';
import { attachmentsService, type Attachment, type AttachmentEntity } from '@/services/attachments.service';
import { formatDateTime } from '@/lib/format';

function getPosition(): Promise<{ latitude: number; longitude: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  });
}

/**
 * Uploads a real photo/file to the backend `/attachments` endpoint (multipart).
 * The server validates MIME + size, generates the storage key, and (for a VISIT
 * PHOTO/SIGNATURE with asProof) records a PRIMARY proof. GPS, when captured, is
 * supporting metadata only — never conclusive proof on its own.
 */
export function EvidenceUploader({
  entityType,
  entityId,
  category = 'PHOTO',
  asProof = false,
  captureGps = false,
  label = 'Capture / upload photo',
  onUploaded,
}: {
  entityType: AttachmentEntity;
  entityId: string;
  category?: string;
  asProof?: boolean;
  captureGps?: boolean;
  label?: string;
  onUploaded?: (a: Attachment) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(f && f.type.startsWith('image/') ? URL.createObjectURL(f) : null);
  };

  const reset = () => {
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const upload = useMutation(
    async () => {
      let latitude: number | undefined;
      let longitude: number | undefined;
      if (captureGps) {
        const pos = await getPosition();
        if (pos) { latitude = pos.latitude; longitude = pos.longitude; }
      }
      return attachmentsService.upload({
        entityType,
        entityId,
        file: file as File,
        category,
        asProof,
        latitude,
        longitude,
        capturedAt: new Date().toISOString(),
      });
    },
    {
      successMessage: 'Evidence uploaded',
      onSuccess: (a) => { reset(); onUploaded?.(a); },
    },
  );

  return (
    <div className="flex flex-col gap-2">
      <label className="focus-ring inline-flex cursor-pointer items-center justify-center gap-2 rounded-md bg-surface px-4 py-2.5 text-base font-medium text-ink shadow-neu-sm hover:text-primary active:shadow-neu-pressed">
        <Camera className="h-5 w-5" aria-hidden />
        {file ? 'Choose a different file' : label}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          capture="environment"
          className="hidden"
          onChange={onPick}
        />
      </label>
      {/* eslint-disable-next-line @next/next/no-img-element -- object URL from an authenticated blob; next/image cannot optimize blob: URLs */}
      {preview && <img src={preview} alt="Selected preview" className="max-h-56 w-full rounded-md object-cover" />}
      {file && !preview && (
        <div className="flex items-center gap-2 rounded-md bg-surface-sunken px-3 py-2 text-sm text-ink">
          <FileText className="h-4 w-4 text-ink-muted" aria-hidden /> {file.name}
        </div>
      )}
      {file && (
        <Button fullWidth leftIcon={UploadCloud} loading={upload.loading} onClick={() => upload.run()}>
          Upload evidence
        </Button>
      )}
      <p className="text-xs text-ink-subtle">
        Images and PDFs up to the configured size limit. {captureGps ? 'Current GPS is attached as supporting metadata.' : ''}
      </p>
    </div>
  );
}

/** Thumbnail that fetches private bytes with the bearer token via an object URL. */
function EvidenceThumb({ att }: { att: Attachment }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const isImage = attachmentsService.isImage(att);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    if (isImage) {
      attachmentsService
        .fetchBlobUrl(att.id)
        .then((u) => { if (active) { created = u; setUrl(u); } else URL.revokeObjectURL(u); })
        .catch(() => { if (active) setFailed(true); });
    }
    return () => { active = false; if (created) URL.revokeObjectURL(created); };
  }, [att.id, isImage]);

  const openFile = async () => {
    try {
      const u = await attachmentsService.fetchBlobUrl(att.id);
      window.open(u, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(u), 60_000);
    } catch { /* ignored — toast not needed for a preview open */ }
  };

  return (
    <button
      type="button"
      onClick={openFile}
      className="focus-ring group flex flex-col overflow-hidden rounded-md bg-surface-sunken text-left shadow-neu-sm"
      title={att.fileName}
    >
      <div className="flex h-28 w-full items-center justify-center bg-surface-sunken">
        {isImage && url ? (
          // eslint-disable-next-line @next/next/no-img-element -- object URL from an authenticated blob; next/image cannot optimize blob: URLs
          <img src={url} alt={att.fileName} className="h-full w-full object-cover" />
        ) : isImage && !failed ? (
          <ImageIcon className="h-6 w-6 text-ink-subtle" aria-hidden />
        ) : (
          <FileText className="h-7 w-7 text-ink-subtle" aria-hidden />
        )}
      </div>
      <div className="flex items-center justify-between gap-1 px-2 py-1.5">
        <span className="min-w-0 truncate text-xs text-ink">{att.fileName}</span>
        <Download className="h-3.5 w-3.5 shrink-0 text-ink-subtle group-hover:text-primary" aria-hidden />
      </div>
    </button>
  );
}

/** Grid of uploaded evidence for an entity. Read-only; bytes fetched on demand. */
export function EvidenceGallery({
  entityType,
  entityId,
  reloadKey,
  emptyLabel = 'No evidence uploaded yet.',
}: {
  entityType: AttachmentEntity;
  entityId: string;
  reloadKey?: number;
  emptyLabel?: string;
}) {
  const res = useApiResource(() => attachmentsService.list(entityType, entityId), [entityType, entityId, reloadKey]);
  const rows = res.data ?? [];

  if (res.loading && rows.length === 0) return <LoadingState label="Loading evidence…" />;
  if (res.error) return <ErrorState description={res.error.message} onRetry={res.reload} />;
  if (rows.length === 0) return <EmptyState title="No evidence" description={emptyLabel} icon={ImageIcon} />;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {rows.map((a) => (
          <EvidenceThumb key={a.id} att={a} />
        ))}
      </div>
      <p className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
        {rows.slice(0, 1).map((a) => (
          <Badge key={a.id} tone="neutral">{rows.length} file{rows.length === 1 ? '' : 's'}</Badge>
        ))}
        Uploaded {rows[0]?.createdAt ? formatDateTime(rows[0].createdAt) : ''} (most recent).
      </p>
    </div>
  );
}
