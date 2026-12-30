/**
 * Inventory routes. Permissions:
 *   inventory:read    balances, movements, parts list
 *   inventory:write   inward, transfer, location & spare-part master
 *   inventory:issue   consume parts against a complaint
 *   inventory:adjust  manual adjustments and reconciliation
 * Record-level scope is by location branch, enforced in the service.
 */
import { Router } from 'express';
import { inventoryController as c } from './inventory.controller.js';
import * as v from './inventory.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const inventoryRouter = Router();
inventoryRouter.use(authenticate);
const P = requirePermission;

// Masters
inventoryRouter.get('/locations', P('inventory:read'), validate(v.listLocationsSchema), asyncHandler(c.listLocations));
inventoryRouter.post('/locations', P('inventory:write'), validate(v.createLocationSchema), asyncHandler(c.createLocation));
inventoryRouter.get('/parts', P('inventory:read'), validate(v.listSparePartsSchema), asyncHandler(c.listSpareParts));
inventoryRouter.post('/parts', P('inventory:write'), validate(v.createSparePartSchema), asyncHandler(c.createSparePart));

// Part requests (read)
inventoryRouter.get('/part-requests', P('inventory:read'), validate(v.listPartRequestsSchema), asyncHandler(c.listPartRequests));

// Ledger operations
inventoryRouter.post('/inward', P('inventory:write'), validate(v.inwardSchema), asyncHandler(c.inward));
inventoryRouter.post('/transfer', P('inventory:write'), validate(v.transferSchema), asyncHandler(c.transfer));
inventoryRouter.post('/adjust', P('inventory:adjust'), validate(v.adjustSchema), asyncHandler(c.adjust));
inventoryRouter.post('/part-requests/:partRequestId/consume', P('inventory:issue'), validate(v.consumePartSchema), asyncHandler(c.consumePart));

// Outward / returns / condition
inventoryRouter.post('/issue-to-technician', P('inventory:issue'), validate(v.issueToTechnicianSchema), asyncHandler(c.issueToTechnician));
inventoryRouter.post('/return-from-technician', P('inventory:issue'), validate(v.returnFromTechnicianSchema), asyncHandler(c.returnFromTechnician));
inventoryRouter.post('/defective-receive', P('inventory:write'), validate(v.defectiveReceiveSchema), asyncHandler(c.defectiveReceive));
inventoryRouter.post('/change-condition', P('inventory:adjust'), validate(v.changeConditionSchema), asyncHandler(c.changeCondition));

// Reads
inventoryRouter.get('/balances', P('inventory:read'), validate(v.balancesQuerySchema), asyncHandler(c.balances));
inventoryRouter.get('/movements', P('inventory:read'), validate(v.movementsQuerySchema), asyncHandler(c.movements));

// Reconciliation
inventoryRouter.get('/reconciliations', P('inventory:read'), validate(v.listReconciliationsSchema), asyncHandler(c.listReconciliations));
inventoryRouter.post('/reconciliations', P('inventory:adjust'), validate(v.openReconSchema), asyncHandler(c.openRecon));
inventoryRouter.post('/reconciliations/:reconciliationId/counts', P('inventory:adjust'), validate(v.countSchema), asyncHandler(c.addCount));
inventoryRouter.post('/reconciliations/:reconciliationId/close', P('inventory:adjust'), validate(v.reconIdParam), asyncHandler(c.closeRecon));

export default inventoryRouter;
