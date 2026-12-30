import { api } from '@/lib/api-client';
import { pluckArray } from '@/lib/unwrap';
import type { Paginated } from '@/types/api';

export type EmployeeStatus = 'ACTIVE' | 'TRANSFERRED' | 'INACTIVE';

export interface Employee {
  id: string;
  employeeCode?: string | null;
  userId?: string | null;
  fullName: string;
  branchId?: string | null;
  designation?: string | null;
  department?: string | null;
  dateOfJoining?: string | null;
  dateOfExit?: string | null;
  status: EmployeeStatus;
}

export interface LeaveRequest {
  id: string;
  leaveTypeId: string;
  fromDate: string;
  toDate: string;
  reason?: string | null;
  status: string;
  leaveType?: { id: string; name: string } | null;
}

export interface LeaveType {
  id: string;
  code: string;
  name: string;
  isPaid?: boolean;
}

export interface Payslip {
  id: string;
  employeeId: string;
  year: number;
  month: number;
  grossAmount: string;
  deductionAmount?: string | null;
  netAmount?: string | null;
  employee?: { id: string; fullName: string; employeeCode?: string | null } | null;
}

export interface SalaryStructure {
  id: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  components: Record<string, unknown>;
}

export type EmployeeListParams = {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  status?: EmployeeStatus;
  branchId?: string;
}

export const hrService = {
  listEmployees(params?: EmployeeListParams): Promise<Paginated<Employee>> {
    return api.list<Employee>('/hr/employees', params);
  },
  getEmployee(id: string): Promise<Employee> {
    return api.get<Employee>(`/hr/employees/${id}`);
  },
  createEmployee(input: Record<string, unknown>) {
    return api.post<Employee>('/hr/employees', input);
  },
  updateEmployee(id: string, input: Record<string, unknown>) {
    return api.patch<Employee>(`/hr/employees/${id}`, input);
  },
  async listLeave(id: string): Promise<LeaveRequest[]> {
    return pluckArray<LeaveRequest>(await api.get(`/hr/employees/${id}/leave`), 'leaveRequests');
  },
  applyLeave(id: string, input: Record<string, unknown>) {
    return api.post(`/hr/employees/${id}/leave`, input);
  },
  decideLeave(leaveRequestId: string, body: { decision: 'APPROVE' | 'REJECT' }) {
    return api.post(`/hr/leave-requests/${leaveRequestId}/decide`, body);
  },
  async leaveTypes(): Promise<LeaveType[]> {
    return pluckArray<LeaveType>(await api.get('/hr/leave-types'), 'leaveTypes');
  },
  createLeaveType(input: { code: string; name: string; isPaid?: boolean }) {
    return api.post('/hr/leave-types', input);
  },
  // Sensitive — requires hr:salary:* permissions.
  async listPayslips(params?: { employeeId?: string; year?: number; month?: number }): Promise<Payslip[]> {
    return pluckArray<Payslip>(await api.get('/hr/payslips', { query: params }), 'payslips');
  },
  createPayslip(input: Record<string, unknown>) {
    return api.post('/hr/payslips', input);
  },
  async getSalary(id: string): Promise<SalaryStructure[]> {
    return pluckArray<SalaryStructure>(await api.get(`/hr/employees/${id}/salary`), 'salaryStructures');
  },
  createSalary(id: string, input: Record<string, unknown>) {
    return api.post(`/hr/employees/${id}/salary`, input);
  },
};
