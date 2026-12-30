import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';
import type { CommissionBasis, EarningCategory } from './commission.service';

/**
 * Technician monthly payroll — fixed salary, advances, deductions, achievement-
 * based incentive targets and the per-technician monthly statement lifecycle
 * (DRAFT → APPROVED → PAID → LOCKED). Earnings accrue in the commission ledger;
 * payroll consolidates them per calendar month. Locked statements are immutable.
 *
 * Paths/params match backend payroll.routes.js exactly. All salary, rates,
 * targets and deductions are administrator-configured; nothing is assumed.
 */
export type TechPayrollStatus = 'DRAFT' | 'APPROVED' | 'PAID' | 'LOCKED';
export type AdvanceStatus = 'OUTSTANDING' | 'CLEARED' | 'CANCELLED';

export interface SalaryStructure {
  id: string;
  technicianId: string;
  monthlyAmount: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface TechnicianAdvance {
  id: string;
  advanceNo: string;
  technicianId: string;
  amount: string;
  recoveredAmount: string;
  perPeriodAmount?: string | null;
  reason?: string | null;
  status: AdvanceStatus;
  advancedAt: string;
  createdAt: string;
}

export interface TechnicianDeduction {
  id: string;
  technicianId: string;
  advanceId?: string | null;
  payrollStatementId?: string | null;
  category: string;
  amount: string;
  reason?: string | null;
  periodYear?: number | null;
  periodMonth?: number | null;
  status: 'PENDING' | 'APPLIED' | 'CANCELLED';
  createdAt: string;
}

export interface PayrollPeriod {
  id: string;
  year: number;
  month: number;
  status: 'OPEN' | 'PROCESSED' | 'LOCKED';
  createdAt: string;
}

export interface PayrollStatement {
  id: string;
  statementNo: string;
  payrollPeriodId: string;
  technicianId: string;
  fixedSalary: string;
  earningsTotal: string;
  grossAmount: string;
  deductionTotal: string;
  netAmount: string;
  status: TechPayrollStatus;
  snapshot?: unknown;
  paymentReference?: string | null;
  paidAt?: string | null;
  approvedAt?: string | null;
  lockedAt?: string | null;
  reopenReason?: string | null;
  createdAt: string;
}

export interface StatementBreakdown {
  period: { year: number; month: number };
  fixedSalary: string;
  earnings: { id: string; category: EarningCategory | null; amount: string; earnedAt?: string }[];
  deductions: { id: string; category: string; amount: string; advanceId?: string | null }[];
  totals?: { earningsTotal: string; deductionTotal: string; grossAmount: string; netAmount: string };
}

export interface StatementDetail {
  statement: PayrollStatement;
  breakdown: StatementBreakdown;
}

export interface SalesIncentiveTarget {
  id: string;
  name: string;
  technicianId?: string | null;
  targetAmount: string;
  basis: CommissionBasis;
  rate: string;
  eligibleCategories?: EarningCategory[] | null;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo?: string | null;
  createdAt: string;
}

export interface IncentiveRunResult {
  period: { year: number; month: number };
  results: {
    targetId: string;
    technicianId: string;
    qualifying: string;
    achieved: boolean;
    amount?: string;
    earningId?: string;
    created?: boolean;
    skipped?: string;
  }[];
}

export const payrollService = {
  // --- Salary ----------------------------------------------------------------
  setSalary(input: { technicianId: string; monthlyAmount: string | number; effectiveFrom?: string; note?: string }) {
    return api.post<SalaryStructure>('/payroll/salary', input);
  },
  salaryHistory(technicianId: string) {
    return api.get<SalaryStructure[]>(`/payroll/salary/${technicianId}`);
  },

  // --- Advances --------------------------------------------------------------
  listAdvances(params?: { page?: number; pageSize?: number; technicianId?: string; status?: AdvanceStatus }): Promise<Paginated<TechnicianAdvance>> {
    return api.list<TechnicianAdvance>('/payroll/advances', params);
  },
  createAdvance(input: { technicianId: string; amount: string | number; perPeriodAmount?: string | number; reason?: string; advancedAt?: string }) {
    return api.post<TechnicianAdvance>('/payroll/advances', input);
  },
  cancelAdvance(id: string) {
    return api.post<TechnicianAdvance>(`/payroll/advances/${id}/cancel`, {});
  },

  // --- Deductions ------------------------------------------------------------
  listDeductions(params?: { page?: number; pageSize?: number; technicianId?: string; status?: 'PENDING' | 'APPLIED' | 'CANCELLED' }): Promise<Paginated<TechnicianDeduction>> {
    return api.list<TechnicianDeduction>('/payroll/deductions', params);
  },
  createDeduction(input: { technicianId: string; category: string; amount: string | number; reason?: string; advanceId?: string; periodYear?: number; periodMonth?: number }) {
    return api.post<TechnicianDeduction>('/payroll/deductions', input);
  },
  cancelDeduction(id: string) {
    return api.post<TechnicianDeduction>(`/payroll/deductions/${id}/cancel`, {});
  },

  // --- Incentive targets -----------------------------------------------------
  listTargets(params?: { page?: number; pageSize?: number; activeOnly?: boolean; technicianId?: string }): Promise<Paginated<SalesIncentiveTarget>> {
    return api.list<SalesIncentiveTarget>('/payroll/incentive-targets', params);
  },
  createTarget(input: { name: string; technicianId?: string; targetAmount: string | number; basis: CommissionBasis; rate: string | number; eligibleCategories?: EarningCategory[]; effectiveFrom?: string; effectiveTo?: string }) {
    return api.post<SalesIncentiveTarget>('/payroll/incentive-targets', input);
  },
  activateTarget(id: string) {
    return api.post<SalesIncentiveTarget>(`/payroll/incentive-targets/${id}/activate`, {});
  },
  deactivateTarget(id: string) {
    return api.post<SalesIncentiveTarget>(`/payroll/incentive-targets/${id}/deactivate`, {});
  },
  runIncentives(input: { year: number; month: number }) {
    return api.post<IncentiveRunResult>('/payroll/incentive-runs', input);
  },

  // --- Periods + statements --------------------------------------------------
  listPeriods() {
    return api.get<PayrollPeriod[]>('/payroll/periods');
  },
  generate(input: { year: number; month: number }) {
    return api.post<{ period: PayrollPeriod; statements: PayrollStatement[] }>('/payroll/statements/generate', input);
  },
  listStatements(params?: { page?: number; pageSize?: number; technicianId?: string; status?: TechPayrollStatus; year?: number; month?: number }): Promise<Paginated<PayrollStatement>> {
    return api.list<PayrollStatement>('/payroll/statements', params);
  },
  getStatement(id: string) {
    return api.get<StatementDetail>(`/payroll/statements/${id}`);
  },
  approveStatement(id: string) {
    return api.post<PayrollStatement>(`/payroll/statements/${id}/approve`, {});
  },
  payStatement(id: string, input?: { reference?: string }) {
    return api.post<PayrollStatement>(`/payroll/statements/${id}/pay`, input ?? {});
  },
  lockStatement(id: string) {
    return api.post<PayrollStatement>(`/payroll/statements/${id}/lock`, {});
  },
  reopenStatement(id: string, input?: { reason?: string }) {
    return api.post<PayrollStatement>(`/payroll/statements/${id}/reopen`, input ?? {});
  },
};

export default payrollService;
