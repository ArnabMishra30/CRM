import { api } from '@/lib/api-client';

/**
 * Catalogue client — the simple price list a technician shows the customer.
 * Prices come fully computed from the server (original → discount → selling),
 * using the same engine the bill uses, so what's shown is what's charged.
 */

export interface CatalogItem {
  kind: 'PRODUCT' | 'SPARE_PART';
  id: string;
  name: string;
  code: string;
  imageUrl: string | null;
  originalPrice: number;
  discountType: 'NONE' | 'FIXED' | 'PERCENT';
  discountValue: number;
  unitDiscount: number;
  sellingPrice: number;
  taxRatePct: number;
  gstInclusive: boolean;
}

export const catalogService = {
  list(params?: { search?: string; kind?: 'PRODUCT' | 'SPARE_PART' }) {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.kind) q.set('kind', params.kind);
    const qs = q.toString();
    return api.get<{ items: CatalogItem[] }>(`/catalog${qs ? `?${qs}` : ''}`);
  },
};

export default catalogService;
