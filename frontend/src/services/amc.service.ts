import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';

export interface AmcPlan {
  id: string;
  code?: string | null;
  name: string;
  durationMonths?: number | null;
  price?: string | null;
  divisionId?: string | null;
  isActive?: boolean;
}

export type AmcContractStatus = 'ACTIVE' | 'EXPIRING' | 'EXPIRED' | 'RENEWED' | 'LAPSED' | 'CANCELLED';
export type AmcPaymentStatus = 'PENDING' | 'PARTIAL' | 'COMPLETED' | 'FAILED';

export interface AmcContract {
  id: string;
  contractNo: string;
  status: AmcContractStatus;
  paymentStatus: AmcPaymentStatus;
  customerId: string;
  amcPlanId: string;
  branchId?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  price?: string | null;
  customer?: { id: string; customerCode: string; fullName: string } | null;
  plan?: AmcPlan | null;
  amcPlan?: AmcPlan | null;
}

export interface AmcContractDetail extends AmcContract {
  products?: Array<{ id: string; productModelId?: string | null; serialNumber?: string | null; coverageNote?: string | null }>;
}

export interface AmcEligibility {
  eligible: boolean;
  asOf: string;
  contracts: Array<{
    id: string;
    contractNo: string;
    planName?: string;
    status: string;
    startDate: string;
    endDate: string;
    paymentStatus: string;
    coversAnyProduct: boolean;
  }>;
}

export type AmcContractListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  status?: AmcContractStatus;
  customerId?: string;
  branchId?: string;
}

export const amcService = {
  async plans(): Promise<AmcPlan[]> {
    return pluckArray<AmcPlan>(await api.get('/amc/plans'), 'plans');
  },
  listContracts(params?: AmcContractListParams): Promise<Paginated<AmcContract>> {
    return api.list<AmcContract>('/amc/contracts', params);
  },
  getContract(id: string): Promise<AmcContractDetail> {
    return api.get<AmcContractDetail>(`/amc/contracts/${id}`);
  },
  /** Upcoming-expiry list within a window (days). */
  listExpiring(params?: { days?: number; page?: number; pageSize?: number }): Promise<Paginated<AmcContract>> {
    return api.list<AmcContract>('/amc/contracts/expiring', params);
  },
  /** Service-eligibility check: is there active AMC coverage for this customer/product? */
  checkEligibility(params: { customerId: string; productModelId?: string; at?: string }): Promise<AmcEligibility> {
    return api.get<AmcEligibility>('/amc/eligibility', { query: params });
  },
  sellContract(input: Record<string, unknown>): Promise<AmcContract> {
    return api.post<AmcContract>('/amc/contracts', input);
  },
  transitionContract(id: string, body: { toStatus: string; note?: string }) {
    return api.post(`/amc/contracts/${id}/transition`, body);
  },
  payContract(id: string, body: Record<string, unknown>) {
    return api.post(`/amc/contracts/${id}/payment`, body);
  },
  renewContract(id: string, body: Record<string, unknown>) {
    return api.post(`/amc/contracts/${id}/renew`, body);
  },
  // Leads & orders (create/act only — the backend exposes no list GET for these)
  createLead(input: Record<string, unknown>) {
    return api.post('/amc/leads', input);
  },
  setLeadStatus(leadId: string, body: { status: string; note?: string }) {
    return api.post(`/amc/leads/${leadId}/status`, body);
  },
  createOrder(input: Record<string, unknown>) {
    return api.post('/amc/orders', input);
  },
  transitionOrder(orderId: string, body: { toStatus: string }) {
    return api.post(`/amc/orders/${orderId}/transition`, body);
  },
  orderPayment(orderId: string, body: Record<string, unknown>) {
    return api.post(`/amc/orders/${orderId}/payment`, body);
  },
};
