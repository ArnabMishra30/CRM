/**
 * Claims & financial routes. Permissions:
 *   claim:read     read claims
 *   claim:write    create eligible, submit, resubmit, exclude
 *   claim:approve  SSI approve / reject / mark claimed
 *   finance:read   read invoices
 *   finance:write  proforma, tax invoice, revision, credit note, payment
 * Scope is by branch, enforced in the services.
 */
import { Router } from 'express';
import { claimController as c } from './claim.controller.js';
import * as v from './claim.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const claimRouter = Router();
claimRouter.use(authenticate);
const P = requirePermission;

// Claims
claimRouter.get('/', P('claim:read'), validate(v.listClaimsSchema), asyncHandler(c.list));
claimRouter.post('/', P('claim:write'), validate(v.createEligibleSchema), asyncHandler(c.createEligible));
// Literal finance-document list routes MUST precede the `/:id` claim route,
// otherwise Express matches `/proformas` and `/invoices` as a claim id.
claimRouter.get('/proformas', P('finance:read'), validate(v.listProformasSchema), asyncHandler(c.listProformas));
claimRouter.get('/invoices', P('finance:read'), validate(v.listInvoicesSchema), asyncHandler(c.listInvoices));
claimRouter.get('/:id', P('claim:read'), validate(v.claimIdParam), asyncHandler(c.get));
claimRouter.post('/:id/submit', P('claim:write'), validate(v.claimIdParam), asyncHandler(c.submit));
claimRouter.post('/:id/resubmit', P('claim:write'), validate(v.noteSchema), asyncHandler(c.resubmit));
claimRouter.post('/:id/exclude', P('claim:write'), validate(v.reasonNoteSchema), asyncHandler(c.exclude));
claimRouter.post('/:id/ssi-approve', P('claim:approve'), validate(v.claimIdParam), asyncHandler(c.ssiApprove));
claimRouter.post('/:id/ssi-reject', P('claim:approve'), validate(v.reasonNoteSchema), asyncHandler(c.ssiReject));
claimRouter.post('/:id/mark-claimed', P('claim:approve'), validate(v.claimIdParam), asyncHandler(c.markClaimed));

// Financial documents (the two list GETs are registered above, before `/:id`)
claimRouter.post('/proformas', P('finance:write'), validate(v.generateProformaSchema), asyncHandler(c.generateProforma));
claimRouter.get('/proformas/:proformaInvoiceId', P('finance:read'), validate(v.proformaIdParam), asyncHandler(c.getProforma));
claimRouter.post('/proformas/:proformaInvoiceId/invoice', P('finance:write'), validate(v.issueInvoiceSchema), asyncHandler(c.issueInvoice));
claimRouter.get('/invoices/:taxInvoiceId', P('finance:read'), validate(v.invoiceIdParam), asyncHandler(c.getInvoice));
claimRouter.post('/invoices/:taxInvoiceId/revise', P('finance:write'), validate(v.reviseInvoiceSchema), asyncHandler(c.reviseInvoice));
claimRouter.post('/invoices/:taxInvoiceId/credit-notes', P('finance:write'), validate(v.creditNoteSchema), asyncHandler(c.creditNote));
claimRouter.post('/invoices/:taxInvoiceId/payments', P('finance:write'), validate(v.paymentSchema), asyncHandler(c.payment));

export default claimRouter;
