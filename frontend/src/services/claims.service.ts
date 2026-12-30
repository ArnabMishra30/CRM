import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';

export type ClaimStatus =
  | 'ELIGIBLE'
  | 'SUBMITTED'
  | 'RESUBMITTED'
  | 'SSI_APPROVED'
  | 'SSI_REJECTED'
  | 'CLAIMED'
  | 'UNDER_REVIEW'
  | 'EXCLUDED';

export interface Claim {
  id: string;
  claimNo?: string | null;
  status: ClaimStatus;
  complaintId: string;
  branchId?: string | null;
  claimPeriodYear?: number | null;
  claimPeriodMonth?: number | null;
  appliedPayoutAmount?: string | null;
  proformaInvoiceId?: string | null;
  createdAt?: string;
  complaint?: { id: string; complaintNo: string } | null;
}

export interface ClaimDetail extends Claim {
  resubmitCount?: number;
  submittedAt?: string | null;
  statusHistory?: Array<{ id: string; fromStatus?: string | null; toStatus: string; note?: string | null; changedAt: string }>;
}

export type ClaimListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  status?: ClaimStatus;
  branchId?: string;
  year?: number;
  month?: number;
}

export interface TaxInvoice {
  id: string;
  invoiceNo?: string | null;
  status: string;
  subtotal?: string | null;
  taxAmount?: string | null;
  totalAmount?: string | null;
  invoiceDate?: string | null;
  billingEntityId?: string | null;
  proformaInvoiceId?: string | null;
  placeOfSupply?: string | null;
  interState?: boolean;
  createdAt?: string;
  /** Settlement summary attached by GET /claims/invoices/:id (reconciliation). */
  settlement?: {
    totalAmount: string;
    paidAmount: string;
    creditedAmount: string;
    outstandingAmount: string;
    status: 'SETTLED' | 'PARTIAL' | 'UNPAID';
  };
}

export interface ProformaInvoice {
  id: string;
  proformaNo?: string | null;
  status: string;
  branchId?: string | null;
  totalAmount?: string | null;
  claimPeriodYear?: number | null;
  claimPeriodMonth?: number | null;
  createdAt?: string;
  taxInvoices?: Array<{ id: string; invoiceNo?: string | null; status: string }>;
}

export type ProformaListParams = {
  page?: number;
  pageSize?: number;
  status?: string;
  branchId?: string;
};

export type InvoiceListParams = {
  page?: number;
  pageSize?: number;
  status?: string;
  branchId?: string;
};

export const claimsService = {
  list(params?: ClaimListParams): Promise<Paginated<Claim>> {
    return api.list<Claim>('/claims', params);
  },
  get(id: string): Promise<ClaimDetail> {
    return api.get<ClaimDetail>(`/claims/${id}`);
  },
  createEligible(complaintId: string): Promise<Claim> {
    return api.post<Claim>('/claims', { complaintId });
  },
  submit(id: string, body: { note?: string }) {
    return api.post(`/claims/${id}/submit`, body);
  },
  resubmit(id: string, body: { note?: string }) {
    return api.post(`/claims/${id}/resubmit`, body);
  },
  exclude(id: string, body: { reasonCodeId?: string; note?: string }) {
    return api.post(`/claims/${id}/exclude`, body);
  },
  ssiApprove(id: string, body: { note?: string }) {
    return api.post(`/claims/${id}/ssi-approve`, body);
  },
  ssiReject(id: string, body: { reasonCodeId?: string; note?: string }) {
    return api.post(`/claims/${id}/ssi-reject`, body);
  },
  markClaimed(id: string, body: { note?: string }) {
    return api.post(`/claims/${id}/mark-claimed`, body);
  },

  // Finance (proformas / tax invoices / credit notes / payments)
  listProformas(params?: ProformaListParams): Promise<Paginated<ProformaInvoice>> {
    return api.list<ProformaInvoice>('/claims/proformas', params);
  },
  getProforma(proformaInvoiceId: string): Promise<ProformaInvoice> {
    return api.get<ProformaInvoice>(`/claims/proformas/${proformaInvoiceId}`);
  },
  listInvoices(params?: InvoiceListParams): Promise<Paginated<TaxInvoice>> {
    return api.list<TaxInvoice>('/claims/invoices', params);
  },
  generateProforma(body: { branchId: string; year: number; month: number }) {
    return api.post<{ id: string }>('/claims/proformas', body);
  },
  issueInvoice(proformaInvoiceId: string, body: Record<string, unknown>) {
    return api.post<TaxInvoice>(`/claims/proformas/${proformaInvoiceId}/invoice`, body);
  },
  getInvoice(taxInvoiceId: string): Promise<TaxInvoice> {
    return api.get<TaxInvoice>(`/claims/invoices/${taxInvoiceId}`);
  },
  reviseInvoice(taxInvoiceId: string, body: Record<string, unknown>) {
    return api.post<TaxInvoice>(`/claims/invoices/${taxInvoiceId}/revise`, body);
  },
  addCreditNote(taxInvoiceId: string, body: Record<string, unknown>) {
    return api.post(`/claims/invoices/${taxInvoiceId}/credit-notes`, body);
  },
  addPayment(taxInvoiceId: string, body: Record<string, unknown>) {
    return api.post(`/claims/invoices/${taxInvoiceId}/payments`, body);
  },
};
