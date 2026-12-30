import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';

/**
 * Product Master — finished sellable products (chimney, hob, water heater …),
 * distinct from the spare-parts master. Backed by the ProductModel table with a
 * `sellable` flag plus pricing guard-rails (MRP, list price, minimum selling
 * price, maximum discount %) and a GST tax-config link. Compatible spare parts
 * are the model's BOM entries. Paths/params match backend product.routes.js.
 */
export interface CompatiblePart {
  id: string; // bom id
  sparePartId: string;
  quantity: number;
  isActive?: boolean;
  sparePart?: { id: string; partCode: string; name: string; isDiscontinued?: boolean } | null;
}

export interface Product {
  id: string;
  code: string;
  name: string;
  materialCode?: string | null;
  description?: string | null;
  categoryId?: string | null;
  divisionId?: string | null;
  brandId?: string | null;
  companyCodeId?: string | null;
  sellable: boolean;
  mrp?: string | null;
  listPrice?: string | null;
  minSellingPrice?: string | null;
  maxDiscountPct?: string | null;
  offerDiscountType?: 'NONE' | 'FIXED' | 'PERCENT' | null;
  offerDiscountValue?: string | null;
  gstRatePct?: string | null;
  priceGstInclusive?: boolean | null;
  gstTaxConfigId?: string | null;
  isActive: boolean;
  isDiscontinued: boolean;
  category?: { id: string; name: string } | null;
  brand?: { id: string; name: string } | null;
  division?: { id: string; name: string } | null;
  boms?: CompatiblePart[];
  warrantyPolicies?: { id: string; name: string; months?: number | null }[];
}

export type ProductListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  categoryId?: string;
  brandId?: string;
  sellableOnly?: boolean;
  includeDiscontinued?: boolean;
};

export interface ProductInput {
  code?: string;
  name?: string;
  materialCode?: string;
  description?: string;
  categoryId?: string;
  divisionId?: string;
  brandId?: string;
  companyCodeId?: string;
  sellable?: boolean;
  mrp?: string | number;
  listPrice?: string | number;
  minSellingPrice?: string | number;
  maxDiscountPct?: string | number;
  offerDiscountType?: 'NONE' | 'FIXED' | 'PERCENT';
  offerDiscountValue?: string | number;
  gstRatePct?: string | number | null;
  priceGstInclusive?: boolean;
  gstTaxConfigId?: string;
  isActive?: boolean;
}

export const productsService = {
  list(params?: ProductListParams): Promise<Paginated<Product>> {
    return api.list<Product>('/products', params);
  },
  get(id: string) {
    return api.get<Product>(`/products/${id}`);
  },
  create(input: ProductInput) {
    return api.post<Product>('/products', input);
  },
  update(id: string, input: ProductInput) {
    return api.patch<Product>(`/products/${id}`, input);
  },
  discontinue(id: string) {
    return api.post<Product>(`/products/${id}/discontinue`, {});
  },
  restore(id: string) {
    return api.post<Product>(`/products/${id}/restore`, {});
  },
  addPart(id: string, input: { sparePartId: string; quantity?: number }) {
    return api.post<CompatiblePart>(`/products/${id}/parts`, input);
  },
  removePart(id: string, bomId: string) {
    return api.del(`/products/${id}/parts/${bomId}`);
  },
};

export default productsService;
