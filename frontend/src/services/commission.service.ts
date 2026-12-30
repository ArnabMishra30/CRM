import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';

/**
 * Technician commission — configurable rules and an append-only entry ledger.
 * A rule's dimensions (item kind / product / part / category / technician) are
 * wildcards when null; the most-specific match wins and an unresolvable tie is
 * refused (never guessed). A commission entry snapshots the rule that applied,
 * so later rule changes never rewrite history. Reversals are negative entries
 * linked to the original. A technician sees only their own entries.
 *
 * Paths/params match backend commission.routes.js exactly. Rates/amounts are
 * administrator-configured; the app never assumes a rate.
 */
export type CommissionBasis = 'FIXED_PER_ITEM' | 'PERCENT_OF_SELLING' | 'PERCENT_OF_NET';
export type CommissionStatus = 'PENDING' | 'ELIGIBLE' | 'APPROVED' | 'PAID' | 'REVERSED' | 'HELD';
export type SaleItemKind = 'PRODUCT' | 'SPARE_PART';
export type EarningRuleType = 'SALE' | 'SERVICE' | 'AMC' | 'FEEDBACK';
export type EarningCategory =
  | 'SERVICE_COMMISSION' | 'PRODUCT_COMMISSION' | 'SPARE_PARTS_COMMISSION' | 'AMC_COMMISSION'
  | 'MONTHLY_INCENTIVE' | 'PERFORMANCE_BONUS' | 'CUSTOMER_FEEDBACK_INCENTIVE' | 'SPECIAL_BONUS' | 'OTHER_EARNINGS';
export type ManualEarningCategory = 'PERFORMANCE_BONUS' | 'SPECIAL_BONUS' | 'OTHER_EARNINGS';

export const EARNING_CATEGORY_LABELS: Record<EarningCategory, string> = {
  SERVICE_COMMISSION: 'Service commission',
  PRODUCT_COMMISSION: 'Product commission',
  SPARE_PARTS_COMMISSION: 'Spare-parts commission',
  AMC_COMMISSION: 'AMC commission',
  MONTHLY_INCENTIVE: 'Monthly incentive',
  PERFORMANCE_BONUS: 'Performance bonus',
  CUSTOMER_FEEDBACK_INCENTIVE: 'Feedback incentive',
  SPECIAL_BONUS: 'Special bonus',
  OTHER_EARNINGS: 'Other earnings',
};

export interface CommissionRule {
  id: string;
  name: string;
  version: number;
  ruleType: EarningRuleType;
  basis: CommissionBasis;
  rate: string;
  minAmount?: string | null;
  maxAmount?: string | null;
  itemKind?: SaleItemKind | null;
  productModelId?: string | null;
  sparePartId?: string | null;
  categoryId?: string | null;
  technicianId?: string | null;
  amcPlanId?: string | null;
  isRenewal?: boolean | null;
  minRating?: number | null;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo?: string | null;
  createdAt: string;
}

export interface CommissionEntry {
  id: string;
  saleId?: string | null;
  saleLineId?: string | null;
  technicianId: string;
  commissionRuleId?: string | null;
  category?: EarningCategory | null;
  ruleType?: EarningRuleType | null;
  sourceType?: string | null;
  complaintId?: string | null;
  amcContractId?: string | null;
  quantity?: number | null;
  basis: CommissionBasis;
  rate: string;
  baseAmount: string;
  amount: string; // negative for a reversal
  status: CommissionStatus;
  reversalOfId?: string | null;
  earnedAt?: string | null;
  payrollStatementId?: string | null;
  approvedAt?: string | null;
  paidAt?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface CommissionSummaryRow {
  status: CommissionStatus;
  total: string | number;
  count: number;
}

export interface EarningCategoryRow {
  category: EarningCategory | null;
  total: string | number;
  count: number;
}

export interface EarningsView {
  byCategory: EarningCategoryRow[];
  byStatus: CommissionSummaryRow[];
}

export interface RuleInput {
  name?: string;
  ruleType?: EarningRuleType;
  basis?: CommissionBasis;
  rate?: string | number;
  minAmount?: string | number;
  maxAmount?: string | number;
  itemKind?: SaleItemKind;
  productModelId?: string;
  sparePartId?: string;
  categoryId?: string;
  technicianId?: string;
  amcPlanId?: string;
  isRenewal?: boolean;
  minRating?: number;
  effectiveFrom?: string;
  effectiveTo?: string | null;
}

export interface ManualEarningInput {
  technicianId: string;
  category: ManualEarningCategory;
  amount: string | number;
  reason?: string;
  earnedAt?: string;
}

export type RuleListParams = {
  page?: number;
  pageSize?: number;
  activeOnly?: boolean;
  basis?: CommissionBasis;
  technicianId?: string;
  search?: string;
};

export type EntryListParams = {
  page?: number;
  pageSize?: number;
  status?: CommissionStatus;
  technicianId?: string;
  saleId?: string;
  category?: EarningCategory;
  ruleType?: EarningRuleType;
  complaintId?: string;
  amcContractId?: string;
  from?: string;
  to?: string;
};

export const commissionService = {
  // --- Rules -----------------------------------------------------------------
  listRules(params?: RuleListParams): Promise<Paginated<CommissionRule>> {
    return api.list<CommissionRule>('/commission/rules', params);
  },
  getRule(id: string) {
    return api.get<CommissionRule>(`/commission/rules/${id}`);
  },
  createRule(input: RuleInput) {
    return api.post<CommissionRule>('/commission/rules', input);
  },
  updateRule(id: string, input: RuleInput) {
    return api.patch<CommissionRule>(`/commission/rules/${id}`, input);
  },
  activateRule(id: string) {
    return api.post<CommissionRule>(`/commission/rules/${id}/activate`, {});
  },
  deactivateRule(id: string) {
    return api.post<CommissionRule>(`/commission/rules/${id}/deactivate`, {});
  },

  // --- Entries (ledger) ------------------------------------------------------
  listEntries(params?: EntryListParams): Promise<Paginated<CommissionEntry>> {
    return api.list<CommissionEntry>('/commission/entries', params);
  },
  summary(params?: { technicianId?: string }) {
    return api.get<CommissionSummaryRow[]>('/commission/summary', { query: params });
  },
  earnings(params?: { technicianId?: string; from?: string; to?: string }) {
    return api.get<EarningsView>('/commission/earnings', { query: params });
  },
  createEarning(input: ManualEarningInput) {
    return api.post<CommissionEntry>('/commission/earnings', input);
  },
  markEligible(id: string) {
    return api.post<CommissionEntry>(`/commission/entries/${id}/eligible`, {});
  },
  approve(id: string) {
    return api.post<CommissionEntry>(`/commission/entries/${id}/approve`, {});
  },
  pay(id: string, input?: { reference?: string }) {
    return api.post<CommissionEntry>(`/commission/entries/${id}/pay`, input ?? {});
  },
  hold(id: string, input?: { note?: string }) {
    return api.post<CommissionEntry>(`/commission/entries/${id}/hold`, input ?? {});
  },
};

export default commissionService;
