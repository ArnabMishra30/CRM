/**
 * Document service: fetches server-generated PDFs (RBAC + record-scope enforced
 * by the backend) and either previews them inline (new tab) or saves them. The
 * private document bytes are fetched with the Bearer token via api.blob — the
 * backend endpoint is never a public URL.
 */
import { api } from '@/lib/api-client';

export type DocumentType =
  | 'complaint-acknowledgement'
  | 'job-sheet'
  | 'visit-report'
  | 'challan'
  | 'gate-pass'
  | 'purchase-order'
  | 'amc-certificate'
  | 'claim-summary'
  | 'proforma-invoice'
  | 'tax-invoice'
  | 'credit-note'
  | 'sale-invoice'
  | 'salary-slip';

/** Backend permission required to generate each document type (for UI gating). */
export const DOCUMENT_PERMISSION: Record<DocumentType, string> = {
  'complaint-acknowledgement': 'complaint:read',
  'job-sheet': 'complaint:read',
  'visit-report': 'complaint:read',
  challan: 'inventory:read',
  'gate-pass': 'inventory:read',
  'purchase-order': 'inventory:read',
  'amc-certificate': 'amc:read',
  'claim-summary': 'claim:read',
  'proforma-invoice': 'finance:read',
  'tax-invoice': 'finance:read',
  'credit-note': 'finance:read',
  'sale-invoice': 'sales:read',
  'salary-slip': 'commission:read',
};

const pathFor = (type: DocumentType, id: string) => `/documents/${type}/${encodeURIComponent(id)}`;

export const documentsService = {
  /** Open the PDF inline in a new tab for preview. */
  async preview(type: DocumentType, id: string): Promise<void> {
    const blob = await api.blob(pathFor(type, id));
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    // Revoke after a delay so the new tab has time to load the object URL.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  /** Save the PDF as an attachment download. */
  download(type: DocumentType, id: string, filename?: string): Promise<void> {
    return api.download(pathFor(type, id), { download: '1' }, filename ?? `${type}-${id}.pdf`);
  },
  /**
   * Share the PDF via the device share sheet (WhatsApp, email, …) when the
   * browser supports sharing files (mobile); otherwise fall back to a download.
   * Returns true if it was shared, false if it fell back to a download.
   */
  async share(type: DocumentType, id: string, filename?: string): Promise<boolean> {
    const name = filename ?? `${type}-${id}.pdf`;
    const blob = await api.blob(pathFor(type, id), { download: '1' });
    const file = new File([blob], name, { type: 'application/pdf' });
    const nav = navigator as Navigator & { canShare?: (d?: unknown) => boolean };
    if (typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name } as ShareData);
        return true;
      } catch (err) {
        // User dismissed the share sheet — not an error worth surfacing.
        if (err instanceof DOMException && err.name === 'AbortError') return false;
        // Any other failure falls through to a download below.
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return false;
  },
};

export default documentsService;
