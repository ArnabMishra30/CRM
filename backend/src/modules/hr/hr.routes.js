/**
 * HR routes. Permissions:
 *   hr:read         employees, leave
 *   hr:write        create/update employees, leave types, apply/decide leave
 *   hr:salary:read  view salary structures and payslips (SENSITIVE)
 *   hr:salary:write create salary structures and payslips (SENSITIVE)
 * Scope is by branch, enforced in the service. The HR schema is the future-phase
 * design; these endpoints operate it with real workflow + sensitive-data gates.
 */
import { Router } from 'express';
import { hrController as c } from './hr.controller.js';
import * as v from './hr.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const hrRouter = Router();
hrRouter.use(authenticate);
const P = requirePermission;

// Leave types
hrRouter.get('/leave-types', P('hr:read'), asyncHandler(c.listLeaveTypes));
hrRouter.post('/leave-types', P('hr:write'), validate(v.createLeaveTypeSchema), asyncHandler(c.createLeaveType));
hrRouter.post('/leave-requests/:leaveRequestId/decide', P('hr:write'), validate(v.decideLeaveSchema), asyncHandler(c.decideLeave));

// Payslips (sensitive) — list at a fixed path before dynamic employee routes
hrRouter.get('/payslips', P('hr:salary:read'), validate(v.listPayslipsSchema), asyncHandler(c.listPayslips));
hrRouter.post('/payslips', P('hr:salary:write'), validate(v.createPayslipSchema), asyncHandler(c.createPayslip));

// Employees
hrRouter.get('/employees', P('hr:read'), validate(v.listEmployeesSchema), asyncHandler(c.listEmployees));
hrRouter.post('/employees', P('hr:write'), validate(v.createEmployeeSchema), asyncHandler(c.createEmployee));
hrRouter.get('/employees/:id', P('hr:read'), validate(v.employeeIdParam), asyncHandler(c.getEmployee));
hrRouter.patch('/employees/:id', P('hr:write'), validate(v.updateEmployeeSchema), asyncHandler(c.updateEmployee));

hrRouter.post('/employees/:id/leave', P('hr:write'), validate(v.applyLeaveSchema), asyncHandler(c.applyLeave));
hrRouter.get('/employees/:id/leave', P('hr:read'), validate(v.employeeIdParam), asyncHandler(c.listLeave));

// Sensitive salary
hrRouter.post('/employees/:id/salary', P('hr:salary:write'), validate(v.createSalarySchema), asyncHandler(c.createSalary));
hrRouter.get('/employees/:id/salary', P('hr:salary:read'), validate(v.employeeIdParam), asyncHandler(c.listSalary));

export default hrRouter;
