/**
 * Commission routes. Permissions:
 *   commission:read     view entries + summary (SELF-scoped for technicians)
 *   commission:config   create/edit/activate rules
 *   commission:approve  approve / pay / hold / mark-eligible entries
 * Rule config and settlement are sensitive; entry visibility is scope-limited in
 * the service (a technician sees only their own entries).
 */
import { Router } from 'express';
import { commissionController as c } from './commission.controller.js';
import * as v from './commission.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const commissionRouter = Router();
commissionRouter.use(authenticate);
const P = requirePermission;

// Rules (literal paths before any `/:id` on the same segment are not an issue
// here because rules live under /rules and entries under /entries).
commissionRouter.get('/rules', P('commission:read'), validate(v.listRulesSchema), asyncHandler(c.listRules));
commissionRouter.post('/rules', P('commission:config'), validate(v.createRuleSchema), asyncHandler(c.createRule));
commissionRouter.get('/rules/:id', P('commission:read'), validate(v.ruleIdParam), asyncHandler(c.getRule));
commissionRouter.patch('/rules/:id', P('commission:config'), validate(v.updateRuleSchema), asyncHandler(c.updateRule));
commissionRouter.post('/rules/:id/activate', P('commission:config'), validate(v.ruleIdParam), asyncHandler(c.activateRule));
commissionRouter.post('/rules/:id/deactivate', P('commission:config'), validate(v.ruleIdParam), asyncHandler(c.deactivateRule));

// Entries (ledger)
commissionRouter.get('/entries', P('commission:read'), validate(v.listEntriesSchema), asyncHandler(c.listEntries));
commissionRouter.get('/summary', P('commission:read'), validate(v.summarySchema), asyncHandler(c.summary));
commissionRouter.get('/earnings', P('commission:read'), validate(v.earningsViewSchema), asyncHandler(c.earningsView));
// Admin-created bonuses (performance / special / other). Config-level permission.
commissionRouter.post('/earnings', P('commission:config'), validate(v.createEarningSchema), asyncHandler(c.createEarning));
commissionRouter.post('/entries/:id/eligible', P('commission:approve'), validate(v.entryIdParam), asyncHandler(c.markEligible));
commissionRouter.post('/entries/:id/approve', P('commission:approve'), validate(v.entryIdParam), asyncHandler(c.approve));
commissionRouter.post('/entries/:id/pay', P('commission:approve'), validate(v.paySchema), asyncHandler(c.pay));
commissionRouter.post('/entries/:id/hold', P('commission:approve'), validate(v.holdSchema), asyncHandler(c.hold));

export default commissionRouter;
