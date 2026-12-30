'use client';

import { useState } from 'react';
import { FileText, Download } from 'lucide-react';
import { Button, useToast } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { documentsService, DOCUMENT_PERMISSION, type DocumentType } from '@/services/documents.service';
import { ApiError } from '@/lib/api-error';

export interface DocumentButtonProps {
  type: DocumentType;
  id: string;
  /** Button label (preview action). Defaults to "PDF". */
  label?: string;
  /** Download filename. */
  filename?: string;
  size?: 'sm' | 'md';
  variant?: 'secondary' | 'ghost';
  /** Hide the separate download button (preview only). */
  previewOnly?: boolean;
}

/**
 * Preview / download a server-generated PDF. Self-hides when the user lacks the
 * document's permission (the backend remains the real authorization boundary).
 */
export function DocumentButton({ type, id, label = 'PDF', filename, size = 'sm', variant = 'secondary', previewOnly = false }: DocumentButtonProps) {
  const { can } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState<null | 'preview' | 'download'>(null);

  if (!can(DOCUMENT_PERMISSION[type])) return null;

  const fail = (err: unknown) => {
    const msg = err instanceof ApiError ? err.message : 'Could not generate the document.';
    toast.error('Document failed', msg);
  };

  const preview = async () => {
    setBusy('preview');
    try {
      await documentsService.preview(type, id);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    setBusy('download');
    try {
      await documentsService.download(type, id, filename);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="inline-flex items-center gap-1">
      <Button type="button" variant={variant} size={size} leftIcon={FileText} onClick={preview} loading={busy === 'preview'} disabled={busy !== null}>
        {label}
      </Button>
      {!previewOnly && (
        <Button type="button" variant="ghost" size={size} leftIcon={Download} onClick={download} loading={busy === 'download'} disabled={busy !== null} aria-label={`Download ${label}`}>
          <span className="sr-only">Download</span>
        </Button>
      )}
    </div>
  );
}

export default DocumentButton;
