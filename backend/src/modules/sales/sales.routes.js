/**
 * Sales routes (quotations + sales). Permissions:
 *   sales:read              list/view quotations & sales (SELF-scoped for techs)
 *   sales:write             create/edit quotations, present/accept/reject,
 *                           create/confirm/invoice/pay/handover a sale
 *   sales:discount:override apply a discount beyond the item's configured limit
 *                           (checked in pricing, not a route gate)
 *   sales:cancel            cancel & reverse a sale
 * Record scope (branch / own-technician) is enforced in the services.
 */
import { Router } from 'express';
import { salesController as c } from './sales.controller.js';
import * as v from './sales.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const salesRouter = Router();
salesRouter.use(authenticate);
const P = requirePermission;

// Quotations
salesRouter.get('/quotations', P('sales:read'), validate(v.listQuotationsSchema), asyncHandler(c.listQuotations));
salesRouter.post('/quotations', P('sales:write'), validate(v.createQuotationSchema), asyncHandler(c.createQuotation));
salesRouter.get('/quotations/:id', P('sales:read'), validate(v.quotationIdParam), asyncHandler(c.getQuotation));
salesRouter.patch('/quotations/:id', P('sales:write'), validate(v.updateQuotationSchema), asyncHandler(c.updateQuotation));
salesRouter.post('/quotations/:id/present', P('sales:write'), validate(v.quotationIdParam), asyncHandler(c.presentQuotation));
salesRouter.post('/quotations/:id/accept', P('sales:write'), validate(v.acceptQuotationSchema), asyncHandler(c.acceptQuotation));
salesRouter.post('/quotations/:id/reject', P('sales:write'), validate(v.rejectQuotationSchema), asyncHandler(c.rejectQuotation));

// Sales
salesRouter.get('/', P('sales:read'), validate(v.listSalesSchema), asyncHandler(c.listSales));
salesRouter.post('/', P('sales:write'), validate(v.createSaleSchema), asyncHandler(c.createSale));
salesRouter.get('/:id', P('sales:read'), validate(v.saleIdParam), asyncHandler(c.getSale));
salesRouter.post('/:id/lines', P('sales:write'), validate(v.addSaleLinesSchema), asyncHandler(c.addSaleLines));
salesRouter.delete('/:id/lines/:lineId', P('sales:write'), validate(v.saleLineParam), asyncHandler(c.removeSaleLine));
salesRouter.post('/:id/confirm', P('sales:write'), validate(v.confirmSaleSchema), asyncHandler(c.confirmSale));
salesRouter.post('/:id/invoice', P('sales:write'), validate(v.invoiceSaleSchema), asyncHandler(c.invoiceSale));
salesRouter.post('/:id/payments', P('sales:write'), validate(v.salePaymentSchema), asyncHandler(c.paySale));
salesRouter.post('/:id/handovers', P('sales:write'), validate(v.handoverSchema), asyncHandler(c.handoverSale));
salesRouter.post('/:id/cancel', P('sales:cancel'), validate(v.cancelSaleSchema), asyncHandler(c.cancelSale));

export default salesRouter;
