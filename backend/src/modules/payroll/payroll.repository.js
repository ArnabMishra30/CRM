/**
 * Technician payroll persistence: fixed salary structures, advances, deductions,
 * monthly statements and the sales-incentive target config. The earnings
 * themselves live in the commission ledger (commission_entries) and are read
 * through the commission repository; this module owns only the payroll wrappers.
 */
import { prisma } from '../../database/prismaClient.js';

export const payrollRepository = {
  // --- Salary structures -----------------------------------------------------
  createSalary(data, client = prisma) {
    return client.technicianSalaryStructure.create({ data });
  },
  listSalary(technicianId, client = prisma) {
    return client.technicianSalaryStructure.findMany({ where: { technicianId }, orderBy: { effectiveFrom: 'desc' } });
  },
  /** The salary effective on a date: latest effectiveFrom <= asOf. */
  currentSalary(technicianId, asOf, client = prisma) {
    return client.technicianSalaryStructure.findFirst({
      where: { technicianId, effectiveFrom: { lte: asOf } },
      orderBy: { effectiveFrom: 'desc' },
    });
  },
  openSalary(technicianId, client = prisma) {
    return client.technicianSalaryStructure.findFirst({ where: { technicianId, effectiveTo: null }, orderBy: { effectiveFrom: 'desc' } });
  },
  closeSalary(id, effectiveTo, client = prisma) {
    return client.technicianSalaryStructure.update({ where: { id }, data: { effectiveTo } });
  },

  // --- Advances --------------------------------------------------------------
  createAdvance(data, client = prisma) {
    return client.technicianAdvance.create({ data });
  },
  findAdvance(id, client = prisma) {
    return client.technicianAdvance.findUnique({ where: { id } });
  },
  updateAdvance(id, data, client = prisma) {
    return client.technicianAdvance.update({ where: { id }, data });
  },
  outstandingAdvances(technicianId, client = prisma) {
    return client.technicianAdvance.findMany({ where: { technicianId, status: 'OUTSTANDING' }, orderBy: { advancedAt: 'asc' } });
  },
  async listAdvances({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.technicianAdvance.findMany({ where, skip, take, orderBy }),
      client.technicianAdvance.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Deductions ------------------------------------------------------------
  createDeduction(data, client = prisma) {
    return client.technicianDeduction.create({ data });
  },
  findDeduction(id, client = prisma) {
    return client.technicianDeduction.findUnique({ where: { id } });
  },
  updateDeduction(id, data, client = prisma) {
    return client.technicianDeduction.update({ where: { id }, data });
  },
  /** PENDING deductions applicable to a period: targeted at it, or untargeted. */
  pendingDeductionsForPeriod({ technicianId, year, month }, client = prisma) {
    return client.technicianDeduction.findMany({
      where: {
        technicianId,
        status: 'PENDING',
        OR: [
          { periodYear: year, periodMonth: month },
          { periodYear: null, periodMonth: null },
        ],
      },
      orderBy: { createdAt: 'asc' },
    });
  },
  existingRecoveryForPeriod({ advanceId, year, month }, client = prisma) {
    return client.technicianDeduction.findFirst({
      where: { advanceId, periodYear: year, periodMonth: month, status: { in: ['PENDING', 'APPLIED'] } },
    });
  },
  async listDeductions({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.technicianDeduction.findMany({ where, skip, take, orderBy }),
      client.technicianDeduction.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Payroll periods + statements -----------------------------------------
  async ensurePeriod(year, month, client = prisma) {
    return client.payrollPeriod.upsert({
      where: { year_month: { year, month } },
      update: {},
      create: { year, month, status: 'OPEN' },
    });
  },
  findPeriod(year, month, client = prisma) {
    return client.payrollPeriod.findUnique({ where: { year_month: { year, month } } });
  },
  listPeriods(client = prisma) {
    return client.payrollPeriod.findMany({ orderBy: [{ year: 'desc' }, { month: 'desc' }] });
  },

  createStatement(data, client = prisma) {
    return client.technicianPayrollStatement.create({ data });
  },
  updateStatement(id, data, client = prisma) {
    return client.technicianPayrollStatement.update({ where: { id }, data });
  },
  findStatement(id, client = prisma) {
    return client.technicianPayrollStatement.findUnique({ where: { id } });
  },
  findStatementForTech({ payrollPeriodId, technicianId }, client = prisma) {
    return client.technicianPayrollStatement.findUnique({ where: { payrollPeriodId_technicianId: { payrollPeriodId, technicianId } } });
  },
  async listStatements({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.technicianPayrollStatement.findMany({ where, skip, take, orderBy }),
      client.technicianPayrollStatement.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Sales-incentive targets ----------------------------------------------
  createTarget(data, client = prisma) {
    return client.salesIncentiveTarget.create({ data });
  },
  findTarget(id, client = prisma) {
    return client.salesIncentiveTarget.findUnique({ where: { id } });
  },
  updateTarget(id, data, client = prisma) {
    return client.salesIncentiveTarget.update({ where: { id }, data });
  },
  activeTargets(client = prisma) {
    return client.salesIncentiveTarget.findMany({ where: { isActive: true } });
  },
  async listTargets({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.salesIncentiveTarget.findMany({ where, skip, take, orderBy }),
      client.salesIncentiveTarget.count({ where }),
    ]);
    return { rows, total };
  },

  // --- Technician roster -----------------------------------------------------
  activeTechnicians(client = prisma) {
    return client.technician.findMany({ where: { status: 'ACTIVE' }, select: { id: true, branchId: true, code: true, userId: true } });
  },
  technicianById(id, client = prisma) {
    return client.technician.findUnique({ where: { id }, select: { id: true, branchId: true, code: true, userId: true } });
  },
};

export default payrollRepository;
