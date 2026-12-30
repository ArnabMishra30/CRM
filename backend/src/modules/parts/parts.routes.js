/**
 * Parts master-data routes. Permissions:
 *   inventory:read    part/model/BOM/alternate/e-catalogue reads + catalogue search
 *   inventory:write   create/edit/discontinue, BOM + alternate + e-catalogue edits
 * Parts master data is global reference data (not branch-scoped).
 */
import { Router } from 'express';
import { partsController as c } from './parts.controller.js';
import * as v from './parts.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { requirePermission } from '../../middlewares/authorize.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const partsRouter = Router();
partsRouter.use(authenticate);
const P = requirePermission;

// Catalogue search (literal, before :id)
partsRouter.get('/catalogue', P('inventory:read'), validate(v.catalogueSchema), asyncHandler(c.catalogue));

// Model master
partsRouter.get('/models', P('inventory:read'), validate(v.listModelsSchema), asyncHandler(c.listModels));
partsRouter.post('/models', P('inventory:write'), validate(v.createModelSchema), asyncHandler(c.createModel));
partsRouter.get('/models/:id', P('inventory:read'), validate(v.modelIdParam), asyncHandler(c.getModel));
partsRouter.patch('/models/:id', P('inventory:write'), validate(v.updateModelSchema), asyncHandler(c.updateModel));
partsRouter.get('/models/:id/bom', P('inventory:read'), validate(v.modelIdParam), asyncHandler(c.listBom));
partsRouter.post('/models/:id/bom', P('inventory:write'), validate(v.addBomSchema), asyncHandler(c.addBom));
partsRouter.get('/models/:id/ecatalogue', P('inventory:read'), validate(v.modelIdParam), asyncHandler(c.listEcatalogue));
partsRouter.post('/models/:id/ecatalogue', P('inventory:write'), validate(v.addEcatalogueSchema), asyncHandler(c.addEcatalogue));

// BOM + alternate deletions (literal prefixes, before :id)
partsRouter.delete('/bom/:bomId', P('inventory:write'), validate(v.bomIdParam), asyncHandler(c.removeBom));
partsRouter.delete('/alternates/:altId', P('inventory:write'), validate(v.alternateIdParam), asyncHandler(c.removeAlternate));

// Part master
partsRouter.get('/:id', P('inventory:read'), validate(v.partIdParam), asyncHandler(c.getPart));
partsRouter.patch('/:id', P('inventory:write'), validate(v.updatePartSchema), asyncHandler(c.updatePart));
partsRouter.post('/:id/discontinue', P('inventory:write'), validate(v.discontinuePartSchema), asyncHandler(c.discontinuePart));
partsRouter.post('/:id/restore', P('inventory:write'), validate(v.partIdParam), asyncHandler(c.restorePart));
partsRouter.get('/:id/alternates', P('inventory:read'), validate(v.partIdParam), asyncHandler(c.listAlternates));
partsRouter.post('/:id/alternates', P('inventory:write'), validate(v.addAlternateSchema), asyncHandler(c.addAlternate));

export default partsRouter;
