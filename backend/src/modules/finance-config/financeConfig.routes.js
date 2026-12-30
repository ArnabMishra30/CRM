/**
 * Financial-configuration routes (admin-grade). Permissions:
 *   finance:config:read      read all financial configuration
 *   finance:config:write     create/edit billing entities, GST configs, draft matrices + rules
 *   finance:config:activate  activate / archive a payout matrix
 * These are satisfied by `finance:*` (manager) and `*` (admin). Support/dealer/
 * technician hold none of them.
 */
import { Router } from 'express';
import { financeConfigController as c } from './financeConfig.controller.js';
import * as v from './financeConfig.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const financeConfigRouter = Router();
financeConfigRouter.use(authenticate);
const READ = requirePermission('finance:config:read');
const WRITE = requirePermission('finance:config:write');
const ACTIVATE = requirePermission('finance:config:activate');

// Billing entities
financeConfigRouter.get('/invoice-settings', READ, asyncHandler(c.getInvoiceSettings));
financeConfigRouter.get('/billing-entities', READ, asyncHandler(c.listBillingEntities));
financeConfigRouter.post('/billing-entities', WRITE, validate(v.createBillingEntitySchema), asyncHandler(c.createBillingEntity));
financeConfigRouter.patch('/billing-entities/:id', WRITE, validate(v.updateBillingEntitySchema), asyncHandler(c.updateBillingEntity));

// GST tax configs
financeConfigRouter.get('/gst-configs', READ, asyncHandler(c.listGstConfigs));
financeConfigRouter.post('/gst-configs', WRITE, validate(v.createGstConfigSchema), asyncHandler(c.createGstConfig));
financeConfigRouter.patch('/gst-configs/:id', WRITE, validate(v.updateGstConfigSchema), asyncHandler(c.updateGstConfig));

// Payout matrix + rules
financeConfigRouter.get('/payout-matrices', READ, asyncHandler(c.listMatrices));
financeConfigRouter.post('/payout-matrices', WRITE, validate(v.createMatrixSchema), asyncHandler(c.createMatrix));
financeConfigRouter.get('/payout-matrices/:id', READ, validate(v.matrixIdParam), asyncHandler(c.getMatrix));
financeConfigRouter.patch('/payout-matrices/:id', WRITE, validate(v.updateMatrixSchema), asyncHandler(c.updateMatrix));
financeConfigRouter.get('/payout-matrices/:id/validate', READ, validate(v.matrixIdParam), asyncHandler(c.validateMatrix));
financeConfigRouter.post('/payout-matrices/:id/activate', ACTIVATE, validate(v.matrixIdParam), asyncHandler(c.activateMatrix));
financeConfigRouter.post('/payout-matrices/:id/archive', ACTIVATE, validate(v.matrixIdParam), asyncHandler(c.archiveMatrix));
financeConfigRouter.post('/payout-matrices/:id/rules', WRITE, validate(v.addRuleSchema), asyncHandler(c.addRule));
financeConfigRouter.patch('/payout-rules/:ruleId', WRITE, validate(v.updateRuleSchema), asyncHandler(c.updateRule));
financeConfigRouter.delete('/payout-rules/:ruleId', WRITE, validate(v.ruleIdParam), asyncHandler(c.deleteRule));

export default financeConfigRouter;
