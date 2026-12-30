import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';

/**
 * Purchase-order endpoints. Paths/params/bodies match backend
 * purchaseOrder.routes.js. Received/remaining quantities are derived from the
 * stock ledger by the service and attached to each line on detail reads.
 */
export type PoType = 'MSL' | 'REORDER' | 'MANUAL';
export type PoStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'RECEIVED' | 'CANCELLED';

export interface PurchaseOrderLine {
  id: string;
  sparePartId: string;
  quantity: number;
  note?: string | null;
  sparePart?: { id: string; partCode: string; name: string } | null;
  /** Attached on detail by the service. */
  receivedQuantity?: number;
  remainingQuantity?: number;
  fullyReceived?: boolean;
}

export interface PurchaseOrder {
  id: string;
  poNo: string;
  type: PoType;
  status: PoStatus;
  branchId?: string | null;
  locationId?: string | null;
  paymentTerm?: string | null;
  poDate?: string | null;
  createdAt?: string;
  location?: { id: string; code: string; name: string } | null;
  lines?: PurchaseOrderLine[];
}

export interface CreatePoInput {
  type?: PoType;
  branchId?: string;
  locationId: string;
  paymentTerm?: string;
  poDate?: string;
  lines: { sparePartId: string; quantity: number; note?: string }[];
}

export type PoListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  status?: PoStatus;
  type?: PoType;
  branchId?: string;
};

export const purchaseOrdersService = {
  list(params?: PoListParams): Promise<Paginated<PurchaseOrder>> {
    return api.list<PurchaseOrder>('/purchase-orders', params);
  },
  get(id: string): Promise<PurchaseOrder> {
    return api.get<PurchaseOrder>(`/purchase-orders/${id}`);
  },
  create(input: CreatePoInput): Promise<PurchaseOrder> {
    return api.post<PurchaseOrder>('/purchase-orders', input);
  },
  submit(id: string): Promise<PurchaseOrder> {
    return api.post<PurchaseOrder>(`/purchase-orders/${id}/submit`, {});
  },
  approve(id: string): Promise<PurchaseOrder> {
    return api.post<PurchaseOrder>(`/purchase-orders/${id}/approve`, {});
  },
  cancel(id: string, reason?: string): Promise<PurchaseOrder> {
    return api.post<PurchaseOrder>(`/purchase-orders/${id}/cancel`, { reason });
  },
  receive(id: string, lines: { sparePartId: string; quantity: number; condition?: 'FRESH' | 'FAULTY' }[]): Promise<PurchaseOrder> {
    return api.post<PurchaseOrder>(`/purchase-orders/${id}/receive`, { lines });
  },
};
