/**
 * HR service: employees, leave management, and sensitive salary/payslip data.
 *
 * Sensitivity: salary components and payslip detail are PII-grade. They are
 * returned only through endpoints gated by hr:salary:* permissions, and audit
 * records for them deliberately omit the amounts (only who/when/which employee),
 * so money figures never land in the audit log or application logs.
 */
import { prisma } from '../../database/prismaClient.js';
import { hrRepository } from './hr.repository.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { assertInScope, buildScopeWhere } from '../../lib/scope.js';
import { toMoney, Decimal } from '../../lib/money.js';
import { NotFoundError, ConflictError, RuleViolationError } from '../../lib/errors.js';

export const hrService = {
  async createEmployee(actor, user, input) {
    assertInScope(user, { branchId: input.branchId ?? null }, { resource: 'branch' });
    try {
      return await prisma.$transaction(async (tx) => {
        const employeeCode = input.employeeCode ?? (await nextCode(tx, 'EMPLOYEE', { defaultPrefix: 'EMP', defaultPattern: '{prefix}{seq:5}' }));
        const emp = await hrRepository.createEmployee(
          { employeeCode, userId: input.userId ?? null, fullName: input.fullName, branchId: input.branchId ?? null, designation: input.designation ?? null, department: input.department ?? null, dateOfJoining: input.dateOfJoining ?? null, status: input.status ?? 'ACTIVE' },
          tx,
        );
        await writeAudit(tx, { ...actor, action: 'hr.employee.create', module: 'hr', entityType: 'Employee', entityId: emp.id, afterData: { employeeCode, fullName: emp.fullName } });
        return emp;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('Employee code or user link already exists');
      throw err;
    }
  },

  async getEmployee(user, id) {
    const emp = await hrRepository.findEmployeeById(id);
    if (!emp) throw new NotFoundError('Employee');
    assertInScope(user, { branchId: emp.branchId }, { resource: 'employee' });
    return emp;
  },

  async listEmployees(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'fullName', 'status'], 'createdAt');
    const scopeWhere = buildScopeWhere(user, { branchField: 'branchId' });
    const where = { AND: [scopeWhere] };
    if (query.status) where.AND.push({ status: query.status });
    if (query.branchId) where.AND.push({ branchId: query.branchId });
    const { rows, total } = await hrRepository.listEmployees({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async updateEmployee(actor, user, id, patch) {
    await this.getEmployee(user, id);
    return prisma.$transaction(async (tx) => {
      const updated = await hrRepository.updateEmployee(id, patch, tx);
      await writeAudit(tx, { ...actor, action: 'hr.employee.update', module: 'hr', entityType: 'Employee', entityId: id, afterData: patch });
      return updated;
    });
  },

  // --- Leave -----------------------------------------------------------------
  listLeaveTypes() {
    return hrRepository.listLeaveTypes();
  },

  async createLeaveType(actor, _user, input) {
    try {
      return await prisma.$transaction(async (tx) => {
        const lt = await hrRepository.createLeaveType(input, tx);
        await writeAudit(tx, { ...actor, action: 'hr.leavetype.create', module: 'hr', entityType: 'LeaveType', entityId: lt.id });
        return lt;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('Leave type code already exists');
      throw err;
    }
  },

  async applyLeave(actor, user, employeeId, input) {
    await this.getEmployee(user, employeeId);
    if (new Date(input.toDate) < new Date(input.fromDate)) throw new RuleViolationError('toDate cannot precede fromDate');
    return prisma.$transaction(async (tx) => {
      const req = await hrRepository.createLeaveRequest(
        { employeeId, leaveTypeId: input.leaveTypeId, fromDate: input.fromDate, toDate: input.toDate, reason: input.reason ?? null, status: 'PENDING' },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'hr.leave.apply', module: 'hr', entityType: 'LeaveRequest', entityId: req.id, afterData: { employeeId } });
      return req;
    });
  },

  async decideLeave(actor, user, leaveRequestId, decision) {
    const req = await hrRepository.findLeaveRequestById(leaveRequestId);
    if (!req) throw new NotFoundError('Leave request');
    if (req.status !== 'PENDING') throw new RuleViolationError(`Only a PENDING leave request can be decided (is ${req.status})`);
    const emp = await this.getEmployee(user, req.employeeId); // scope
    const status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    return prisma.$transaction(async (tx) => {
      const updated = await hrRepository.updateLeaveRequest(leaveRequestId, { status, approvedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: `hr.leave.${status.toLowerCase()}`, module: 'hr', entityType: 'LeaveRequest', entityId: leaveRequestId, afterData: { status, employeeId: emp.id } });
      return updated;
    });
  },

  listLeave(user, employeeId) {
    return this.getEmployee(user, employeeId).then(() => hrRepository.listLeaveRequests({ employeeId }));
  },

  // --- Sensitive: salary & payslips -----------------------------------------
  async createSalaryStructure(actor, user, employeeId, input) {
    await this.getEmployee(user, employeeId);
    return prisma.$transaction(async (tx) => {
      const ss = await hrRepository.createSalaryStructure(
        { employeeId, effectiveFrom: input.effectiveFrom, effectiveTo: input.effectiveTo ?? null, components: input.components },
        tx,
      );
      // Audit records WHO/WHEN/WHICH — never the component amounts.
      await writeAudit(tx, { ...actor, action: 'hr.salary.create', module: 'hr', entityType: 'SalaryStructure', entityId: ss.id, afterData: { employeeId, effectiveFrom: input.effectiveFrom } });
      return ss;
    });
  },

  async listSalaryStructures(user, employeeId) {
    await this.getEmployee(user, employeeId);
    return hrRepository.listSalaryStructures(employeeId);
  },

  async createPayslip(actor, user, input) {
    await this.getEmployee(user, input.employeeId);
    const gross = toMoney(input.grossAmount);
    const deductions = toMoney(input.deductionAmount ?? 0);
    const net = toMoney(new Decimal(gross).sub(deductions));
    try {
      return await prisma.$transaction(async (tx) => {
        const period = await hrRepository.upsertPayrollPeriod(input.year, input.month, tx);
        const payslip = await hrRepository.createPayslip(
          { payrollPeriodId: period.id, employeeId: input.employeeId, grossAmount: gross, deductionAmount: deductions, netAmount: net, details: input.details ?? undefined, status: 'DRAFT' },
          tx,
        );
        // Audit omits amounts (sensitive) — status and linkage only.
        await writeAudit(tx, { ...actor, action: 'hr.payslip.create', module: 'hr', entityType: 'Payslip', entityId: payslip.id, afterData: { employeeId: input.employeeId, period: `${input.year}-${input.month}` } });
        return payslip;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('A payslip already exists for this employee and period');
      throw err;
    }
  },

  async listPayslips(user, { employeeId, year, month }) {
    if (employeeId) await this.getEmployee(user, employeeId);
    const where = {};
    if (employeeId) where.employeeId = employeeId;
    if (year || month) where.payrollPeriod = { ...(year ? { year } : {}), ...(month ? { month } : {}) };
    return hrRepository.listPayslips(where);
  },
};

export default hrService;
