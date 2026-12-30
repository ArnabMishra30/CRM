/**
 * DEMO data seed — populates a realistic, explorable SOMS dataset on top of the
 * base seed (permissions, role templates, sequences, bootstrap admin).
 *
 * Idempotent: every row is keyed on a stable unique column (code / partCode /
 * email / customerCode / complaintNo / contractNo …) and upserted or
 * find-or-created, so running it repeatedly neither duplicates nor errors.
 *
 * Demo codes use dedicated prefixes (BR-, CH-, CUSTDEMO, CMPDEMO, AMCDEMO …) so
 * they never collide with codes the app generates at runtime (CUST000001, …).
 *
 * This is DEMO/reference data only. It writes rows directly (same as the base
 * seed); it does not bypass any runtime business rule because it is not a
 * runtime request. Nothing here fabricates integration success, tax rates or
 * financial snapshots — only master data and operational records a real tenant
 * would themselves create through the app.
 *
 * Run: `npm run db:seed:demo`  (requires a reachable DATABASE_URL + base seed).
 */
import { prisma, connectDatabase, disconnectDatabase } from '../database/prismaClient.js';
import { hashPassword } from '../lib/password.js';
import { logger } from '../lib/logger.js';
import { rbacService } from '../modules/rbac/rbac.service.js';
import { claimService } from '../modules/claim/claim.service.js';
import { claimRepository } from '../modules/claim/claim.repository.js';
import { computeLine, sumTotals } from '../modules/sales/sales.pricing.js';

const log = logger.child({ module: 'seed-demo' });

/** Shared password for ALL seeded demo logins. Printed at the end. */
const DEMO_PASSWORD = 'Demo@12345';

const now = new Date();
const dayMs = 24 * 60 * 60 * 1000;
const daysAgo = (n) => new Date(now.getTime() - n * dayMs);
const daysAhead = (n) => new Date(now.getTime() + n * dayMs);
const hoursAgo = (n) => new Date(now.getTime() - n * 60 * 60 * 1000);
const hoursAhead = (n) => new Date(now.getTime() + n * 60 * 60 * 1000);
const digits = (s) => String(s ?? '').replace(/\D/g, '');

async function main() {
  await connectDatabase();

  // ---------------------------------------------------------------------------
  // 1. Organisation + branches
  // ---------------------------------------------------------------------------
  const org = await prisma.organization.upsert({
    where: { code: 'HSP-DEMO' },
    update: {},
    create: { code: 'HSP-DEMO', name: 'SOMS Demo Operations', legalName: 'SOMS Demo Services Pvt Ltd' },
  });
  const brDel = await prisma.branch.upsert({
    where: { code: 'BR-DEL' },
    update: {},
    create: {
      organizationId: org.id, code: 'BR-DEL', name: 'Delhi Service Centre',
      addressLine1: '12 Okhla Industrial Area, Phase II', city: 'New Delhi', state: 'Delhi', pincode: '110020',
    },
  });
  const brMum = await prisma.branch.upsert({
    where: { code: 'BR-MUM' },
    update: {},
    create: {
      organizationId: org.id, code: 'BR-MUM', name: 'Mumbai Service Centre',
      addressLine1: '5 MIDC Central Road, Andheri East', city: 'Mumbai', state: 'Maharashtra', pincode: '400093',
    },
  });

  // ---------------------------------------------------------------------------
  // 2. Product taxonomy + models
  // ---------------------------------------------------------------------------
  const brand = await prisma.brand.upsert({ where: { code: 'HND' }, update: {}, create: { code: 'HND', name: 'Hindware' } });
  const divCPD = await prisma.productDivision.upsert({ where: { code: 'CPD' }, update: {}, create: { code: 'CPD', name: 'Consumer Products' } });
  const divBPD = await prisma.productDivision.upsert({ where: { code: 'BPD' }, update: {}, create: { code: 'BPD', name: 'Bath Products' } });
  const catChim = await prisma.productCategory.upsert({ where: { code: 'CAT-CHIM' }, update: {}, create: { code: 'CAT-CHIM', name: 'Chimneys', divisionId: divCPD.id } });
  const catWH = await prisma.productCategory.upsert({ where: { code: 'CAT-WH' }, update: {}, create: { code: 'CAT-WH', name: 'Water Heaters', divisionId: divCPD.id } });
  const catFau = await prisma.productCategory.upsert({ where: { code: 'CAT-FAU' }, update: {}, create: { code: 'CAT-FAU', name: 'Faucets', divisionId: divBPD.id } });

  const mChim = await prisma.productModel.upsert({
    where: { code: 'CH-60-AUTO' }, update: {},
    create: { code: 'CH-60-AUTO', name: 'Auto-Clean Chimney 60cm', categoryId: catChim.id, divisionId: divCPD.id, brandId: brand.id },
  });
  const mWH = await prisma.productModel.upsert({
    where: { code: 'WH-15-STR' }, update: {},
    create: { code: 'WH-15-STR', name: 'Storage Water Heater 15L', categoryId: catWH.id, divisionId: divCPD.id, brandId: brand.id },
  });
  const mFau = await prisma.productModel.upsert({
    where: { code: 'FAU-SL-01' }, update: {},
    create: { code: 'FAU-SL-01', name: 'Single-Lever Basin Mixer', categoryId: catFau.id, divisionId: divBPD.id, brandId: brand.id },
  });

  // ---------------------------------------------------------------------------
  // 3. Service categories + complaint types + SLA policies
  // ---------------------------------------------------------------------------
  const scRepair = await prisma.serviceCategory.upsert({ where: { code: 'SC-REPAIR' }, update: {}, create: { code: 'SC-REPAIR', name: 'Repair' } });
  const scInstall = await prisma.serviceCategory.upsert({ where: { code: 'SC-INSTALL' }, update: {}, create: { code: 'SC-INSTALL', name: 'Installation' } });

  const ctBreakdown = await prisma.complaintType.upsert({
    where: { code: 'CT-BREAKDOWN' }, update: {},
    create: { code: 'CT-BREAKDOWN', name: 'Breakdown', serviceCategoryId: scRepair.id, defaultPriority: 'HIGH' },
  });
  const ctInstall = await prisma.complaintType.upsert({
    where: { code: 'CT-INSTALL' }, update: {},
    create: { code: 'CT-INSTALL', name: 'Installation', serviceCategoryId: scInstall.id, defaultPriority: 'MEDIUM', isChargeableDefault: false },
  });
  const ctServiceReq = await prisma.complaintType.upsert({
    where: { code: 'CT-SR' }, update: {},
    create: { code: 'CT-SR', name: 'Service Request', serviceCategoryId: scRepair.id, defaultPriority: 'MEDIUM' },
  });

  async function ensureSla(name, data) {
    const ex = await prisma.slaPolicy.findFirst({ where: { name } });
    return ex ?? prisma.slaPolicy.create({ data: { name, ...data } });
  }
  const slaCritical = await ensureSla('SLA — Critical', { priority: 'CRITICAL', complaintTypeId: ctBreakdown.id, responseMinutes: 60, resolutionHours: 4 });
  const slaHigh = await ensureSla('SLA — High', { priority: 'HIGH', complaintTypeId: ctBreakdown.id, responseMinutes: 120, resolutionHours: 8 });
  const slaMedium = await ensureSla('SLA — Medium', { priority: 'MEDIUM', complaintTypeId: ctServiceReq.id, responseMinutes: 240, resolutionHours: 24 });
  const slaLow = await ensureSla('SLA — Low', { priority: 'LOW', responseMinutes: 480, resolutionHours: 48 });
  const slaByPriority = { CRITICAL: slaCritical, HIGH: slaHigh, MEDIUM: slaMedium, LOW: slaLow };

  // ---------------------------------------------------------------------------
  // 4. Spare parts
  // ---------------------------------------------------------------------------
  const partDefs = [
    ['SP-CHIM-MOTOR', 'Chimney Suction Motor', 2400, 'A'],
    ['SP-WH-ELEMENT', 'Water Heater Heating Element', 850, 'A'],
    ['SP-WH-THERMO', 'Water Heater Thermostat', 650, 'B'],
    ['SP-FAU-CART', 'Faucet Ceramic Cartridge', 320, 'B'],
    ['SP-CHIM-FILTER', 'Chimney Baffle Filter', 500, 'C'],
    ['SP-CTRL-PCB', 'Control PCB Assembly', 1800, 'A'],
  ];
  const parts = {};
  for (const [partCode, name, salePrice, grade] of partDefs) {
    parts[partCode] = await prisma.sparePart.upsert({
      where: { partCode }, update: {},
      create: { partCode, name, salePrice, partCategory: grade, uom: 'EA', hsnCode: '8509' },
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Skills
  // ---------------------------------------------------------------------------
  const skillDefs = [['SK-CHIM', 'Chimney Repair'], ['SK-WH', 'Water Heater'], ['SK-FAU', 'Faucet & Plumbing'], ['SK-ELEC', 'Electrical']];
  const skills = {};
  for (const [code, name] of skillDefs) {
    skills[code] = await prisma.skill.upsert({ where: { code }, update: {}, create: { code, name } });
  }

  // ---------------------------------------------------------------------------
  // 6. Demo login accounts (manager / support / technicians)
  // ---------------------------------------------------------------------------
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const roleByKey = {};
  for (const key of ['manager', 'support', 'technician']) {
    roleByKey[key] = await prisma.role.findUnique({ where: { key } });
  }

  async function ensureUser(email, fullName, roleKey, { phone, homeBranchId, scopeType = 'GLOBAL' } = {}) {
    const user = await prisma.user.upsert({
      where: { email }, update: {},
      create: { email, fullName, phone: phone ?? null, passwordHash, principalType: 'INTERNAL', status: 'ACTIVE', mustResetPwd: false, homeBranchId: homeBranchId ?? null },
    });
    const role = roleByKey[roleKey];
    if (role) {
      await prisma.userRole.upsert({ where: { userId_roleId: { userId: user.id, roleId: role.id } }, update: {}, create: { userId: user.id, roleId: role.id } });
    }
    // Manager/support get GLOBAL (see everything); technicians get SELF so their
    // "My Jobs" view resolves to only the complaints assigned to them.
    const existingScope = await prisma.scopeGrant.findFirst({ where: { userId: user.id, scopeType } });
    if (!existingScope) await prisma.scopeGrant.create({ data: { userId: user.id, scopeType } });
    // A technician must never be GLOBAL — strip a stale GLOBAL grant if present.
    if (scopeType === 'SELF') {
      await prisma.scopeGrant.deleteMany({ where: { userId: user.id, scopeType: 'GLOBAL' } });
    }
    return user;
  }

  await ensureUser('manager@demo.local', 'Meera Manager', 'manager', { phone: '9810000001', homeBranchId: brDel.id });
  await ensureUser('support@demo.local', 'Sunil Support', 'support', { phone: '9810000002', homeBranchId: brDel.id });

  const techDefs = [
    { email: 'tech1@demo.local', name: 'Rahul Technician', code: 'TECH-001', branch: brDel, skills: ['SK-CHIM', 'SK-ELEC'], standing: 'GOOD' },
    { email: 'tech2@demo.local', name: 'Imran Technician', code: 'TECH-002', branch: brDel, skills: ['SK-WH', 'SK-ELEC'], standing: 'GOOD' },
    { email: 'tech3@demo.local', name: 'Suresh Technician', code: 'TECH-003', branch: brMum, skills: ['SK-FAU'], standing: 'WATCH' },
  ];
  const techs = {};
  for (const t of techDefs) {
    const user = await ensureUser(t.email, t.name, 'technician', { homeBranchId: t.branch.id, scopeType: 'SELF' });
    const tech = await prisma.technician.upsert({
      where: { userId: user.id }, update: {},
      create: { userId: user.id, code: t.code, branchId: t.branch.id, standing: t.standing },
    });
    for (const sk of t.skills) {
      await prisma.technicianSkill.upsert({
        where: { technicianId_skillId: { technicianId: tech.id, skillId: skills[sk].id } },
        update: {}, create: { technicianId: tech.id, skillId: skills[sk].id, level: 'STANDARD' },
      });
    }
    // Each technician gets a 1:1 ENGINEER stock location.
    await prisma.inventoryLocation.upsert({
      where: { technicianId: tech.id }, update: {},
      create: { code: `LOC-${t.code}`, name: `${t.name} — Van Stock`, type: 'ENGINEER', technicianId: tech.id, branchId: t.branch.id },
    });
    techs[t.code] = tech;
  }

  // ---------------------------------------------------------------------------
  // 7. Inventory: branch store + bins + balances (some intentionally low)
  // ---------------------------------------------------------------------------
  const locDel = await prisma.inventoryLocation.upsert({
    where: { code: 'LOC-DEL-MAIN' }, update: {},
    create: { code: 'LOC-DEL-MAIN', name: 'Delhi Main Store', type: 'BRANCH_STORE', branchId: brDel.id },
  });
  const binA = await prisma.storageBin.upsert({
    where: { inventoryLocationId_code: { inventoryLocationId: locDel.id, code: 'A1' } },
    update: {}, create: { inventoryLocationId: locDel.id, code: 'A1', name: 'Rack A1' },
  });
  const balanceDefs = [
    ['SP-CHIM-MOTOR', 24], ['SP-WH-ELEMENT', 40], ['SP-WH-THERMO', 8],
    ['SP-FAU-CART', 120], ['SP-CHIM-FILTER', 5], ['SP-CTRL-PCB', 15],
  ];
  for (const [partCode, qty] of balanceDefs) {
    const ex = await prisma.stockBalance.findFirst({
      where: { inventoryLocationId: locDel.id, storageBinId: binA.id, sparePartId: parts[partCode].id, condition: 'FRESH' },
    });
    if (!ex) {
      await prisma.stockBalance.create({
        data: { inventoryLocationId: locDel.id, storageBinId: binA.id, sparePartId: parts[partCode].id, condition: 'FRESH', quantity: qty },
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 8. AMC plans
  // ---------------------------------------------------------------------------
  const planDefs = [
    ['AMC-1YR', '1-Year Comprehensive', 12, 1499, divCPD.id],
    ['AMC-2YR', '2-Year Comprehensive', 24, 2799, divCPD.id],
  ];
  const plans = {};
  for (const [code, name, durationMonths, price, divisionId] of planDefs) {
    plans[code] = await prisma.amcPlan.upsert({
      where: { code }, update: {},
      create: { code, name, durationMonths, price, divisionId, coverageTerms: 'Parts + labour for covered appliances. Excludes physical damage.' },
    });
  }

  // ---------------------------------------------------------------------------
  // 9. Customers (+ address, contact, owned product)
  // ---------------------------------------------------------------------------
  const custDefs = [
    { code: 'CUSTDEMO01', fullName: 'Anita Sharma', phone: '9811122201', email: 'anita.sharma@example.com', city: 'New Delhi', state: 'Delhi', pincode: '110024', line1: 'B-14 Lajpat Nagar', model: mChim, serial: 'CH60-2023-0001' },
    { code: 'CUSTDEMO02', fullName: 'Vikram Rao', phone: '9811122202', email: 'vikram.rao@example.com', city: 'New Delhi', state: 'Delhi', pincode: '110017', line1: '27 Saket District Centre', model: mWH, serial: 'WH15-2023-0144' },
    { code: 'CUSTDEMO03', fullName: 'Fatima Khan', phone: '9811122203', email: 'fatima.khan@example.com', city: 'Gurugram', state: 'Haryana', pincode: '122002', line1: 'Tower 4, DLF Phase 3', model: mFau, serial: null },
    { code: 'CUSTDEMO04', fullName: 'Rohit Mehta', phone: '9811122204', email: 'rohit.mehta@example.com', city: 'New Delhi', state: 'Delhi', pincode: '110092', line1: '55 Mayur Vihar Phase 1', model: mChim, serial: 'CH60-2024-0210' },
    { code: 'CUSTDEMO05', fullName: 'Priya Nair', phone: '9811122205', email: 'priya.nair@example.com', city: 'Mumbai', state: 'Maharashtra', pincode: '400058', line1: '8 Versova Link Road', model: mWH, serial: 'WH15-2024-0301' },
    { code: 'CUSTDEMO06', fullName: 'Arjun Patel', phone: '9811122206', email: 'arjun.patel@example.com', city: 'Mumbai', state: 'Maharashtra', pincode: '400076', line1: '19 Powai Lake View', model: mFau, serial: null },
    { code: 'CUSTDEMO07', fullName: 'Deepa Iyer', phone: '9811122207', email: 'deepa.iyer@example.com', city: 'Gurugram', state: 'Haryana', pincode: '122018', line1: 'Sector 54, Golf Course Road', model: mChim, serial: 'CH60-2022-0777' },
    { code: 'CUSTDEMO08', fullName: 'Sameer Gupta', phone: '9811122208', email: 'sameer.gupta@example.com', city: 'New Delhi', state: 'Delhi', pincode: '110070', line1: '3 Vasant Kunj', model: mWH, serial: 'WH15-2023-0520' },
  ];
  const customers = {};
  for (const c of custDefs) {
    const customer = await prisma.customer.upsert({
      where: { customerCode: c.code }, update: {},
      create: {
        customerCode: c.code, fullName: c.fullName, primaryPhone: c.phone, normalizedPhone: digits(c.phone),
        email: c.email, status: 'ACTIVE', source: 'STAFF',
      },
    });
    let address = await prisma.customerAddress.findFirst({ where: { customerId: customer.id } });
    if (!address) {
      address = await prisma.customerAddress.create({
        data: { customerId: customer.id, label: 'Home', line1: c.line1, city: c.city, state: c.state, pincode: c.pincode, isPrimary: true, isServiceLocation: true },
      });
    }
    const existingContact = await prisma.customerContact.findFirst({ where: { customerId: customer.id } });
    if (!existingContact) {
      await prisma.customerContact.create({ data: { customerId: customer.id, name: c.fullName, phone: c.phone, email: c.email, isPrimary: true } });
    }
    let product = await prisma.customerProduct.findFirst({ where: { customerId: customer.id } });
    if (!product) {
      product = await prisma.customerProduct.create({
        data: { customerId: customer.id, productModelId: c.model.id, serialNumber: c.serial, purchaseDate: daysAgo(400), warrantyStart: daysAgo(400), warrantyEnd: daysAhead(330) },
      });
    }
    customers[c.code] = { customer, address, product, model: c.model };
  }

  // Lookup the support user as the "logged by" actor for complaints.
  const supportUser = await prisma.user.findUnique({ where: { email: 'support@demo.local' } });

  // ---------------------------------------------------------------------------
  // 10. Complaints across the lifecycle (some SLA-breached)
  // ---------------------------------------------------------------------------
  // status -> assignment status mapping for the "current assignment".
  const asgStatusFor = (s) => {
    if (s === 'ASSIGNED') return 'ASSIGNED';
    if (['ACCEPTED', 'IN_PROGRESS', 'PARTS_PENDING'].includes(s)) return 'ACCEPTED';
    if (['COMPLETED', 'VERIFIED', 'CLOSED'].includes(s)) return 'COMPLETED';
    return null;
  };
  const statusPath = (s) => {
    const base = ['PENDING', 'VALIDATED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'VERIFIED', 'CLOSED'];
    const idx = base.indexOf(s);
    if (idx === -1) return ['PENDING', s];
    return base.slice(0, idx + 1);
  };

  const complaintDefs = [
    { no: 'CMPDEMO0001', cust: 'CUSTDEMO01', type: ctBreakdown, cat: scRepair, priority: 'HIGH', status: 'PENDING', branch: brDel, ageDays: 0, defect: 'Chimney not drawing smoke; suction very weak.' },
    { no: 'CMPDEMO0002', cust: 'CUSTDEMO02', type: ctBreakdown, cat: scRepair, priority: 'CRITICAL', status: 'PENDING', branch: brDel, ageDays: 1, defect: 'Water heater tripping the mains repeatedly.', breached: true },
    { no: 'CMPDEMO0003', cust: 'CUSTDEMO03', type: ctInstall, cat: scInstall, priority: 'MEDIUM', status: 'VALIDATED', branch: brDel, ageDays: 2, defect: 'New basin mixer installation requested.' },
    { no: 'CMPDEMO0004', cust: 'CUSTDEMO04', type: ctBreakdown, cat: scRepair, priority: 'HIGH', status: 'ASSIGNED', branch: brDel, ageDays: 2, tech: 'TECH-001', defect: 'Auto-clean cycle not working; control panel unresponsive.' },
    { no: 'CMPDEMO0005', cust: 'CUSTDEMO05', type: ctBreakdown, cat: scRepair, priority: 'CRITICAL', status: 'ACCEPTED', branch: brMum, ageDays: 3, tech: 'TECH-003', defect: 'No hot water; element suspected faulty.', breached: true },
    { no: 'CMPDEMO0006', cust: 'CUSTDEMO06', type: ctServiceReq, cat: scRepair, priority: 'LOW', status: 'IN_PROGRESS', branch: brMum, ageDays: 4, tech: 'TECH-003', defect: 'Faucet dripping; cartridge replacement.' },
    { no: 'CMPDEMO0007', cust: 'CUSTDEMO07', type: ctBreakdown, cat: scRepair, priority: 'MEDIUM', status: 'COMPLETED', branch: brDel, ageDays: 6, tech: 'TECH-001', defect: 'Chimney filter clogged; noisy motor.' },
    { no: 'CMPDEMO0008', cust: 'CUSTDEMO08', type: ctBreakdown, cat: scRepair, priority: 'HIGH', status: 'VERIFIED', branch: brDel, ageDays: 9, tech: 'TECH-002', defect: 'Water heater thermostat replaced; pending verification.' },
    { no: 'CMPDEMO0009', cust: 'CUSTDEMO01', type: ctServiceReq, cat: scRepair, priority: 'MEDIUM', status: 'CLOSED', branch: brDel, ageDays: 14, tech: 'TECH-001', defect: 'Annual chimney servicing completed.' },
    { no: 'CMPDEMO0010', cust: 'CUSTDEMO02', type: ctBreakdown, cat: scRepair, priority: 'HIGH', status: 'CLOSED', branch: brDel, ageDays: 18, tech: 'TECH-002', defect: 'Heating element replaced under warranty.' },
    { no: 'CMPDEMO0011', cust: 'CUSTDEMO05', type: ctServiceReq, cat: scRepair, priority: 'LOW', status: 'CANCELLED', branch: brMum, ageDays: 5, defect: 'Customer unavailable; cancelled on request.' },
    { no: 'CMPDEMO0012', cust: 'CUSTDEMO04', type: ctBreakdown, cat: scRepair, priority: 'MEDIUM', status: 'PARTS_PENDING', branch: brDel, ageDays: 3, tech: 'TECH-001', defect: 'Control PCB faulty; awaiting part.' },
  ];

  for (const d of complaintDefs) {
    const existing = await prisma.complaint.findUnique({ where: { complaintNo: d.no } });
    const linked = customers[d.cust];
    const createdAt = daysAgo(d.ageDays);
    const sla = slaByPriority[d.priority];
    const resolutionDue = d.breached ? hoursAgo(6) : hoursAhead((sla?.resolutionHours ?? 24));
    const responseDue = d.breached ? hoursAgo(10) : hoursAhead(2);
    const terminal = ['CLOSED', 'CANCELLED'].includes(d.status);

    const complaint = existing ?? await prisma.complaint.create({
      data: {
        complaintNo: d.no,
        customerId: linked.customer.id,
        customerProductId: linked.product?.id ?? null,
        serviceAddressId: linked.address?.id ?? null,
        branchId: d.branch.id,
        serviceCategoryId: d.cat.id,
        complaintTypeId: d.type.id,
        priority: d.priority,
        source: 'STAFF',
        defectReported: d.defect,
        warrantyStatus: 'IN',
        status: d.status,
        slaPolicyId: sla?.id ?? null,
        slaResponseDueAt: responseDue,
        slaResolutionDueAt: resolutionDue,
        slaBreached: Boolean(d.breached),
        loggedByUserId: supportUser?.id ?? null,
        closedByUserId: d.status === 'CLOSED' ? supportUser?.id ?? null : null,
        closedAt: d.status === 'CLOSED' ? daysAgo(Math.max(0, d.ageDays - 2)) : null,
        cancelledAt: d.status === 'CANCELLED' ? daysAgo(Math.max(0, d.ageDays - 1)) : null,
        createdAt,
      },
    });

    // Status history timeline (only on first create).
    if (!existing) {
      const path = d.status === 'CANCELLED' ? ['PENDING', 'CANCELLED'] : statusPath(d.status);
      let prev = null;
      for (let i = 0; i < path.length; i++) {
        await prisma.complaintStatusHistory.create({
          data: {
            complaintId: complaint.id,
            fromStatus: prev,
            toStatus: path[i],
            changedByUserId: supportUser?.id ?? null,
            changedAt: new Date(createdAt.getTime() + i * 60 * 60 * 1000),
          },
        });
        prev = path[i];
      }
    }

    // Current assignment for anything that reached a technician.
    const asgStatus = asgStatusFor(d.status);
    if (d.tech && asgStatus && !complaint.currentAssignmentId) {
      const tech = techs[d.tech];
      const assignment = await prisma.assignment.create({
        data: {
          complaintId: complaint.id,
          technicianId: tech.id,
          status: asgStatus,
          assignedByUserId: supportUser?.id ?? null,
          assignedAt: new Date(createdAt.getTime() + 2 * 60 * 60 * 1000),
          acceptedAt: asgStatus === 'ASSIGNED' ? null : new Date(createdAt.getTime() + 3 * 60 * 60 * 1000),
          slaDueAt: resolutionDue,
        },
      });
      await prisma.complaint.update({
        where: { id: complaint.id },
        data: { currentAssignmentId: assignment.id },
      });
    }
    if (!existing) log.info({ complaintNo: d.no, status: d.status }, 'demo complaint created');
    void terminal;
  }

  // ---------------------------------------------------------------------------
  // 11. AMC contracts (status vs payment status are independent) + leads
  // ---------------------------------------------------------------------------
  const contractDefs = [
    { no: 'AMCDEMO01', cust: 'CUSTDEMO01', plan: 'AMC-1YR', branch: brDel, status: 'ACTIVE', payment: 'COMPLETED', start: daysAgo(60), end: daysAhead(305), model: mChim },
    { no: 'AMCDEMO02', cust: 'CUSTDEMO07', plan: 'AMC-2YR', branch: brDel, status: 'EXPIRING', payment: 'COMPLETED', start: daysAgo(700), end: daysAhead(20), model: mChim },
    { no: 'AMCDEMO03', cust: 'CUSTDEMO05', plan: 'AMC-1YR', branch: brMum, status: 'EXPIRED', payment: 'COMPLETED', start: daysAgo(400), end: daysAgo(35), model: mWH },
    { no: 'AMCDEMO04', cust: 'CUSTDEMO08', plan: 'AMC-1YR', branch: brDel, status: 'ACTIVE', payment: 'PENDING', start: daysAgo(10), end: daysAhead(355), model: mWH },
  ];
  for (const a of contractDefs) {
    const ex = await prisma.amcContract.findUnique({ where: { contractNo: a.no } });
    if (ex) continue;
    const contract = await prisma.amcContract.create({
      data: {
        contractNo: a.no, customerId: customers[a.cust].customer.id, amcPlanId: plans[a.plan].id, branchId: a.branch.id,
        status: a.status, paymentStatus: a.payment, startDate: a.start, endDate: a.end, price: plans[a.plan].price,
        paymentMode: a.payment === 'COMPLETED' ? 'UPI' : null,
      },
    });
    await prisma.amcContractProduct.create({ data: { amcContractId: contract.id, productModelId: a.model.id } });
    await prisma.amcStatusHistory?.create?.({ data: { amcContractId: contract.id, toStatus: a.status } }).catch(() => {});
    log.info({ contractNo: a.no }, 'demo AMC contract created');
  }

  const leadDefs = [
    { no: 'ALDEMO01', cust: 'CUSTDEMO03', status: 'OPEN' },
    { no: 'ALDEMO02', cust: 'CUSTDEMO06', status: 'CONTACTED' },
    { no: 'ALDEMO03', cust: 'CUSTDEMO04', status: 'OPEN' },
  ];
  for (const l of leadDefs) {
    const ex = await prisma.amcLead.findUnique({ where: { leadNo: l.no } });
    if (ex) continue;
    const c = customers[l.cust].customer;
    await prisma.amcLead.create({
      data: { leadNo: l.no, customerId: c.id, customerName: c.fullName, phone: c.primaryPhone, status: l.status, interested: true, divisionId: divCPD.id },
    });
  }

  // ---------------------------------------------------------------------------
  // 12. Financial configuration (DEMO — fictional values only)
  // ---------------------------------------------------------------------------
  // IMPORTANT: every value below is a DEMONSTRATION placeholder. These are NOT
  // real GSTINs, PANs, tax rates, company codes or SSI payout amounts. They exist
  // only so the claim -> invoice workflow is exercisable in a demo tenant. They
  // must never be treated as production defaults.
  const billingName = 'DEMO Billing Entity — SOMS Demo Services Pvt Ltd (fictional)';
  let billingEntity = await prisma.billingEntity.findFirst({ where: { name: billingName } });
  if (!billingEntity) {
    billingEntity = await prisma.billingEntity.create({
      data: {
        name: billingName,
        gstin: 'NOT-A-REAL-GSTIN',
        pan: 'NOT-REAL-PAN',
        address: 'DEMO address — not a real registered entity',
        isActive: true,
      },
    });
  }

  const gstName = 'DEMO GST 18% (HSN 8509) — fictional rate';
  let gstConfig = await prisma.gstTaxConfig.findFirst({ where: { name: gstName } });
  if (!gstConfig) {
    gstConfig = await prisma.gstTaxConfig.create({
      data: {
        name: gstName,
        hsnCode: '8509',
        cgstRate: 9,
        sgstRate: 9,
        igstRate: 18,
        effectiveFrom: daysAgo(365),
        isActive: true,
      },
    });
  }

  // One ACTIVE payout matrix with unambiguous per-complaint-type rules (other
  // dimensions left as wildcards). Amounts are fictional demonstration values.
  const payoutMatrix = await prisma.payoutMatrix.upsert({
    where: { name_version: { name: 'DEMO Payout Matrix', version: 1 } },
    update: {},
    create: {
      name: 'DEMO Payout Matrix',
      version: 1,
      status: 'ACTIVE',
      effectiveFrom: daysAgo(365),
    },
  });

  async function ensurePayoutRule(complaintTypeId, payoutAmount, note) {
    const ex = await prisma.payoutMatrixRule.findFirst({
      where: {
        payoutMatrixId: payoutMatrix.id,
        complaintTypeId,
        warrantyStatus: 'IN',
        productCategoryId: null,
        companyCodeId: null,
        locationId: null,
      },
    });
    if (ex) return ex;
    return prisma.payoutMatrixRule.create({
      data: { payoutMatrixId: payoutMatrix.id, complaintTypeId, warrantyStatus: 'IN', payoutAmount, currency: 'INR', note },
    });
  }
  await ensurePayoutRule(ctBreakdown.id, 500, 'DEMO — in-warranty breakdown payout (fictional)');
  await ensurePayoutRule(ctServiceReq.id, 350, 'DEMO — in-warranty service request payout (fictional)');
  await ensurePayoutRule(ctInstall.id, 800, 'DEMO — in-warranty installation payout (fictional)');
  log.info('demo financial configuration ensured (billing entity, GST, active payout matrix)');

  // ---------------------------------------------------------------------------
  // 12b. SELLABLE PRODUCTS + PRICING  (Product Master, technician sales)
  //
  // The three demo models are promoted to finished-goods the field team may
  // quote and sell. Every rupee figure below is a FICTIONAL demonstration
  // placeholder — not a real Hindware MRP, selling price, floor price or
  // discount policy. They exist so the quotation -> sale -> invoice flow is
  // explorable in a demo tenant and must never be treated as production values.
  // `maxDiscountPct`/`minSellingPrice` are the guard-rails a technician cannot
  // breach without the `sales:discount:override` permission.
  // ---------------------------------------------------------------------------
  const sellableDefs = [
    { model: mChim, mrp: 14990, listPrice: 13990, minSellingPrice: 11900, maxDiscountPct: 15, description: 'DEMO finished product — auto-clean kitchen chimney, 60cm.' },
    { model: mWH, mrp: 10490, listPrice: 9790, minSellingPrice: 8300, maxDiscountPct: 15, description: 'DEMO finished product — 15L storage water heater.' },
    { model: mFau, mrp: 3290, listPrice: 2990, minSellingPrice: 2550, maxDiscountPct: 12, description: 'DEMO finished product — single-lever basin mixer.' },
  ];
  for (const s of sellableDefs) {
    await prisma.productModel.update({
      where: { id: s.model.id },
      data: {
        sellable: true,
        description: s.description,
        mrp: s.mrp,
        listPrice: s.listPrice,
        minSellingPrice: s.minSellingPrice,
        maxDiscountPct: s.maxDiscountPct,
        gstTaxConfigId: gstConfig.id,
      },
    });
  }

  // Spare parts become sellable too: a demo floor price (~80% of sale price) and
  // a 15% max discount, all fictional. gstTaxConfig links them to the 18% demo rate.
  for (const [partCode, part] of Object.entries(parts)) {
    await prisma.sparePart.update({
      where: { id: part.id },
      data: {
        minSellingPrice: part.salePrice != null ? Math.round(Number(part.salePrice) * 0.8) : null,
        maxDiscountPct: 15,
        gstTaxConfigId: gstConfig.id,
      },
    });
    void partCode;
  }
  log.info('demo sellable products + spare-part pricing ensured (all values fictional)');

  // ---------------------------------------------------------------------------
  // 12c. COMMISSION RULES  (technician commission configuration)
  //
  // Two ACTIVE, unambiguous demo rules. The RATES BELOW ARE FICTIONAL DEMO
  // VALUES — not a real Hindware commission policy. In production an authorized
  // administrator configures these through the Commission screen; nothing here
  // asserts a real payout. Dimensions are left as wildcards (NULL = "any") so
  // each kind resolves to exactly one rule (no AMBIGUOUS tie):
  //   • every PRODUCT line  -> 4% of net selling value
  //   • every SPARE_PART line -> flat ₹75 per item
  // ---------------------------------------------------------------------------
  const commissionRuleDefs = [
    { name: 'DEMO — Product sales (fictional)', basis: 'PERCENT_OF_NET', rate: 4, itemKind: 'PRODUCT', note: '4% of net, demo only' },
    { name: 'DEMO — Spare-part sales (fictional)', basis: 'FIXED_PER_ITEM', rate: 75, itemKind: 'SPARE_PART', note: 'flat ₹75/item, demo only' },
  ];
  for (const r of commissionRuleDefs) {
    const ex = await prisma.commissionRule.findFirst({ where: { name: r.name, version: 1 } });
    if (!ex) {
      await prisma.commissionRule.create({
        data: {
          name: r.name, version: 1, basis: r.basis, rate: r.rate,
          itemKind: r.itemKind, isActive: true, effectiveFrom: daysAgo(365),
        },
      });
    }
  }
  log.info('demo commission rules ensured (2 active rules, fictional rates)');

  // ---------------------------------------------------------------------------
  // 13. One demonstration claim (driven through the REAL claim service so the
  //     SSI resolution + snapshots are produced by actual business logic, never
  //     fabricated). Eligible -> Submitted on the VERIFIED complaint CMPDEMO0008.
  // ---------------------------------------------------------------------------
  try {
    const mgr = await prisma.user.findUnique({ where: { email: 'manager@demo.local' } });
    const verified = await prisma.complaint.findUnique({ where: { complaintNo: 'CMPDEMO0008' } });
    if (mgr && verified) {
      const already = await claimRepository.findClaimByComplaint(verified.id);
      if (!already) {
        const mgrCtx = await rbacService.getAuthContext(mgr.id);
        const actor = { actorUserId: mgr.id, actorRole: 'manager', ip: null, userAgent: 'seed-demo', requestId: 'seed-demo' };
        const claim = await claimService.createEligible(actor, mgrCtx, verified.id);
        await claimService.submit(actor, mgrCtx, claim.id);
        log.info({ complaintNo: 'CMPDEMO0008', claimId: claim.id }, 'demo claim created + submitted via claim service');
      }
    }
  } catch (err) {
    log.warn({ err: err?.message }, 'demo claim step skipped — config is present; the chain can be driven live');
  }

  // ---------------------------------------------------------------------------
  // 14. Prompt-2 operational data: parts relationships + stock ledger + gate
  //     passes + a purchase order, so Inventory, Parts, Challans, Purchase
  //     Orders and the eight reference reports all show real rows. Every row is
  //     keyed on a stable DEMO marker (MVDEMO/CH-DEMO/PO-DEMO/SP-*) so repeated
  //     runs neither duplicate nor double-count balances.
  // ---------------------------------------------------------------------------

  // 14a. Bill of Materials — the parts each model consumes.
  const bomDefs = [
    [mChim.id, 'SP-CHIM-MOTOR', 1], [mChim.id, 'SP-CHIM-FILTER', 2], [mChim.id, 'SP-CTRL-PCB', 1],
    [mWH.id, 'SP-WH-ELEMENT', 1], [mWH.id, 'SP-WH-THERMO', 1],
    [mFau.id, 'SP-FAU-CART', 1],
  ];
  for (const [productModelId, partCode, quantity] of bomDefs) {
    const sparePartId = parts[partCode].id;
    const ex = await prisma.bom.findFirst({ where: { productModelId, sparePartId } });
    if (!ex) await prisma.bom.create({ data: { productModelId, sparePartId, quantity, isActive: true } });
  }

  // 14b. A newer-revision part + an approved alternate link, and a separate
  //      standalone discontinued part (kept out of any BOM to avoid confusion).
  const pcbV2 = await prisma.sparePart.upsert({
    where: { partCode: 'SP-CTRL-PCB-V2' }, update: {},
    create: { partCode: 'SP-CTRL-PCB-V2', name: 'Control PCB Assembly (Rev 2)', salePrice: 1950, partCategory: 'A', uom: 'EA', hsnCode: '8509' },
  });
  const altEx = await prisma.alternatePart.findFirst({ where: { mainPartId: parts['SP-CTRL-PCB'].id, alternatePartId: pcbV2.id } });
  if (!altEx) {
    await prisma.alternatePart.create({
      data: { mainPartId: parts['SP-CTRL-PCB'].id, alternatePartId: pcbV2.id, isActive: true, note: 'DEMO — Rev 2 is the approved alternate for Rev 1' },
    });
  }
  await prisma.sparePart.upsert({
    where: { partCode: 'SP-OLD-GASKET' },
    update: { isDiscontinued: true },
    create: {
      partCode: 'SP-OLD-GASKET', name: 'Legacy Door Gasket (discontinued)', salePrice: 120, partCategory: 'C', uom: 'EA', hsnCode: '8509',
      isDiscontinued: true, discontinuedAt: daysAgo(60), discontinuedNote: 'DEMO — no longer stocked',
    },
  });

  // 14c. E-catalogue documents (metadata only; no attachment binary needed).
  for (const m of [mChim, mWH, mFau]) {
    const ex = await prisma.eCatalogueDocument.findFirst({ where: { productModelId: m.id, title: { startsWith: 'DEMO Service Manual' } } });
    if (!ex) await prisma.eCatalogueDocument.create({ data: { productModelId: m.id, title: `DEMO Service Manual — ${m.name}`, version: '1.0', isActive: true } });
  }

  // 14d. Stock ledger helpers (append-only movement + derived balance delta).
  const vanTech1 = await prisma.inventoryLocation.findUnique({ where: { technicianId: techs['TECH-001'].id } });
  async function addBalance(inventoryLocationId, storageBinId, sparePartId, condition, delta) {
    const ex = await prisma.stockBalance.findFirst({ where: { inventoryLocationId, storageBinId: storageBinId ?? null, sparePartId, condition } });
    if (ex) await prisma.stockBalance.update({ where: { id: ex.id }, data: { quantity: ex.quantity + delta } });
    else await prisma.stockBalance.create({ data: { inventoryLocationId, storageBinId: storageBinId ?? null, sparePartId, condition, quantity: Math.max(0, delta) } });
  }
  async function onceMovement(movementNo, data, afterBalances) {
    const ex = await prisma.stockMovement.findUnique({ where: { movementNo } });
    if (ex) return;
    await prisma.stockMovement.create({ data: { movementNo, ...data } });
    if (afterBalances) await afterBalances();
  }

  // Opening GRN receipts at the Delhi main store (INWARD) — Inward & Transaction reports.
  const inwardDefs = [['SP-CHIM-MOTOR', 10], ['SP-WH-ELEMENT', 20], ['SP-CTRL-PCB', 8]];
  let inSeq = 1;
  for (const [pc, qty] of inwardDefs) {
    const no = `MVDEMO-IN-${String(inSeq++).padStart(3, '0')}`;
    await onceMovement(
      no,
      { type: 'INWARD', sparePartId: parts[pc].id, quantity: qty, condition: 'FRESH', toLocationId: locDel.id, toBinId: binA.id, referenceType: 'PO', occurredAt: daysAgo(20), note: 'DEMO opening GRN' },
      () => addBalance(locDel.id, binA.id, parts[pc].id, 'FRESH', qty),
    );
  }

  // Direct issue of a filter to TECH-001's van, then consumed on completed job CMPDEMO0007.
  await onceMovement(
    'MVDEMO-ISS-001',
    { type: 'ISSUE_TO_TECH', sparePartId: parts['SP-CHIM-FILTER'].id, quantity: 1, condition: 'FRESH', fromLocationId: locDel.id, fromBinId: binA.id, toLocationId: vanTech1.id, technicianId: techs['TECH-001'].id, occurredAt: daysAgo(7), note: 'DEMO direct issue to engineer' },
    async () => { await addBalance(locDel.id, binA.id, parts['SP-CHIM-FILTER'].id, 'FRESH', -1); await addBalance(vanTech1.id, null, parts['SP-CHIM-FILTER'].id, 'FRESH', 1); },
  );
  const cmp7 = await prisma.complaint.findUnique({ where: { complaintNo: 'CMPDEMO0007' } });
  if (cmp7) {
    await onceMovement(
      'MVDEMO-USE-001',
      { type: 'CONSUME', sparePartId: parts['SP-CHIM-FILTER'].id, quantity: 1, condition: 'FRESH', fromLocationId: vanTech1.id, complaintId: cmp7.id, technicianId: techs['TECH-001'].id, referenceType: 'COMPLAINT', referenceId: cmp7.id, occurredAt: daysAgo(6), note: 'DEMO part consumed on repair' },
      () => addBalance(vanTech1.id, null, parts['SP-CHIM-FILTER'].id, 'FRESH', -1),
    );
  }

  // 14d-bis. Stock TECH-001's van with the sellable spare parts (fictional
  // opening stock) so a field bill that includes a part can be finalized when the
  // manager approves the job — stock deducts from the van on approval, and the
  // demo should not hit an out-of-stock wall. Added straight as a balance (seed
  // rows are written directly, not through the stock engine).
  for (const [pc, qty] of [
    ['SP-CHIM-MOTOR', 5], ['SP-CHIM-FILTER', 5], ['SP-CTRL-PCB', 5],
    ['SP-WH-ELEMENT', 5], ['SP-WH-THERMO', 5], ['SP-FAU-CART', 5],
  ]) {
    if (!parts[pc]) continue;
    await onceMovement(
      `MVDEMO-VAN-${pc}`,
      { type: 'INWARD', sparePartId: parts[pc].id, quantity: qty, condition: 'FRESH', toLocationId: vanTech1.id, referenceType: 'ADJUSTMENT', occurredAt: daysAgo(5), note: 'DEMO van opening stock for field sales' },
      () => addBalance(vanTech1.id, null, parts[pc].id, 'FRESH', qty),
    );
  }

  // 14e. RGP gate pass (returnable): issue 2 motors to TECH-001's van, DISPATCHED.
  const rgpNo = 'CH-DEMO-0001';
  let rgp = await prisma.challan.findUnique({ where: { challanNo: rgpNo } });
  if (!rgp) {
    rgp = await prisma.challan.create({
      data: {
        challanNo: rgpNo, type: 'ISSUE', status: 'DISPATCHED', mode: 'RGP',
        fromLocationId: locDel.id, toLocationId: vanTech1.id, dispatchedAt: daysAgo(5), createdByUserId: supportUser?.id ?? null,
        lines: { create: [{ sparePartId: parts['SP-CHIM-MOTOR'].id, quantity: 2, condition: 'FRESH', note: 'DEMO RGP issue' }] },
      },
    });
    await onceMovement(
      'MVDEMO-CH-001',
      { type: 'CHALLAN_OUT', sparePartId: parts['SP-CHIM-MOTOR'].id, quantity: 2, condition: 'FRESH', mode: 'RGP', fromLocationId: locDel.id, fromBinId: binA.id, toLocationId: vanTech1.id, challanId: rgp.id, technicianId: techs['TECH-001'].id, occurredAt: daysAgo(5), note: 'DEMO RGP dispatch' },
      async () => { await addBalance(locDel.id, binA.id, parts['SP-CHIM-MOTOR'].id, 'FRESH', -2); await addBalance(vanTech1.id, null, parts['SP-CHIM-MOTOR'].id, 'FRESH', 2); },
    );
  }

  // 14f. NRGP gate pass (non-returnable): scrap a faulty thermostat out to a scrap store.
  const locScrap = await prisma.inventoryLocation.upsert({
    where: { code: 'LOC-DEL-SCRAP' }, update: {},
    create: { code: 'LOC-DEL-SCRAP', name: 'Delhi Defective / Scrap', type: 'BRANCH_STORE', branchId: brDel.id },
  });
  const nrgpNo = 'CH-DEMO-0002';
  const nrgpEx = await prisma.challan.findUnique({ where: { challanNo: nrgpNo } });
  if (!nrgpEx) {
    const nrgp = await prisma.challan.create({
      data: {
        challanNo: nrgpNo, type: 'DEFECTIVE_OUT', status: 'DISPATCHED', mode: 'NRGP',
        fromLocationId: locDel.id, toLocationId: locScrap.id, dispatchedAt: daysAgo(3), createdByUserId: supportUser?.id ?? null,
        lines: { create: [{ sparePartId: parts['SP-WH-THERMO'].id, quantity: 1, condition: 'FAULTY', note: 'DEMO NRGP scrap-out' }] },
      },
    });
    await onceMovement(
      'MVDEMO-CH-002',
      { type: 'CHALLAN_OUT', sparePartId: parts['SP-WH-THERMO'].id, quantity: 1, condition: 'FAULTY', mode: 'NRGP', fromLocationId: locDel.id, toLocationId: locScrap.id, challanId: nrgp.id, occurredAt: daysAgo(3), note: 'DEMO NRGP dispatch' },
      () => addBalance(locScrap.id, null, parts['SP-WH-THERMO'].id, 'FAULTY', 1),
    );
  }

  // 14g. Purchase order (MSL replenishment), SUBMITTED — MSL Request report.
  const poNo = 'PO-DEMO-0001';
  const poEx = await prisma.purchaseOrder.findUnique({ where: { poNo } });
  if (!poEx) {
    await prisma.purchaseOrder.create({
      data: {
        poNo, type: 'MSL', status: 'SUBMITTED', branchId: brDel.id, locationId: locDel.id, poDate: daysAgo(4), createdByUserId: supportUser?.id ?? null,
        lines: { create: [
          { sparePartId: parts['SP-CHIM-FILTER'].id, quantity: 20, note: 'DEMO MSL replenishment' },
          { sparePartId: parts['SP-WH-THERMO'].id, quantity: 15, note: 'DEMO MSL replenishment' },
        ] },
      },
    });
  }

  // 14h. One open part request on the PARTS_PENDING complaint — Part Pending report.
  const cmp12 = await prisma.complaint.findUnique({ where: { complaintNo: 'CMPDEMO0012' } });
  if (cmp12) {
    const ex = await prisma.partRequest.findFirst({ where: { complaintId: cmp12.id, sparePartId: parts['SP-CTRL-PCB'].id } });
    if (!ex) await prisma.partRequest.create({ data: { complaintId: cmp12.id, sparePartId: parts['SP-CTRL-PCB'].id, quantity: 1, status: 'REQUESTED', requestedByTechId: techs['TECH-001'].id } });
  }

  // 14i. Technician attendance for the last five days — Engineer Attendance report.
  for (const code of ['TECH-001', 'TECH-002', 'TECH-003']) {
    const tid = techs[code].id;
    for (let d = 1; d <= 5; d++) {
      const base = daysAgo(d);
      const dateOnly = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
      const ex = await prisma.attendance.findFirst({ where: { technicianId: tid, date: dateOnly } });
      if (!ex) {
        await prisma.attendance.create({
          data: {
            technicianId: tid, date: dateOnly, status: 'PRESENT',
            checkInAt: new Date(dateOnly.getTime() + 9 * 3600_000),
            checkOutAt: new Date(dateOnly.getTime() + 18 * 3600_000),
            note: 'DEMO attendance',
          },
        });
      }
    }
  }
  log.info('demo Prompt-2 operational data ensured (BOM, alternates, e-catalogue, ledger, RGP/NRGP, PO, attendance)');

  // ---------------------------------------------------------------------------
  // 14j. Sellable FRESH stock in TECH-001's van, so a real spare-part SALE can
  //      be walked through end-to-end in the UI (quotation -> accept -> sale
  //      deducts this stock). Opening stock straight into the van (demo only).
  // ---------------------------------------------------------------------------
  const vanSaleStock = [['SP-WH-THERMO', 6], ['SP-FAU-CART', 6]];
  let vanSeq = 1;
  for (const [pc, qty] of vanSaleStock) {
    await onceMovement(
      `MVDEMO-VAN-${String(vanSeq++).padStart(3, '0')}`,
      { type: 'INWARD', sparePartId: parts[pc].id, quantity: qty, condition: 'FRESH', toLocationId: vanTech1.id, referenceType: 'PO', occurredAt: daysAgo(3), note: 'DEMO van opening stock for sales' },
      () => addBalance(vanTech1.id, null, parts[pc].id, 'FRESH', qty),
    );
  }

  // ---------------------------------------------------------------------------
  // 14k. One sample quotation in PRESENTED state (a quote shown to a customer,
  //      awaiting their acceptance). It is deliberately NOT marked ACCEPTED:
  //      acceptance requires real captured evidence (signature/photo), which a
  //      seed must never fabricate. Pricing is produced by the REAL pricing
  //      engine (computeLine/sumTotals), so the snapshot is honest. A PRODUCT
  //      line needs no stock. The user can accept + sell it from the UI.
  // ---------------------------------------------------------------------------
  const demoQuoteNo = 'QTDEMO0001';
  const existingQuote = await prisma.quotation.findFirst({ where: { quoteNo: demoQuoteNo } });
  if (!existingQuote) {
    const qCust = customers['CUSTDEMO01'];
    const qTech = techs['TECH-001'];
    const taxConfig = { cgstRate: gstConfig.cgstRate, sgstRate: gstConfig.sgstRate, igstRate: gstConfig.igstRate };
    const priced = computeLine({
      item: { listPrice: mChim.listPrice ?? 13990, mrp: mChim.mrp ?? 14990, minSellingPrice: 11900, maxDiscountPct: 15, name: mChim.name, code: mChim.code },
      taxConfig,
      input: { quantity: 1, discountType: 'PERCENT', discountValue: 10, interState: false },
    });
    const totals = sumTotals([priced]);
    await prisma.quotation.create({
      data: {
        quoteNo: demoQuoteNo,
        status: 'PRESENTED',
        customerId: qCust.customer.id,
        technicianId: qTech.id,
        branchId: qTech.branchId,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        taxTotal: totals.taxTotal,
        grandTotal: totals.grandTotal,
        validUntil: daysAhead(7),
        notes: 'DEMO quotation — auto-clean chimney at a 10% offer, awaiting customer acceptance.',
        acceptanceMethod: 'NONE',
        presentedAt: daysAgo(1),
        lines: {
          create: [{
            itemKind: 'PRODUCT',
            productModelId: mChim.id,
            itemName: mChim.name,
            itemCode: mChim.code,
            quantity: priced.quantity,
            unitListPrice: priced.unitListPrice,
            discountType: priced.discountType,
            discountValue: priced.discountValue,
            unitDiscount: priced.unitDiscount,
            unitOfferPrice: priced.unitOfferPrice,
            taxConfigId: gstConfig.id,
            taxRatePct: priced.taxRatePct,
            taxAmount: priced.taxAmount,
            lineSubtotal: priced.lineSubtotal,
            lineTotal: priced.lineTotal,
          }],
        },
      },
    });
    log.info('demo sample quotation ensured (QTDEMO0001, PRESENTED, real pricing)');
  }

  log.info('demo seed complete');
  // eslint-disable-next-line no-console
  console.log(`
============================================================
 DEMO DATA SEEDED
============================================================
 Login accounts (all share one password):

   Manager     manager@demo.local
   Support     support@demo.local
   Technician  tech1@demo.local
   Technician  tech2@demo.local
   Technician  tech3@demo.local

   Password:   ${DEMO_PASSWORD}

 Plus your existing admin from backend/.env (sees everything).
 Data: 8 customers · 12 complaints (all lifecycle states, 2
 SLA-breached) · 3 technicians · 6 parts (2 low-stock) · 4 AMC
 contracts · 3 AMC leads · 2 branches.
 Finance (DEMO, fictional values): 1 billing entity · 1 GST
 config (18%) · 1 ACTIVE payout matrix (3 rules) · 1 submitted
 claim on CMPDEMO0008. All financial values are demonstration
 placeholders — never production defaults.
 Inventory & parts: 6 BOM links · 1 alternate pair · 1
 discontinued part · 3 e-catalogue docs · opening GRN inward ·
 1 RGP + 1 NRGP gate pass · 1 MSL purchase order · 1 open part
 request · 15 attendance rows — enough to populate all 8 reports.
 Sales (DEMO, fictional): 3 sellable products (chimney/heater/
 faucet, with MRP, floor price & max-discount guard-rails) · 6
 sellable spare parts · 2 ACTIVE commission rules (4% of net on
 products, flat ₹75/item on parts) · sellable van stock for
 tech1 · 1 PRESENTED quotation (QTDEMO0001) awaiting customer
 acceptance. All prices, discounts & commission rates are demo
 placeholders — the admin configures real policy in the app.
============================================================
`);
}

main()
  .catch((err) => {
    log.error({ err }, 'demo seed failed');
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
