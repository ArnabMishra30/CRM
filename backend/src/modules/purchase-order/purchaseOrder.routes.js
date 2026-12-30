/**
 * Purchase-order routes. Permissions:
 *   inventory:read    list / detail
 *   inventory:write   create / submit / receive
 *   inventory:adjust  approve / cancel (authorizing actions)
 * Record-level scope is by branch, enforced in the service.
 */
import { Router } from 'express';
import { purchaseOrderController as c } from './purchaseOrder.controller.js';
import * as v from './purchaseOrder.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const purchaseOrderRouter = Router();
purchaseOrderRouter.use(authenticate);
const P = requirePermission;

purchaseOrderRouter.get('/', P('inventory:read'), validate(v.listPoSchema), asyncHandler(c.list));
purchaseOrderRouter.post('/', P('inventory:write'), validate(v.createPoSchema), asyncHandler(c.create));
purchaseOrderRouter.get('/:id', P('inventory:read'), validate(v.poIdParam), asyncHandler(c.get));
purchaseOrderRouter.post('/:id/submit', P('inventory:write'), validate(v.poIdParam), asyncHandler(c.submit));
purchaseOrderRouter.post('/:id/approve', P('inventory:adjust'), validate(v.poIdParam), asyncHandler(c.approve));
purchaseOrderRouter.post('/:id/cancel', P('inventory:adjust'), validate(v.cancelPoSchema), asyncHandler(c.cancel));
purchaseOrderRouter.post('/:id/receive', P('inventory:write'), validate(v.receivePoSchema), asyncHandler(c.receive));

export default purchaseOrderRouter;
