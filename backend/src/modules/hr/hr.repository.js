/**
 * HR data access: employees, leave types/requests, and the sensitive salary /
 * payroll / payslip tables. Sensitive JSON (salary components, payslip details)
 * is never surfaced except through endpoints gated by hr:salary:* permissions.
 */
import { prisma } from '../../database/prismaClient.js';

export const hrRepository = {
  createEmployee(data, client = prisma) {
    return client.employee.create({ data });
  },
  findEmployeeById(id, client = prisma) {
    return client.employee.findUnique({ where: { id } });
  },
  updateEmployee(id, data, client = prisma) {
    return client.employee.update({ where: { id }, data });
  },
  async listEmployees({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.employee.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      client.employee.count({ where }),
    ]);
    return { rows, total };
  },

  // Leave
  listLeaveTypes(client = prisma) {
    return client.leaveType.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } });
  },
  createLeaveType(data, client = prisma) {
    return client.leaveType.create({ data });
  },
  createLeaveRequest(data, client = prisma) {
    return client.leaveRequest.create({ data });
  },
  findLeaveRequestById(id, client = prisma) {
    return client.leaveRequest.findUnique({ where: { id } });
  },
  updateLeaveRequest(id, data, client = prisma) {
    return client.leaveRequest.update({ where: { id }, data });
  },
  listLeaveRequests(where, client = prisma) {
    return client.leaveRequest.findMany({ where, orderBy: { createdAt: 'desc' } });
  },

  // Sensitive
  createSalaryStructure(data, client = prisma) {
    return client.salaryStructure.create({ data });
  },
  listSalaryStructures(employeeId, client = prisma) {
    return client.salaryStructure.findMany({ where: { employeeId }, orderBy: { effectiveFrom: 'desc' } });
  },
  upsertPayrollPeriod(year, month, client = prisma) {
    return client.payrollPeriod.upsert({ where: { year_month: { year, month } }, create: { year, month }, update: {} });
  },
  createPayslip(data, client = prisma) {
    return client.payslip.create({ data });
  },
  findPayslipById(id, client = prisma) {
    return client.payslip.findUnique({ where: { id } });
  },
  listPayslips(where, client = prisma) {
    return client.payslip.findMany({ where, orderBy: { createdAt: 'desc' } });
  },
};

export default hrRepository;
