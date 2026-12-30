import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';

/**
 * Gate-pass (challan) endpoints — RGP (returnable) and NRGP (non-returnable).
 * Paths/params/bodies match backend challan.routes.js exactly. List is a bare
 * array + meta.pagination (api.list); outstanding-rgp is a wrapped collection.
 */
export type ChallanType = 'DEFECTIVE_OUT' | 'ISSUE' | 'TRANSFER' | 'RETURN';
export type ChallanMode = 'RGP' | 'NRGP' | 'NONE';
export type ChallanStatus = 'DRAFT' | 'PENDING_DISPATCH' | 'DISPATCHED' | 'RECEIVED' | 'SETTLED';

export interface ChallanLine {
  id: string;
  sparePartId: string;
  quantity: number;
  condition?: string | null;
  note?: string | null;
  sparePart?: { id: string; partCode: string; name: string } | null;
}

export interface Challan {
  id: string;
  challanNo: string;
  type: ChallanType;
  mode: ChallanMode;
  status: ChallanStatus;
  fromLocationId: string;
  toLocationId: string;
  dispatchedAt?: string | null;
  receivedAt?: string | null;
  courierName?: string | null;
  lrNo?: string | null;
  transporter?: string | null;
  settled?: boolean;
  createdAt?: string;
  fromLocation?: { id: string; code: string; name: string; branchId?: string | null } | null;
  toLocation?: { id: string; code: string; name: string } | null;
  lines?: ChallanLine[];
  /** Service-decorated RGP fields. */
  outstanding?: number;
  overdue?: boolean;
  expectedReturnBy?: string | null;
}

export interface CreateChallanInput {
  type: ChallanType;
  mode?: ChallanMode;
  fromLocationId: string;
  toLocationId: string;
  courierName?: string;
  lrNo?: string;
  transporter?: string;
  lines: { sparePartId: string; quantity: number; condition?: 'FRESH' | 'FAULTY'; note?: string }[];
}

export type ChallanListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  status?: ChallanStatus;
  type?: ChallanType;
  mode?: ChallanMode;
  fromLocationId?: string;
};

export const challansService = {
  list(params?: ChallanListParams): Promise<Paginated<Challan>> {
    return api.list<Challan>('/challans', params);
  },
  get(id: string): Promise<Challan> {
    return api.get<Challan>(`/challans/${id}`);
  },
  async outstandingRgp(): Promise<Challan[]> {
    return pluckArray<Challan>(await api.get('/challans/outstanding-rgp'), 'challans');
  },
  create(input: CreateChallanInput): Promise<Challan> {
    return api.post<Challan>('/challans', input);
  },
  dispatch(id: string): Promise<Challan> {
    return api.post<Challan>(`/challans/${id}/dispatch`, {});
  },
  receive(id: string): Promise<Challan> {
    return api.post<Challan>(`/challans/${id}/receive`, {});
  },
  settle(id: string): Promise<Challan> {
    return api.post<Challan>(`/challans/${id}/settle`, {});
  },
};
