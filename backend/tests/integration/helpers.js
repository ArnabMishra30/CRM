/**
 * Integration-test helpers: database reset (owner role) and fixture builders.
 *
 * - The app under test connects as the restricted runtime role (soms_app) via
 *   DATABASE_URL (vitest maps TEST_DATABASE_URL -> DATABASE_URL). That role
 *   cannot UPDATE/DELETE ledger tables, so truncation between runs uses a
 *   SEPARATE owner connection (TEST_OWNER_DATABASE_URL, falling back to
 *   TEST_DATABASE_URL when the app role happens to be the owner).
 * - Fixtures use the app's own services where a real code path matters
 *   (customers, complaints); master data is created directly.
 *
 * NEVER point TEST_DATABASE_URL at a non-disposable database: resetDatabase()
 * TRUNCATEs every table.
 */
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../../src/lib/password.js';

export const HAS_DB = Boolean(process.env.TEST_DATABASE_URL);
export const TEST_PASSWORD = 'Str0ng#Passw0rd1';

let _owner;
export function ownerClient() {
  if (!_owner) {
    const url = process.env.TEST_OWNER_DATABASE_URL || process.env.TEST_DATABASE_URL;
    _owner = new PrismaClient({ datasources: { db: { url } } });
  }
  return _owner;
}

export async function resetDatabase() {
  const db = ownerClient();
  const rows = await db.$queryRawUnsafe(
    `SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations'`,
  );
  const list = rows.map((r) => `"${r.tablename}"`).join(', ');
  if (list) await db.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

export async function disposeOwner() {
  if (_owner) await _owner.$disconnect();
  _owner = undefined;
}

export const uid = (p = 'x') => `${p}_${randomUUID().slice(0, 8)}`;
export const actorFor = (user) => ({ actorUserId: user.id, actorRole: user.primaryRoleKey ?? null });

// --- master data -----------------------------------------------------------
export async function makeOrgBranch(prisma, overrides = {}) {
  const org = await prisma.organization.create({ data: { code: uid('ORG'), name: 'Org' } });
  const branch = await prisma.branch.create({
    data: { organizationId: org.id, code: uid('BR'), name: overrides.name ?? 'Branch', ...overrides },
  });
  return { org, branch };
}

export function makeDealer(prisma, overrides = {}) {
  return prisma.dealer.create({ data: { code: uid('DL'), name: 'Dealer', ...overrides } });
}

export async function makeUser(prisma, overrides = {}) {
  const passwordHash = await hashPassword(overrides.password ?? TEST_PASSWORD);
  return prisma.user.create({
    data: {
      email: overrides.email ?? `${uid('u')}@example.com`,
      fullName: overrides.fullName ?? 'Test User',
      passwordHash,
      status: overrides.status ?? 'ACTIVE',
      principalType: overrides.principalType ?? 'INTERNAL',
      dealerId: overrides.dealerId ?? null,
      homeBranchId: overrides.homeBranchId ?? null,
      mustResetPwd: overrides.mustResetPwd ?? false,
    },
  });
}

export async function makePermission(prisma, key, isSensitive = false) {
  const [module, action] = key.split(':');
  return prisma.permission.upsert({
    where: { key },
    create: { key, module: module ?? 'system', action: action ?? 'all', isSensitive },
    update: {},
  });
}

export async function makeRole(prisma, key, permissionKeys = [], extra = {}) {
  const role = await prisma.role.upsert({
    where: { key },
    create: { key, name: extra.name ?? key, isSystem: extra.isSystem ?? false, isAssignable: extra.isAssignable ?? true },
    update: {},
  });
  for (const k of permissionKeys) {
    const p = await makePermission(prisma, k, k.includes('salary'));
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId: p.id } },
      create: { roleId: role.id, permissionId: p.id },
      update: {},
    });
  }
  return role;
}

export async function assignRole(prisma, userId, roleId) {
  await prisma.userRole.upsert({ where: { userId_roleId: { userId, roleId } }, create: { userId, roleId }, update: {} });
}

export async function grantScope(prisma, userId, scopeType, dims = {}) {
  const where = {
    userId,
    scopeType,
    branchId: dims.branchId ?? null,
    dealerId: dims.dealerId ?? null,
    refId: dims.refId ?? null,
  };
  return (await prisma.scopeGrant.findFirst({ where })) ?? prisma.scopeGrant.create({ data: where });
}

/** Build the live auth context (same object attached to req.user). */
export async function authContext(userId) {
  const { rbacService } = await import('../../src/modules/rbac/rbac.service.js');
  return rbacService.getAuthContext(userId);
}

/** A GLOBAL admin (role '*', GLOBAL scope) usable to build fixtures via services. */
export async function makeGlobalAdmin(prisma, overrides = {}) {
  const user = await makeUser(prisma, { ...overrides });
  const role = await makeRole(prisma, 'admin', ['*'], { isSystem: true });
  await assignRole(prisma, user.id, role.id);
  await grantScope(prisma, user.id, 'GLOBAL');
  return { user, ctx: await authContext(user.id) };
}

export async function makeTechnician(prisma, { branchId, userOverrides = {} } = {}) {
  const user = await makeUser(prisma, { principalType: 'TECHNICIAN', homeBranchId: branchId ?? null, ...userOverrides });
  const technician = await prisma.technician.create({
    data: { userId: user.id, branchId: branchId ?? null, code: uid('TECH') },
  });
  return { user, technician };
}

export function makeComplaintType(prisma, overrides = {}) {
  return prisma.complaintType.create({ data: { code: uid('CT'), name: 'Type', ...overrides } });
}

export function makeSlaPolicy(prisma, overrides = {}) {
  return prisma.slaPolicy.create({
    data: {
      name: overrides.name ?? 'Default SLA',
      isActive: overrides.isActive ?? true,
      validFrom: overrides.validFrom ?? new Date(Date.now() - 86_400_000),
      complaintTypeId: overrides.complaintTypeId ?? null,
      priority: overrides.priority ?? null,
      responseMinutes: overrides.responseMinutes ?? 120,
      resolutionHours: overrides.resolutionHours ?? 48,
    },
  });
}

export async function makeProductModel(prisma, overrides = {}) {
  const category = await prisma.productCategory.create({ data: { code: uid('PC'), name: 'Category' } });
  const model = await prisma.productModel.create({
    data: { code: uid('PM'), name: 'Model', categoryId: category.id, ...overrides },
  });
  return { category, model };
}

export function makeCustomerProduct(prisma, { customerId, productModelId, warrantyEnd = null }) {
  return prisma.customerProduct.create({ data: { customerId, productModelId, warrantyEnd } });
}

export async function makePayoutMatrix(prisma, rules = [], overrides = {}) {
  const matrix = await prisma.payoutMatrix.create({
    data: {
      name: overrides.name ?? uid('Matrix'),
      version: overrides.version ?? 1,
      status: 'ACTIVE',
      effectiveFrom: overrides.effectiveFrom ?? new Date(Date.now() - 86_400_000),
      effectiveTo: overrides.effectiveTo ?? null,
    },
  });
  for (const r of rules) {
    await prisma.payoutMatrixRule.create({
      data: {
        payoutMatrixId: matrix.id,
        payoutAmount: r.payoutAmount,
        warrantyStatus: r.warrantyStatus ?? 'IN',
        complaintTypeId: r.complaintTypeId ?? null,
        productCategoryId: r.productCategoryId ?? null,
        companyCodeId: r.companyCodeId ?? null,
        locationId: r.locationId ?? null,
      },
    });
  }
  return prisma.payoutMatrix.findUnique({ where: { id: matrix.id }, include: { rules: true } });
}

export function makeGstConfig(prisma, overrides = {}) {
  return prisma.gstTaxConfig.create({
    data: {
      name: overrides.name ?? 'GST 18',
      isActive: overrides.isActive ?? true,
      effectiveFrom: overrides.effectiveFrom ?? new Date(Date.now() - 86_400_000),
      cgstRate: overrides.cgstRate ?? '9.000',
      sgstRate: overrides.sgstRate ?? '9.000',
      igstRate: overrides.igstRate ?? '18.000',
      hsnCode: overrides.hsnCode ?? null,
    },
  });
}

export function makeBillingEntity(prisma, overrides = {}) {
  return prisma.billingEntity.create({ data: { name: overrides.name ?? 'Principal Pvt Ltd', ...overrides } });
}

export function makeLocation(prisma, { branchId = null, type = 'BRANCH_STORE' } = {}) {
  return prisma.inventoryLocation.create({ data: { code: uid('LOC'), name: 'Store', type, branchId } });
}

export function makeSparePart(prisma, overrides = {}) {
  return prisma.sparePart.create({ data: { partCode: uid('SP'), name: 'Spare', ...overrides } });
}

export function makeAmcPlan(prisma, overrides = {}) {
  return prisma.amcPlan.create({
    data: {
      code: uid('AMC'),
      name: 'Plan',
      durationMonths: overrides.durationMonths ?? 12,
      price: overrides.price ?? '1000.00',
      isActive: overrides.isActive ?? true,
    },
  });
}
