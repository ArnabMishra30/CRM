/**
 * Read-only reference/config lists used to populate UI pickers and filters
 * (branches, service categories, complaint types, product models, SLA policies).
 *
 * These are non-sensitive master-data lists. They exist because creating a
 * complaint requires a branchId and the UI needs a branch directory to choose
 * from; the remaining lists use the same trivial read and turn free-text id
 * fields in the already-built forms into proper pickers. No writes live here —
 * configuration mutation remains out of scope until its own module is designed.
 */
import { prisma } from '../../database/prismaClient.js';

export const configService = {
  /**
   * Active branches, scope-aware: GLOBAL users see all; otherwise only the
   * branches the user holds a BRANCH scope grant for (plus their home branch).
   */
  async listBranches(user) {
    const where = { isActive: true };
    if (user && !user.scopes?.global) {
      const ids = new Set([...(user.scopes?.branchIds ?? [])]);
      if (user.homeBranchId) ids.add(user.homeBranchId);
      where.id = { in: ids.size ? [...ids] : ['__none__'] };
    }
    return prisma.branch.findMany({
      where,
      select: { id: true, code: true, name: true, city: true, state: true, organizationId: true },
      orderBy: { name: 'asc' },
    });
  },

  listServiceCategories() {
    return prisma.serviceCategory.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true },
      orderBy: { name: 'asc' },
    });
  },

  listComplaintTypes() {
    return prisma.complaintType.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true, defaultPriority: true, serviceCategoryId: true, isChargeableDefault: true },
      orderBy: { name: 'asc' },
    });
  },

  listProductModels({ q } = {}) {
    const where = { isActive: true };
    if (q && q.trim()) {
      where.OR = [
        { name: { contains: q.trim(), mode: 'insensitive' } },
        { code: { contains: q.trim(), mode: 'insensitive' } },
      ];
    }
    return prisma.productModel.findMany({
      where,
      select: { id: true, code: true, name: true, categoryId: true, brandId: true },
      orderBy: { name: 'asc' },
      take: 500,
    });
  },

  listSlaPolicies() {
    return prisma.slaPolicy.findMany({
      where: { isActive: true },
      select: { id: true, name: true, priority: true, responseMinutes: true, resolutionHours: true },
      orderBy: { name: 'asc' },
    });
  },
};

export default configService;
