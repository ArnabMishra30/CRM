import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';

export interface SparePart {
  id: string;
  partCode: string;
  name: string;
  sapCode?: string | null;
  groupCode?: string | null;
  uom?: string | null;
  exFactoryPrice?: string | null;
  salePrice?: string | null;
  offerDiscountType?: 'NONE' | 'FIXED' | 'PERCENT' | null;
  offerDiscountValue?: string | null;
  gstRatePct?: string | null;
  priceGstInclusive?: boolean | null;
  hsnCode?: string | null;
  partCategory?: string | null;
  isActive?: boolean;
  isDiscontinued?: boolean;
  discontinuedNote?: string | null;
}

export interface StockBalance {
  id: string;
  sparePartId: string;
  inventoryLocationId: string;
  binId?: string | null;
  condition: string;
  quantity: number;
  reservedQuantity: number;
  version?: number;
  sparePart?: { id: string; partCode: string; name: string } | null;
  location?: { id: string; code: string; name: string } | null;
  inventoryLocation?: { id: string; code: string; name: string } | null;
}

export interface StockMovement {
  id: string;
  movementNo: string;
  type: string;
  sparePartId: string;
  quantity: number;
  condition?: string | null;
  fromLocationId?: string | null;
  toLocationId?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  note?: string | null;
  createdAt: string;
  sparePart?: { id: string; partCode: string; name: string } | null;
}

export type SparePartListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  search?: string;
  activeOnly?: boolean;
}

export type MovementListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  locationId?: string;
  sparePartId?: string;
  complaintId?: string;
  type?: string;
}

export interface InventoryLocation {
  id: string;
  code: string;
  name: string;
  type: string;
  branchId?: string | null;
  technicianId?: string | null;
}

export interface StockReconciliation {
  id: string;
  reconNo: string;
  locationId?: string | null;
  status: string;
  startedAt: string;
  closedAt?: string | null;
  note?: string | null;
  location?: { code: string; name: string; branchId?: string | null } | null;
  _count?: { lines: number };
}

export interface PartRequestRow {
  id: string;
  complaintId: string;
  sparePartId: string;
  quantity: number;
  status: string;
  createdAt: string;
  sparePart?: { partCode: string; name: string } | null;
  complaint?: { complaintNo: string; branchId?: string | null; status: string } | null;
}

export const inventoryService = {
  listParts(params?: SparePartListParams): Promise<Paginated<SparePart>> {
    return api.list<SparePart>('/inventory/parts', params);
  },
  createPart(input: Record<string, unknown>) {
    return api.post<SparePart>('/inventory/parts', input);
  },
  createLocation(input: Record<string, unknown>) {
    return api.post('/inventory/locations', input);
  },
  async balances(params?: { locationId?: string; sparePartId?: string }): Promise<StockBalance[]> {
    return pluckArray<StockBalance>(await api.get('/inventory/balances', { query: params }), 'balances');
  },
  movements(params?: MovementListParams): Promise<Paginated<StockMovement>> {
    return api.list<StockMovement>('/inventory/movements', params);
  },
  inward(input: Record<string, unknown>) {
    return api.post('/inventory/inward', input);
  },
  transfer(input: Record<string, unknown>) {
    return api.post('/inventory/transfer', input);
  },
  adjust(input: Record<string, unknown>) {
    return api.post('/inventory/adjust', input);
  },
  issueToTechnician(input: Record<string, unknown>) {
    return api.post('/inventory/issue-to-technician', input);
  },
  returnFromTechnician(input: Record<string, unknown>) {
    return api.post('/inventory/return-from-technician', input);
  },
  defectiveReceive(input: Record<string, unknown>) {
    return api.post('/inventory/defective-receive', input);
  },
  changeCondition(input: Record<string, unknown>) {
    return api.post('/inventory/change-condition', input);
  },
  consume(partRequestId: string, input: Record<string, unknown>) {
    return api.post(`/inventory/part-requests/${partRequestId}/consume`, input);
  },
  openReconciliation(input: { locationId: string; note?: string }) {
    return api.post<{ id: string }>('/inventory/reconciliations', input);
  },
  addCount(reconciliationId: string, input: Record<string, unknown>) {
    return api.post(`/inventory/reconciliations/${reconciliationId}/counts`, input);
  },
  closeReconciliation(reconciliationId: string) {
    return api.post(`/inventory/reconciliations/${reconciliationId}/close`, {});
  },
  async locations(params?: { type?: string; branchId?: string }): Promise<InventoryLocation[]> {
    return pluckArray<InventoryLocation>(await api.get('/inventory/locations', { query: params }), 'locations');
  },
  reconciliations(params?: { page?: number; pageSize?: number; status?: string; locationId?: string }): Promise<Paginated<StockReconciliation>> {
    return api.list<StockReconciliation>('/inventory/reconciliations', params);
  },
  partRequests(params?: { page?: number; pageSize?: number; status?: string; complaintId?: string }): Promise<Paginated<PartRequestRow>> {
    return api.list<PartRequestRow>('/inventory/part-requests', params);
  },
};
