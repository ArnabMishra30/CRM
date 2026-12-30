import { customerService } from './customer.service.js';
import { sendSuccess, sendCreated, paginationMeta } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';

export const customerController = {
  async create(req, res) {
    const result = await customerService.create(auditContextFromRequest(req), req.body, req.user);
    sendCreated(res, result);
  },

  async get(req, res) {
    const customer = await customerService.getById(req.user, req.params.id);
    sendSuccess(res, customer);
  },

  async list(req, res) {
    const { rows, total, page, pageSize } = await customerService.list(req.user, req.validatedQuery);
    sendSuccess(res, rows, { meta: paginationMeta({ total, page, pageSize }) });
  },

  async update(req, res) {
    const customer = await customerService.update(auditContextFromRequest(req), req.user, req.params.id, req.body);
    sendSuccess(res, customer);
  },

  async duplicates(req, res) {
    const matches = await customerService.findDuplicates(req.user, req.validatedQuery.phone);
    sendSuccess(res, { matches });
  },

  async addAddress(req, res) {
    const address = await customerService.addAddress(auditContextFromRequest(req), req.user, req.params.id, req.body);
    sendCreated(res, address);
  },

  async addContact(req, res) {
    const contact = await customerService.addContact(auditContextFromRequest(req), req.user, req.params.id, req.body);
    sendCreated(res, contact);
  },

  async addProduct(req, res) {
    const product = await customerService.addProduct(auditContextFromRequest(req), req.user, req.params.id, req.body);
    sendCreated(res, product);
  },

  async merge(req, res) {
    const result = await customerService.merge(auditContextFromRequest(req), req.user, req.body);
    sendCreated(res, result);
  },
};

export default customerController;
