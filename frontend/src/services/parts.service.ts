import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';

/**
 * Parts master-data endpoints (global reference data): part master, model
 * master, BOM, alternate parts, discontinued flag, e-catalogue and the unified
 * catalogue search. Paths/params match backend parts.routes.js. BOM / alternate
 * / e-catalogue reads are wrapped collections; models + catalogue are bare
 * arrays with meta.pagination.
 */
export interface ProductModel {
  id: string;
  code: string;
  name: string;
  materialCode?: string | null;
  categoryId?: string | null;
  divisionId?: string | null;
  brandId?: string | null;
  freeInstall?: boolean;
  isActive?: boolean;
  category?: { id: string; name: string } | null;
  brand?: { id: string; name: string } | null;
  boms?: BomEntry[];
  eCatalogues?: ECatalogueDoc[];
}

export interface BomEntry {
  id: string;
  productModelId: string;
  sparePartId: string;
  quantity: number;
  isActive?: boolean;
  sparePart?: { id: string; partCode: string; name: string; isDiscontinued?: boolean } | null;
}

export interface AlternateEntry {
  id: string;
  mainPartId: string;
  alternatePartId: string;
  isActive?: boolean;
  note?: string | null;
  alternatePart?: { id: string; partCode: string; name: string; isDiscontinued?: boolean } | null;
  mainPart?: { id: string; partCode: string; name: string } | null;
}

export interface ECatalogueDoc {
  id: string;
  productModelId: string;
  title: string;
  attachmentId?: string | null;
  version?: string | null;
  isActive?: boolean;
}

export interface CatalogueItem {
  id: string;
  partCode: string;
  name: string;
  uom?: string | null;
  partCategory?: string | null;
  hsnCode?: string | null;
  isActive?: boolean;
  isDiscontinued?: boolean;
  discontinuedNote?: string | null;
  stockOnHand?: number;
  models?: { id: string; code: string; name: string }[];
  alternates?: { id: string; partCode: string; name: string }[];
}

export type ModelListParams = {
  page?: number; pageSize?: number; sortBy?: string; sortDir?: 'asc' | 'desc';
  search?: string; activeOnly?: boolean; categoryId?: string; brandId?: string;
};

export type CatalogueParams = {
  page?: number; pageSize?: number; search?: string; includeDiscontinued?: boolean;
};

export const partsService = {
  // Part master
  getPart(id: string) {
    return api.get<CatalogueItem>(`/parts/${id}`);
  },
  updatePart(id: string, input: Record<string, unknown>) {
    return api.patch<CatalogueItem>(`/parts/${id}`, input);
  },
  discontinuePart(id: string, note?: string) {
    return api.post<CatalogueItem>(`/parts/${id}/discontinue`, { note });
  },
  restorePart(id: string) {
    return api.post<CatalogueItem>(`/parts/${id}/restore`, {});
  },
  // Model master
  listModels(params?: ModelListParams): Promise<Paginated<ProductModel>> {
    return api.list<ProductModel>('/parts/models', params);
  },
  getModel(id: string) {
    return api.get<ProductModel>(`/parts/models/${id}`);
  },
  createModel(input: Record<string, unknown>) {
    return api.post<ProductModel>('/parts/models', input);
  },
  updateModel(id: string, input: Record<string, unknown>) {
    return api.patch<ProductModel>(`/parts/models/${id}`, input);
  },
  // BOM
  async listBom(modelId: string): Promise<BomEntry[]> {
    return pluckArray<BomEntry>(await api.get(`/parts/models/${modelId}/bom`), 'bom');
  },
  addBom(modelId: string, input: { sparePartId: string; quantity?: number }) {
    return api.post<BomEntry>(`/parts/models/${modelId}/bom`, input);
  },
  removeBom(bomId: string) {
    return api.del(`/parts/bom/${bomId}`);
  },
  // Alternates
  async listAlternates(partId: string): Promise<AlternateEntry[]> {
    return pluckArray<AlternateEntry>(await api.get(`/parts/${partId}/alternates`), 'alternates');
  },
  addAlternate(partId: string, input: { alternatePartId: string; note?: string }) {
    return api.post<AlternateEntry>(`/parts/${partId}/alternates`, input);
  },
  removeAlternate(altId: string) {
    return api.del(`/parts/alternates/${altId}`);
  },
  // E-catalogue
  async listEcatalogue(modelId: string): Promise<ECatalogueDoc[]> {
    return pluckArray<ECatalogueDoc>(await api.get(`/parts/models/${modelId}/ecatalogue`), 'documents');
  },
  addEcatalogue(modelId: string, input: { title: string; attachmentId?: string; version?: string }) {
    return api.post<ECatalogueDoc>(`/parts/models/${modelId}/ecatalogue`, input);
  },
  // Catalogue search
  catalogue(params?: CatalogueParams): Promise<Paginated<CatalogueItem>> {
    return api.list<CatalogueItem>('/parts/catalogue', params);
  },
};
