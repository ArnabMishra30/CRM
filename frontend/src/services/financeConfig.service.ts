import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';

/**
 * Financial-configuration admin (backend `/finance-config/*`). Gated by
 * finance:config:read / :write / :activate (held by manager via finance:* and
 * admin via *). Billing entities + GST configs are effective-dated reference
 * data; the SSI payout matrix is versioned (DRAFT -> ACTIVE -> ARCHIVED) and
 * activation runs an ambiguity check server-side.
 */

export interface BillingEntity {
  id: string;
  name: string;
  legalName?: string | null;
  gstin?: string | null;
  pan?: string | null;
  address?: string | null;
  state?: string | null;
  stateCode?: string | null;
  phone?: string | null;
  email?: string | null;
  invoicePrefix?: string | null;
  declaration?: string | null;
  logoUrl?: string | null;
  isDefault?: boolean;
  isActive: boolean;
  createdAt?: string;
}

export interface GstTaxConfig {
  id: string;
  name: string;
  hsnCode?: string | null;
  cgstRate: string | number;
  sgstRate: string | number;
  igstRate: string | number;
  effectiveFrom: string;
  effectiveTo?: string | null;
  isActive: boolean;
}

export interface PayoutMatrixRule {
  id: string;
  payoutMatrixId: string;
  complaintTypeId?: string | null;
  warrantyStatus: 'IN' | 'OUT' | 'UNKNOWN';
  productCategoryId?: string | null;
  companyCodeId?: string | null;
  locationId?: string | null;
  payoutAmount: string | number;
  currency: string;
  note?: string | null;
}

export interface PayoutMatrix {
  id: string;
  name: string;
  version: number;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  effectiveFrom: string;
  effectiveTo?: string | null;
  createdByUserId?: string | null;
  approvedByUserId?: string | null;
  rules?: PayoutMatrixRule[];
}

export interface MatrixConflict {
  ruleA: string;
  ruleB: string;
  warrantyStatus: string;
  specificity: number;
}

export const financeConfigService = {
  // Billing entities
  async billingEntities(): Promise<BillingEntity[]> {
    return pluckArray<BillingEntity>(await api.get('/finance-config/billing-entities'), 'billingEntities');
  },
  /** The seller shown on invoices (default entity, else first active). May be null. */
  async invoiceSettings(): Promise<BillingEntity | null> {
    const res = await api.get<{ billingEntity: BillingEntity | null }>('/finance-config/invoice-settings');
    return res.billingEntity ?? null;
  },
  createBillingEntity(input: Partial<BillingEntity>) {
    return api.post<BillingEntity>('/finance-config/billing-entities', input);
  },
  updateBillingEntity(id: string, input: Partial<BillingEntity>) {
    return api.patch<BillingEntity>(`/finance-config/billing-entities/${id}`, input);
  },

  // GST tax configs
  async gstConfigs(): Promise<GstTaxConfig[]> {
    return pluckArray<GstTaxConfig>(await api.get('/finance-config/gst-configs'), 'gstTaxConfigs');
  },
  createGstConfig(input: Record<string, unknown>) {
    return api.post<GstTaxConfig>('/finance-config/gst-configs', input);
  },
  updateGstConfig(id: string, input: Record<string, unknown>) {
    return api.patch<GstTaxConfig>(`/finance-config/gst-configs/${id}`, input);
  },

  // Payout matrices
  async matrices(): Promise<PayoutMatrix[]> {
    return pluckArray<PayoutMatrix>(await api.get('/finance-config/payout-matrices'), 'matrices');
  },
  getMatrix(id: string) {
    return api.get<PayoutMatrix>(`/finance-config/payout-matrices/${id}`);
  },
  createMatrix(input: { name: string; effectiveFrom?: string; effectiveTo?: string }) {
    return api.post<PayoutMatrix>('/finance-config/payout-matrices', input);
  },
  updateMatrix(id: string, input: Record<string, unknown>) {
    return api.patch<PayoutMatrix>(`/finance-config/payout-matrices/${id}`, input);
  },
  async validateMatrix(id: string): Promise<{ conflicts: MatrixConflict[] }> {
    return api.get<{ conflicts: MatrixConflict[] }>(`/finance-config/payout-matrices/${id}/validate`);
  },
  activateMatrix(id: string) {
    return api.post<PayoutMatrix>(`/finance-config/payout-matrices/${id}/activate`, {});
  },
  archiveMatrix(id: string) {
    return api.post<PayoutMatrix>(`/finance-config/payout-matrices/${id}/archive`, {});
  },
  addRule(matrixId: string, input: Record<string, unknown>) {
    return api.post<PayoutMatrixRule>(`/finance-config/payout-matrices/${matrixId}/rules`, input);
  },
  updateRule(ruleId: string, input: Record<string, unknown>) {
    return api.patch<PayoutMatrixRule>(`/finance-config/payout-rules/${ruleId}`, input);
  },
  deleteRule(ruleId: string) {
    return api.del(`/finance-config/payout-rules/${ruleId}`);
  },
};

export default financeConfigService;
