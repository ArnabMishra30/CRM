/**
 * Product master routes. Permissions:
 *   product:read   list/view sellable products + compatible parts
 *   product:write  create/edit/discontinue, link/unlink compatible parts
 * Global reference data (not branch-scoped), like the parts master.
 */
import { Router } from 'express';
import { productController as c } from './product.controller.js';
import * as v from './product.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const productRouter = Router();
productRouter.use(authenticate);
const P = requirePermission;

productRouter.get('/', P('product:read'), validate(v.listProductsSchema), asyncHandler(c.list));
productRouter.post('/', P('product:write'), validate(v.createProductSchema), asyncHandler(c.create));
productRouter.get('/:id', P('product:read'), validate(v.productIdParam), asyncHandler(c.get));
productRouter.patch('/:id', P('product:write'), validate(v.updateProductSchema), asyncHandler(c.update));
productRouter.post('/:id/discontinue', P('product:write'), validate(v.productIdParam), asyncHandler(c.discontinue));
productRouter.post('/:id/restore', P('product:write'), validate(v.productIdParam), asyncHandler(c.restore));
productRouter.post('/:id/parts', P('product:write'), validate(v.linkPartSchema), asyncHandler(c.addPart));
productRouter.delete('/:id/parts/:bomId', P('product:write'), validate(v.unlinkPartSchema), asyncHandler(c.removePart));

export default productRouter;
