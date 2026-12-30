/**
 * Financial-configuration data access: billing entities, GST tax configs, and
 * the versioned SSI payout matrix (+ rules). Read + write; historical snapshots
 * on issued invoices / claims are never touched here (those live on their own
 * immutable rows).
 */
import { prisma } from '../../database/prismaClient.js';

export const financeConfigRepository = {
  // --- Billing entities ------------------------------------------------------
  listBillingEntities(client = prisma) {
    return client.billingEntity.findMany({ orderBy: { name: 'asc' } });
  },
  createBillingEntity(data, client = prisma) {
    return client.billingEntity.create({ data });
  },
  findBillingEntity(id, client = prisma) {
    return client.billingEntity.findUnique({ where: { id } });
  },
  updateBillingEntity(id, data, client = prisma) {
    return client.billingEntity.update({ where: { id }, data });
  },
  findDefaultBillingEntity(client = prisma) {
    return client.billingEntity.findFirst({ where: { isDefault: true }, orderBy: { createdAt: 'asc' } });
  },
  clearOtherDefaults(exceptId, client = prisma) {
    return client.billingEntity.updateMany({ where: { isDefault: true, NOT: { id: exceptId } }, data: { isDefault: false } });
  },

  // --- GST tax configs -------------------------------------------------------
  listGstConfigs(client = prisma) {
    return client.gstTaxConfig.findMany({ orderBy: [{ isActive: 'desc' }, { effectiveFrom: 'desc' }] });
  },
  createGstConfig(data, client = prisma) {
    return client.gstTaxConfig.create({ data });
  },
  findGstConfig(id, client = prisma) {
    return client.gstTaxConfig.findUnique({ where: { id } });
  },
  updateGstConfig(id, data, client = prisma) {
    return client.gstTaxConfig.update({ where: { id }, data });
  },

  // --- Payout matrix ---------------------------------------------------------
  listMatrices(client = prisma) {
    return client.payoutMatrix.findMany({
      orderBy: [{ name: 'asc' }, { version: 'desc' }],
      include: { _count: { select: { rules: true, claimLines: true } } },
    });
  },
  findMatrix(id, client = prisma) {
    return client.payoutMatrix.findUnique({
      where: { id },
      include: {
        rules: {
          include: {
            complaintType: { select: { id: true, code: true, name: true } },
            productCategory: { select: { id: true, code: true, name: true } },
          },
        },
        _count: { select: { claimLines: true } },
      },
    });
  },
  maxVersionForName(name, client = prisma) {
    return client.payoutMatrix.aggregate({ where: { name }, _max: { version: true } });
  },
  createMatrix(data, client = prisma) {
    return client.payoutMatrix.create({ data });
  },
  updateMatrix(id, data, client = prisma) {
    return client.payoutMatrix.update({ where: { id }, data });
  },
  listActiveMatrices(client = prisma) {
    return client.payoutMatrix.findMany({ where: { status: 'ACTIVE' } });
  },

  // --- Payout rules ----------------------------------------------------------
  createRule(data, client = prisma) {
    return client.payoutMatrixRule.create({ data });
  },
  findRule(id, client = prisma) {
    return client.payoutMatrixRule.findUnique({ where: { id } });
  },
  updateRule(id, data, client = prisma) {
    return client.payoutMatrixRule.update({ where: { id }, data });
  },
  deleteRule(id, client = prisma) {
    return client.payoutMatrixRule.delete({ where: { id } });
  },
  rulesForMatrix(payoutMatrixId, client = prisma) {
    return client.payoutMatrixRule.findMany({ where: { payoutMatrixId } });
  },
};

export default financeConfigRepository;
