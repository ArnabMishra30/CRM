/**
 * Customer routes. Reads require customer:read; writes customer:write; the
 * merge requires the distinct, sensitive customer:merge permission. Record-level
 * scope is enforced inside the service for every operation.
 */
import { Router } from 'express';
import { customerController } from './customer.controller.js';
import {
  idParam,
  createCustomerSchema,
  updateCustomerSchema,
  listCustomerSchema,
  duplicatesSchema,
  addressSchema,
  contactSchema,
  productSchema,
  mergeSchema,
} from './customer.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const customerRouter = Router();
customerRouter.use(authenticate);

customerRouter.get('/duplicates', requirePermission('customer:read'), validate(duplicatesSchema), asyncHandler(customerController.duplicates));
customerRouter.post('/merge', requirePermission('customer:merge'), validate(mergeSchema), asyncHandler(customerController.merge));

customerRouter.get('/', requirePermission('customer:read'), validate(listCustomerSchema), asyncHandler(customerController.list));
customerRouter.post('/', requirePermission('customer:write'), validate(createCustomerSchema), asyncHandler(customerController.create));
customerRouter.get('/:id', requirePermission('customer:read'), validate(idParam), asyncHandler(customerController.get));
customerRouter.patch('/:id', requirePermission('customer:write'), validate(updateCustomerSchema), asyncHandler(customerController.update));

customerRouter.post('/:id/addresses', requirePermission('customer:write'), validate(addressSchema), asyncHandler(customerController.addAddress));
customerRouter.post('/:id/contacts', requirePermission('customer:write'), validate(contactSchema), asyncHandler(customerController.addContact));
customerRouter.post('/:id/products', requirePermission('customer:write'), validate(productSchema), asyncHandler(customerController.addProduct));

export default customerRouter;
