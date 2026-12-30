import { payrollService } from './payroll.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);
const page = (res, { rows, total, page: p, pageSize }) => sendSuccess(res, rows, { meta: paginationMeta({ total, page: p, pageSize }) });

export const payrollController = {
  // Salary
  async setSalary(req, res) { sendCreated(res, await payrollService.setSalary(ac(req), req.user, req.body)); },
  async salaryHistory(req, res) { sendSuccess(res, await payrollService.listSalary(req.user, req.params.technicianId)); },

  // Advances
  async createAdvance(req, res) { sendCreated(res, await payrollService.createAdvance(ac(req), req.user, req.body)); },
  async cancelAdvance(req, res) { sendSuccess(res, await payrollService.cancelAdvance(ac(req), req.params.id)); },
  async listAdvances(req, res) { page(res, await payrollService.listAdvances(req.user, req.validatedQuery)); },

  // Deductions
  async createDeduction(req, res) { sendCreated(res, await payrollService.createDeduction(ac(req), req.user, req.body)); },
  async cancelDeduction(req, res) { sendSuccess(res, await payrollService.cancelDeduction(ac(req), req.params.id)); },
  async listDeductions(req, res) { page(res, await payrollService.listDeductions(req.user, req.validatedQuery)); },

  // Incentive targets
  async createTarget(req, res) { sendCreated(res, await payrollService.createTarget(ac(req), req.user, req.body)); },
  async activateTarget(req, res) { sendSuccess(res, await payrollService.setTargetActive(ac(req), req.params.id, true)); },
  async deactivateTarget(req, res) { sendSuccess(res, await payrollService.setTargetActive(ac(req), req.params.id, false)); },
  async listTargets(req, res) { page(res, await payrollService.listTargets(req.validatedQuery)); },
  async runIncentives(req, res) { sendSuccess(res, await payrollService.runIncentives(ac(req), req.user, req.body)); },

  // Statements
  async listPeriods(req, res) { sendSuccess(res, await payrollService.listPeriods()); },
  async generate(req, res) { sendCreated(res, await payrollService.generate(ac(req), req.user, req.body)); },
  async listStatements(req, res) { page(res, await payrollService.listStatements(req.user, req.validatedQuery)); },
  async getStatement(req, res) { sendSuccess(res, await payrollService.getStatement(req.user, req.params.id)); },
  async approve(req, res) { sendSuccess(res, await payrollService.approve(ac(req), req.user, req.params.id)); },
  async pay(req, res) { sendSuccess(res, await payrollService.pay(ac(req), req.params.id, req.body)); },
  async lock(req, res) { sendSuccess(res, await payrollService.lock(ac(req), req.params.id)); },
  async reopen(req, res) { sendSuccess(res, await payrollService.reopen(ac(req), req.params.id, req.body)); },
};

export default payrollController;
