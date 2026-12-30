/**
 * Technician routes. Permissions:
 *   technician:read    read technicians, skills, attendance
 *   technician:write   create/update technicians, skills, attendance
 *   technician:manage  record performance signals (affects standing)
 * Scope is by branch, enforced in the service.
 */
import { Router } from 'express';
import { technicianController as c } from './technician.controller.js';
import * as v from './technician.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const technicianRouter = Router();
technicianRouter.use(authenticate);
const P = requirePermission;

technicianRouter.get('/skills', P('technician:read'), asyncHandler(c.listSkills));
technicianRouter.post('/skills', P('technician:write'), validate(v.createSkillSchema), asyncHandler(c.createSkill));

technicianRouter.get('/', P('technician:read'), validate(v.listTechniciansSchema), asyncHandler(c.list));
technicianRouter.post('/', P('technician:write'), validate(v.createTechnicianSchema), asyncHandler(c.create));
technicianRouter.get('/:id', P('technician:read'), validate(v.technicianIdParam), asyncHandler(c.get));
technicianRouter.patch('/:id', P('technician:write'), validate(v.updateTechnicianSchema), asyncHandler(c.update));

technicianRouter.post('/:id/skills', P('technician:write'), validate(v.assignSkillSchema), asyncHandler(c.assignSkill));
technicianRouter.delete('/:id/skills/:skillId', P('technician:write'), validate(v.removeSkillSchema), asyncHandler(c.removeSkill));

technicianRouter.post('/:id/attendance', P('technician:write'), validate(v.markAttendanceSchema), asyncHandler(c.markAttendance));
technicianRouter.get('/:id/attendance', P('technician:read'), validate(v.listAttendanceSchema), asyncHandler(c.listAttendance));

technicianRouter.get('/:id/signals', P('technician:read'), validate(v.listSignalsSchema), asyncHandler(c.listSignals));
technicianRouter.post('/:id/signals', P('technician:manage'), validate(v.recordSignalSchema), asyncHandler(c.recordSignal));

export default technicianRouter;
