import { hrService } from './hr.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const hrController = {
  async createEmployee(req, res) {
    sendCreated(res, await hrService.createEmployee(ac(req), req.user, req.body));
  },
  async listEmployees(req, res) {
    const { rows, total, page, pageSize } = await hrService.listEmployees(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async getEmployee(req, res) {
    sendSuccess(res, await hrService.getEmployee(req.user, req.params.id));
  },
  async updateEmployee(req, res) {
    sendSuccess(res, await hrService.updateEmployee(ac(req), req.user, req.params.id, req.body));
  },

  async listLeaveTypes(_req, res) {
    sendSuccess(res, { leaveTypes: await hrService.listLeaveTypes() });
  },
  async createLeaveType(req, res) {
    sendCreated(res, await hrService.createLeaveType(ac(req), req.user, req.body));
  },
  async applyLeave(req, res) {
    sendCreated(res, await hrService.applyLeave(ac(req), req.user, req.params.id, req.body));
  },
  async listLeave(req, res) {
    sendSuccess(res, { leaveRequests: await hrService.listLeave(req.user, req.params.id) });
  },
  async decideLeave(req, res) {
    sendSuccess(res, await hrService.decideLeave(ac(req), req.user, req.params.leaveRequestId, req.body.decision));
  },

  // Sensitive
  async createSalary(req, res) {
    sendCreated(res, await hrService.createSalaryStructure(ac(req), req.user, req.params.id, req.body));
  },
  async listSalary(req, res) {
    sendSuccess(res, { salaryStructures: await hrService.listSalaryStructures(req.user, req.params.id) });
  },
  async createPayslip(req, res) {
    sendCreated(res, await hrService.createPayslip(ac(req), req.user, req.body));
  },
  async listPayslips(req, res) {
    sendSuccess(res, { payslips: await hrService.listPayslips(req.user, req.validatedQuery) });
  },
};

export default hrController;
