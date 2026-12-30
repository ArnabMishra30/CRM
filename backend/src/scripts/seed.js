/**
 * Idempotent seed: permission catalogue, role TEMPLATES, number sequences, and
 * an optional bootstrap admin.
 *
 * Roles here are TEMPLATES, not hardcoded authorization. The app never checks a
 * role name; it checks permissions. An operator can edit any role's permissions
 * and scopes after seeding (see /api/v1/rbac). The five templates — admin,
 * manager, support, dealer, technician — are a sensible starting point only.
 *
 * Run: `npm run db:seed` (requires a reachable DATABASE_URL).
 */
import { prisma, connectDatabase, disconnectDatabase } from '../database/prismaClient.js';
import { hashPassword } from '../lib/password.js';
import { config } from '../config/index.js';
import { logger } from '../lib/logger.js';

const log = logger.child({ module: 'seed' });

// --- Permission catalogue -----------------------------------------------------
// `module:action`. `sensitive` flags HR/financial/PII/merge permissions.
const CONCRETE_PERMISSIONS = [
  ['rbac:read', false], ['rbac:manage', true],
  ['customer:read', false], ['customer:write', false], ['customer:merge', true],
  ['complaint:read', false], ['complaint:write', false], ['complaint:validate', false],
  ['complaint:assign', false], ['complaint:work', false], ['complaint:verify', false],
  ['complaint:parts', false], ['complaint:close', false], ['complaint:cancel', false],
  ['complaint:reopen', false], ['complaint:escalate', false],
  ['inventory:read', false], ['inventory:write', false], ['inventory:issue', false], ['inventory:adjust', true],
  ['amc:read', false], ['amc:write', false],
  ['claim:read', false], ['claim:write', false], ['claim:approve', true],
  ['finance:read', false], ['finance:write', true],
  ['finance:config:read', true], ['finance:config:write', true], ['finance:config:activate', true],
  ['technician:read', false], ['technician:write', false], ['technician:manage', false],
  ['report:read', false],
  ['hr:read', false], ['hr:write', false], ['hr:salary:read', true], ['hr:salary:write', true],
  ['audit:read', true],
  // Finished-product master (sellable products, distinct from the spare-parts master).
  ['product:read', false], ['product:write', false],
  // Technician-led quotations & sales.
  ['sales:read', false], ['sales:write', false],
  ['sales:discount:override', true], // apply a discount beyond the configured limit / below min selling price
  ['sales:cancel', true], // cancel/reverse a confirmed sale
  // Technician commission: own-view is SELF-scoped; config/approve are sensitive.
  ['commission:read', false], ['commission:config', true], ['commission:approve', true],
  // Technician payroll (salary/advances/deductions/monthly statements). Reads are
  // SELF-scoped via commission:read; config + processing are sensitive (admin).
  ['payroll:read', true], ['payroll:config', true], ['payroll:process', true],
];

const MODULES = ['rbac', 'customer', 'complaint', 'inventory', 'amc', 'claim', 'finance', 'technician', 'report', 'hr', 'audit', 'product', 'sales', 'commission', 'payroll'];

// --- Role templates -----------------------------------------------------------
const ROLE_TEMPLATES = [
  { key: 'admin', name: 'Administrator', description: 'Full access. Edit before production use.', permissions: ['*'] },
  {
    key: 'manager',
    name: 'Service Manager',
    description: 'Operational + financial oversight.',
    permissions: ['customer:*', 'complaint:*', 'inventory:*', 'amc:*', 'claim:*', 'finance:*', 'technician:*', 'report:*', 'rbac:read', 'hr:read', 'audit:read', 'product:*', 'sales:*', 'commission:*', 'payroll:read'],
  },
  {
    key: 'support',
    name: 'Support Desk',
    description: 'Logs and triages complaints; manages customers.',
    permissions: ['customer:read', 'customer:write', 'complaint:read', 'complaint:write', 'complaint:validate', 'complaint:assign', 'complaint:escalate', 'amc:read', 'report:read', 'product:read', 'sales:read', 'commission:read'],
  },
  {
    key: 'dealer',
    name: 'Dealer',
    description: 'Dealer-scoped customer and complaint logging.',
    permissions: ['customer:read', 'customer:write', 'complaint:read', 'complaint:write', 'amc:read'],
  },
  {
    key: 'technician',
    name: 'Field Technician',
    description: 'Works assigned complaints: visits, OTP, reports, part requests, quotations & sales.',
    permissions: ['complaint:read', 'complaint:work', 'inventory:read', 'product:read', 'sales:read', 'sales:write', 'commission:read'],
  },
];

const NUMBER_SEQUENCES = [
  ['CUSTOMER', 'CUST', '{prefix}{seq:6}'],
  ['COMPLAINT', 'CMP', '{prefix}{yy}{mm}{seq:6}'],
  ['ESCALATION', 'ESC', '{prefix}{yy}{mm}{seq:5}'],
  ['STOCKMOVE', 'SM', '{prefix}{yy}{mm}{seq:6}'],
  ['RECON', 'RC', '{prefix}{yy}{mm}{seq:5}'],
  ['PI', 'PI', '{prefix}{yy}{mm}{seq:5}'],
  ['INVOICE', 'INV', '{prefix}{yy}{mm}{seq:5}'],
  ['CREDITNOTE', 'CN', '{prefix}{yy}{mm}{seq:5}'],
  ['PAYMENT', 'PMT', '{prefix}{yy}{mm}{seq:6}'],
  ['AMCORD', 'AO', '{prefix}{yy}{mm}{seq:5}'],
  ['AMC', 'AMC', '{prefix}{yy}{seq:6}'],
  ['AMCLEAD', 'AL', '{prefix}{yy}{mm}{seq:5}'],
  ['EMPLOYEE', 'EMP', '{prefix}{seq:5}'],
  ['QUOTE', 'QT', '{prefix}{yy}{mm}{seq:6}'],
  ['SALE', 'SO', '{prefix}{yy}{mm}{seq:6}'],
  ['SALEINV', 'SINV', '{prefix}{yy}{mm}{seq:6}'],
];

async function seedPermissions() {
  // Superuser + per-module wildcards + concrete permissions.
  const rows = [
    { key: '*', module: 'system', action: 'all', isSensitive: true, description: 'Superuser — all permissions' },
    ...MODULES.map((m) => ({ key: `${m}:*`, module: m, action: '*', isSensitive: m === 'hr' || m === 'finance', description: `All ${m} actions` })),
    ...CONCRETE_PERMISSIONS.map(([key, sensitive]) => {
      const [module, ...rest] = key.split(':');
      return { key, module, action: rest.join(':'), isSensitive: sensitive, description: key };
    }),
  ];
  for (const r of rows) {
    await prisma.permission.upsert({ where: { key: r.key }, create: r, update: { module: r.module, action: r.action, isSensitive: r.isSensitive } });
  }
  log.info({ count: rows.length }, 'permissions seeded');
}

async function seedRoles() {
  for (const t of ROLE_TEMPLATES) {
    const role = await prisma.role.upsert({
      where: { key: t.key },
      create: { key: t.key, name: t.name, description: t.description, isSystem: true, isAssignable: true },
      update: { name: t.name, description: t.description },
    });
    const perms = await prisma.permission.findMany({ where: { key: { in: t.permissions } }, select: { id: true } });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })), skipDuplicates: true });
    log.info({ role: t.key, permissions: perms.length }, 'role template seeded');
  }
}

async function seedSequences() {
  for (const [key, prefix, pattern] of NUMBER_SEQUENCES) {
    await prisma.numberSequence.upsert({ where: { key }, create: { key, prefix, pattern, nextValue: BigInt(1) }, update: { prefix, pattern } });
  }
  log.info({ count: NUMBER_SEQUENCES.length }, 'number sequences seeded');
}

async function seedAdmin() {
  if (!config.seed.adminEmail || !config.seed.adminPassword) {
    log.warn('SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set — skipping bootstrap admin');
    return;
  }
  const existing = await prisma.user.findFirst({ where: { email: config.seed.adminEmail } });
  if (existing) {
    log.info({ email: config.seed.adminEmail }, 'bootstrap admin already exists — skipping');
    return;
  }
  const passwordHash = await hashPassword(config.seed.adminPassword);
  const adminRole = await prisma.role.findUnique({ where: { key: 'admin' }, select: { id: true } });

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: config.seed.adminEmail,
        fullName: 'Bootstrap Administrator',
        passwordHash,
        principalType: 'INTERNAL',
        status: 'ACTIVE',
        mustResetPwd: true, // force change on first login
        isSystem: false,
      },
    });
    await tx.userRole.create({ data: { userId: user.id, roleId: adminRole.id } });
    await tx.scopeGrant.create({ data: { userId: user.id, scopeType: 'GLOBAL' } });
    log.info({ email: config.seed.adminEmail }, 'bootstrap admin created (mustResetPwd=true)');
  });
}

async function main() {
  await connectDatabase();
  await seedPermissions();
  await seedRoles();
  await seedSequences();
  await seedAdmin();
  log.info('seed complete');
}

main()
  .catch((err) => {
    log.error({ err }, 'seed failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
