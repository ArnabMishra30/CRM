import { technicianService } from './technician.service.js';
import { sendSuccess, sendCreated, sendNoContent, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

const ac = (req) => auditContextFromRequest(req);

export const technicianController = {
  async create(req, res) {
    sendCreated(res, await technicianService.create(ac(req), req.user, req.body));
  },
  async list(req, res) {
    const { rows, total, page, pageSize } = await technicianService.list(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async get(req, res) {
    sendSuccess(res, await technicianService.getById(req.user, req.params.id));
  },
  async update(req, res) {
    sendSuccess(res, await technicianService.update(ac(req), req.user, req.params.id, req.body));
  },

  async listSkills(_req, res) {
    sendSuccess(res, { skills: await technicianService.listSkills() });
  },
  async createSkill(req, res) {
    sendCreated(res, await technicianService.createSkill(ac(req), req.user, req.body));
  },
  async assignSkill(req, res) {
    sendSuccess(res, await technicianService.assignSkill(ac(req), req.user, req.params.id, req.body));
  },
  async removeSkill(req, res) {
    await technicianService.removeSkill(ac(req), req.user, req.params.id, req.params.skillId);
    sendNoContent(res);
  },

  async markAttendance(req, res) {
    sendSuccess(res, await technicianService.markAttendance(ac(req), req.user, req.params.id, req.body));
  },
  async listAttendance(req, res) {
    sendSuccess(res, { attendance: await technicianService.listAttendance(req.user, req.params.id, req.validatedQuery) });
  },

  async listSignals(req, res) {
    const { rows, total, page, pageSize } = await technicianService.listSignals(req.user, req.params.id, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },
  async recordSignal(req, res) {
    sendCreated(res, await technicianService.recordSignal(ac(req), req.user, req.params.id, req.body));
  },
};

export default technicianController;
