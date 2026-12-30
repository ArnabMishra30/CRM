/**
 * Customer data access. Queries only; scope/merge rules live in the service.
 */
import { prisma } from '../../database/prismaClient.js';

const CUSTOMER_INCLUDE = {
  addresses: true,
  contacts: true,
  products: { include: { productModel: { select: { id: true, name: true, code: true } } } },
};

export const customerRepository = {
  create(data, client = prisma) {
    return client.customer.create({ data });
  },

  findById(id, client = prisma) {
    return client.customer.findFirst({
      where: { id, deletedAt: null },
      include: CUSTOMER_INCLUDE,
    });
  },

  findRawById(id, client = prisma) {
    return client.customer.findUnique({ where: { id } });
  },

  update(id, data, client = prisma) {
    return client.customer.update({ where: { id }, data });
  },

  async list({ where, skip, take, orderBy }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.customer.findMany({ where, skip, take, orderBy }),
      client.customer.count({ where }),
    ]);
    return { rows, total };
  },

  findByNormalizedPhone(normalizedPhone, client = prisma) {
    return client.customer.findMany({
      where: { normalizedPhone, deletedAt: null, status: { not: 'MERGED' } },
      select: { id: true, customerCode: true, fullName: true, primaryPhone: true, status: true, dealerId: true },
    });
  },

  findMergeByMergedId(mergedCustomerId, client = prisma) {
    return client.customerMerge.findUnique({ where: { mergedCustomerId } });
  },

  addAddress(data, client = prisma) {
    return client.customerAddress.create({ data });
  },

  addContact(data, client = prisma) {
    return client.customerContact.create({ data });
  },

  addProduct(data, client = prisma) {
    return client.customerProduct.create({ data });
  },

  findProductById(id, client = prisma) {
    return client.customerProduct.findUnique({ where: { id } });
  },
};

export default customerRepository;
