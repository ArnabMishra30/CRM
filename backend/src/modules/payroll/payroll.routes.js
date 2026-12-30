/**
 * Technician payroll routes. Permissions:
 *   payroll:config   configure salary, advances, deductions, incentive targets
 *   payroll:process  generate / approve / pay / lock / reopen statements, run incentives
 *   payroll:read     admin list of periods
 *   commission:read  self-service reads (own salary history, advances, deductions,
 *                    statements) — the service scope-limits a technician to their own
 * Salary and payroll output are sensitive; configuration/processing are admin-only.
 */
import { Router } from 'express';
import { payrollController as c } from './payroll.controller.js';
import * as v from './payroll.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const payrollRouter = Router();
payrollRouter.use(authenticate);
const P = requirePermission;

// Salary structures
payrollRouter.post('/salary', P('payroll:config'), validate(v.setSalarySchema), asyncHandler(c.setSalary));
payrollRouter.get('/salary/:technicianId', P('commission:read'), validate(v.salaryHistorySchema), asyncHandler(c.salaryHistory));

// Advances
payrollRouter.get('/advances', P('commission:read'), validate(v.listAdvancesSchema), asyncHandler(c.listAdvances));
payrollRouter.post('/advances', P('payroll:config'), validate(v.createAdvanceSchema), asyncHandler(c.createAdvance));
payrollRouter.post('/advances/:id/cancel', P('payroll:config'), validate(v.idParam), asyncHandler(c.cancelAdvance));

// Deductions
payrollRouter.get('/deductions', P('commission:read'), validate(v.listDeductionsSchema), asyncHandler(c.listDeductions));
payrollRouter.post('/deductions', P('payroll:config'), validate(v.createDeductionSchema), asyncHandler(c.createDeduction));
payrollRouter.post('/deductions/:id/cancel', P('payroll:config'), validate(v.idParam), asyncHandler(c.cancelDeduction));

// Sales-incentive targets + run
payrollRouter.get('/incentive-targets', P('payroll:config'), validate(v.listTargetsSchema), asyncHandler(c.listTargets));
payrollRouter.post('/incentive-targets', P('payroll:config'), validate(v.createTargetSchema), asyncHandler(c.createTarget));
payrollRouter.post('/incentive-targets/:id/activate', P('payroll:config'), validate(v.idParam), asyncHandler(c.activateTarget));
payrollRouter.post('/incentive-targets/:id/deactivate', P('payroll:config'), validate(v.idParam), asyncHandler(c.deactivateTarget));
payrollRouter.post('/incentive-runs', P('payroll:process'), validate(v.runIncentivesSchema), asyncHandler(c.runIncentives));

// Periods + statements
payrollRouter.get('/periods', P('payroll:read'), asyncHandler(c.listPeriods));
payrollRouter.post('/statements/generate', P('payroll:process'), validate(v.generateSchema), asyncHandler(c.generate));
payrollRouter.get('/statements', P('commission:read'), validate(v.listStatementsSchema), asyncHandler(c.listStatements));
payrollRouter.get('/statements/:id', P('commission:read'), validate(v.idParam), asyncHandler(c.getStatement));
payrollRouter.post('/statements/:id/approve', P('payroll:process'), validate(v.idParam), asyncHandler(c.approve));
payrollRouter.post('/statements/:id/pay', P('payroll:process'), validate(v.paySchema), asyncHandler(c.pay));
payrollRouter.post('/statements/:id/lock', P('payroll:process'), validate(v.idParam), asyncHandler(c.lock));
payrollRouter.post('/statements/:id/reopen', P('payroll:process'), validate(v.reopenSchema), asyncHandler(c.reopen));

export default payrollRouter;
