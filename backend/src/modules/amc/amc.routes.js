/**
 * AMC routes. Permissions:
 *   amc:read   plans, contracts
 *   amc:write  leads, orders, contracts, payments, renewals
 * Order status and payment status are driven by separate endpoints. Scope is by
 * branch where present, enforced in the service.
 */
import { Router } from 'express';
import { amcController as c } from './amc.controller.js';
import * as v from './amc.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const amcRouter = Router();
amcRouter.use(authenticate);
const P = requirePermission;

amcRouter.get('/plans', P('amc:read'), asyncHandler(c.plans));
amcRouter.get('/eligibility', P('amc:read'), validate(v.eligibilitySchema), asyncHandler(c.eligibility));
amcRouter.get('/contracts/expiring', P('amc:read'), validate(v.listExpiringSchema), asyncHandler(c.listExpiring));

amcRouter.get('/leads', P('amc:read'), validate(v.listLeadsSchema), asyncHandler(c.listLeads));
amcRouter.post('/leads', P('amc:write'), validate(v.createLeadSchema), asyncHandler(c.createLead));
amcRouter.post('/leads/:leadId/status', P('amc:write'), validate(v.leadStatusSchema), asyncHandler(c.leadStatus));

amcRouter.get('/orders', P('amc:read'), validate(v.listOrdersSchema), asyncHandler(c.listOrders));
amcRouter.get('/orders/:orderId', P('amc:read'), validate(v.orderIdParam), asyncHandler(c.getOrder));
amcRouter.post('/orders', P('amc:write'), validate(v.createOrderSchema), asyncHandler(c.createOrder));
amcRouter.post('/orders/:orderId/transition', P('amc:write'), validate(v.orderTransitionSchema), asyncHandler(c.orderTransition));
amcRouter.post('/orders/:orderId/payment', P('amc:write'), validate(v.orderPaymentSchema), asyncHandler(c.orderPayment));

amcRouter.get('/contracts', P('amc:read'), validate(v.listContractsSchema), asyncHandler(c.listContracts));
amcRouter.post('/contracts', P('amc:write'), validate(v.sellContractSchema), asyncHandler(c.sellContract));
amcRouter.get('/contracts/:id', P('amc:read'), validate(v.contractIdParam), asyncHandler(c.getContract));
amcRouter.post('/contracts/:id/transition', P('amc:write'), validate(v.contractTransitionSchema), asyncHandler(c.contractTransition));
amcRouter.post('/contracts/:id/payment', P('amc:write'), validate(v.contractPaymentSchema), asyncHandler(c.contractPayment));
amcRouter.post('/contracts/:id/renew', P('amc:write'), validate(v.renewContractSchema), asyncHandler(c.renewContract));

export default amcRouter;
