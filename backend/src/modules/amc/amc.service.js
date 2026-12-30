/**
 * AMC service.
 *
 * Order vs payment status are SEPARATE lifecycles (Prompt 3.1): an order moves
 * DRAFT -> PLACED -> CONFIRMED -> FULFILLED (or CANCELLED) independently of its
 * payment status (PENDING / PARTIAL / COMPLETED / FAILED). Fulfilling an order
 * adds AMC slab stock to the branch; selling a contract consumes one unit of
 * slab stock. Slab stock is a ledger (AmcStockMovement) with an atomic,
 * conditional decrement so it can never go negative or be double-sold.
 *
 * Contracts snapshot their price and end date; renewals chain via renewedFromId.
 */
import { prisma } from '../../database/prismaClient.js';
import { amcRepository } from './amc.repository.js';
import { commissionService } from '../commission/commission.service.js';
import { commissionRepository } from '../commission/commission.repository.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { assertInScope } from '../../lib/scope.js';
import { sumMoney, multiplyMoney, toMoney, Decimal } from '../../lib/money.js';
import { NotFoundError, RuleViolationError, InvalidStateTransitionError } from '../../lib/errors.js';

const ORDER_TRANSITIONS = { DRAFT: ['PLACED', 'CANCELLED'], PLACED: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['FULFILLED', 'CANCELLED'], FULFILLED: [], CANCELLED: [] };
const CONTRACT_TRANSITIONS = { ACTIVE: ['EXPIRING', 'EXPIRED', 'RENEWED', 'CANCELLED', 'LAPSED'], EXPIRING: ['EXPIRED', 'RENEWED', 'CANCELLED', 'LAPSED'], EXPIRED: ['RENEWED', 'LAPSED'], RENEWED: [], LAPSED: ['RENEWED'], CANCELLED: [] };

function addMonths(date, months) {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

export const amcService = {
  listPlans() {
    return amcRepository.listPlans({ isActive: true });
  },

  // --- Leads -----------------------------------------------------------------
  async createLead(actor, user, input) {
    return prisma.$transaction(async (tx) => {
      const leadNo = await nextCode(tx, 'AMCLEAD', { defaultPrefix: 'AL', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
      const lead = await amcRepository.createLead({ ...input, leadNo, status: 'OPEN', createdByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'amc.lead.create', module: 'amc', entityType: 'AmcLead', entityId: lead.id });
      return lead;
    });
  },

  async updateLeadStatus(actor, user, leadId, { status, note }) {
    const lead = await amcRepository.findLeadById(leadId);
    if (!lead) throw new NotFoundError('AMC lead');
    return prisma.$transaction(async (tx) => {
      const updated = await amcRepository.updateLead(leadId, { status }, tx);
      await writeAudit(tx, { ...actor, action: 'amc.lead.status', module: 'amc', entityType: 'AmcLead', entityId: leadId, beforeData: { status: lead.status }, afterData: { status, note: note ?? null } });
      return updated;
    });
  },

  // --- Orders ----------------------------------------------------------------
  async createOrder(actor, user, input) {
    if (input.branchId) assertInScope(user, { branchId: input.branchId }, { resource: 'branch' });
    const lines = input.lines.map((l) => {
      const base = multiplyMoney(l.unitPrice, l.quantity);
      const tax = toMoney(l.taxAmount ?? 0);
      return { ...l, taxAmount: tax, lineTotal: toMoney(new Decimal(base).add(tax)) };
    });
    const orderAmount = sumMoney(lines.map((l) => l.lineTotal));
    const taxAmount = sumMoney(lines.map((l) => l.taxAmount));

    return prisma.$transaction(async (tx) => {
      const orderNo = await nextCode(tx, 'AMCORD', { defaultPrefix: 'AO', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
      const order = await amcRepository.createOrder(
        { orderNo, branchId: input.branchId ?? null, companyCodeId: input.companyCodeId ?? null, status: 'DRAFT', paymentStatus: 'PENDING', orderAmount, taxAmount, orderedByUserId: user.id },
        tx,
      );
      for (const l of lines) {
        await amcRepository.createOrderLine({ amcOrderId: order.id, amcPlanId: l.amcPlanId, quantity: l.quantity, unitPrice: toMoney(l.unitPrice), taxAmount: l.taxAmount, lineTotal: l.lineTotal }, tx);
      }
      await writeAudit(tx, { ...actor, action: 'amc.order.create', module: 'amc', entityType: 'AmcOrder', entityId: order.id, afterData: { orderNo, orderAmount: String(orderAmount) } });
      return amcRepository.findOrderById(order.id, tx);
    });
  },

  async transitionOrder(actor, user, orderId, toStatus) {
    const order = await amcRepository.findOrderById(orderId);
    if (!order) throw new NotFoundError('AMC order');
    if (order.branchId) assertInScope(user, { branchId: order.branchId }, { resource: 'order branch' });
    if (!(ORDER_TRANSITIONS[order.status] ?? []).includes(toStatus)) {
      throw new InvalidStateTransitionError(`AMC order cannot move from ${order.status} to ${toStatus}`);
    }

    return prisma.$transaction(async (tx) => {
      const updated = await amcRepository.updateOrder(orderId, { status: toStatus }, tx);
      // Fulfilment adds slab stock to the branch (IN movement per line).
      if (toStatus === 'FULFILLED') {
        if (!order.branchId) throw new RuleViolationError('Order has no branch; cannot receive slab stock');
        for (const line of order.lines) {
          await amcRepository.incrementStock(order.branchId, line.amcPlanId, line.quantity, tx);
          await amcRepository.createStockMovement({ branchId: order.branchId, amcPlanId: line.amcPlanId, flow: 'IN', quantity: line.quantity, referenceType: 'ORDER', referenceId: orderId, performedByUserId: user.id }, tx);
        }
      }
      await writeAudit(tx, { ...actor, action: `amc.order.${toStatus.toLowerCase()}`, module: 'amc', entityType: 'AmcOrder', entityId: orderId, beforeData: { status: order.status }, afterData: { status: toStatus } });
      return updated;
    });
  },

  /** Payment status moves INDEPENDENTLY of the order status. */
  async setOrderPayment(actor, user, orderId, { paymentStatus, paymentMode, paymentReference }) {
    const order = await amcRepository.findOrderById(orderId);
    if (!order) throw new NotFoundError('AMC order');
    if (order.branchId) assertInScope(user, { branchId: order.branchId }, { resource: 'order branch' });
    return prisma.$transaction(async (tx) => {
      const updated = await amcRepository.updateOrder(orderId, { paymentStatus, paymentMode: paymentMode ?? order.paymentMode, paymentReference: paymentReference ?? order.paymentReference }, tx);
      await writeAudit(tx, { ...actor, action: 'amc.order.payment', module: 'amc', entityType: 'AmcOrder', entityId: orderId, beforeData: { paymentStatus: order.paymentStatus }, afterData: { paymentStatus } });
      return updated;
    });
  },

  // --- Contracts -------------------------------------------------------------
  async sellContract(actor, user, input) {
    const plan = await amcRepository.findPlanById(input.amcPlanId);
    if (!plan || !plan.isActive) throw new RuleViolationError('AMC plan is not available');
    const branchId = input.branchId;
    if (branchId) assertInScope(user, { branchId }, { resource: 'branch' });

    return prisma.$transaction(async (tx) => {
      // Consume one unit of slab stock atomically (never negative).
      if (branchId) {
        const dec = await amcRepository.decrementStockIfAvailable(branchId, plan.id, 1, tx);
        if (dec.count === 0) throw new RuleViolationError('Insufficient AMC slab stock at this branch for the plan');
        await amcRepository.createStockMovement({ branchId, amcPlanId: plan.id, flow: 'OUT', quantity: 1, referenceType: 'SALE', performedByUserId: user.id }, tx);
      }

      const contractNo = await nextCode(tx, 'AMC', { defaultPrefix: 'AMC', defaultPattern: '{prefix}{yy}{seq:6}' });
      const startDate = input.startDate ?? new Date();
      const contract = await amcRepository.createContract(
        {
          contractNo,
          customerId: input.customerId,
          amcPlanId: plan.id,
          branchId: branchId ?? null,
          status: 'ACTIVE',
          startDate,
          endDate: addMonths(startDate, plan.durationMonths),
          price: toMoney(input.price ?? plan.price),
          paymentStatus: input.paymentStatus ?? 'PENDING',
          paymentMode: input.paymentMode ?? null,
          paymentReference: input.paymentReference ?? null,
          soldByUserId: user.id,
          leadId: input.leadId ?? null,
        },
        tx,
      );
      for (const p of input.products ?? []) {
        await amcRepository.addContractProduct({ amcContractId: contract.id, productModelId: p.productModelId ?? null, serialNumber: p.serialNumber ?? null, coverageNote: p.coverageNote ?? null }, tx);
      }
      await amcRepository.addContractHistory({ amcContractId: contract.id, fromStatus: null, toStatus: 'ACTIVE', changedByUserId: user.id }, tx);
      if (input.leadId) await amcRepository.updateLead(input.leadId, { status: 'CONVERTED' }, tx);
      await writeAudit(tx, { ...actor, action: 'amc.contract.sell', module: 'amc', entityType: 'AmcContract', entityId: contract.id, afterData: { contractNo, amcPlanId: plan.id } });
      return amcRepository.findContractById(contract.id, tx);
    });
  },

  async transitionContract(actor, user, contractId, toStatus, { note } = {}) {
    const contract = await amcRepository.findContractById(contractId);
    if (!contract) throw new NotFoundError('AMC contract');
    if (contract.branchId) assertInScope(user, { branchId: contract.branchId }, { resource: 'contract branch' });
    if (!(CONTRACT_TRANSITIONS[contract.status] ?? []).includes(toStatus)) {
      throw new InvalidStateTransitionError(`AMC contract cannot move from ${contract.status} to ${toStatus}`);
    }
    return prisma.$transaction(async (tx) => {
      const updated = await amcRepository.updateContract(contractId, { status: toStatus }, tx);
      await amcRepository.addContractHistory({ amcContractId: contractId, fromStatus: contract.status, toStatus, note: note ?? null, changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: `amc.contract.${toStatus.toLowerCase()}`, module: 'amc', entityType: 'AmcContract', entityId: contractId });
      return updated;
    });
  },

  async setContractPayment(actor, user, contractId, { paymentStatus, paymentMode, paymentReference }) {
    const contract = await amcRepository.findContractById(contractId);
    if (!contract) throw new NotFoundError('AMC contract');
    if (contract.branchId) assertInScope(user, { branchId: contract.branchId }, { resource: 'contract branch' });
    return prisma.$transaction(async (tx) => {
      const updated = await amcRepository.updateContract(contractId, { paymentStatus, paymentMode: paymentMode ?? contract.paymentMode, paymentReference: paymentReference ?? contract.paymentReference }, tx);
      await writeAudit(tx, { ...actor, action: 'amc.contract.payment', module: 'amc', entityType: 'AmcContract', entityId: contractId, beforeData: { paymentStatus: contract.paymentStatus }, afterData: { paymentStatus } });
      // AMC commission is earned only on confirmed payment, and only when the
      // seller maps to a technician (a dealer/office seller earns nothing).
      // Idempotent: one earning per contract.
      if (paymentStatus === 'COMPLETED') {
        const tech = await commissionRepository.technicianByUserIdFull(contract.soldByUserId, tx);
        if (tech) {
          await commissionService.computeForAmc(tx, actor, { contract, technicianId: tech.id, isRenewal: !!contract.renewedFromId });
        }
      }
      return updated;
    });
  },

  async renewContract(actor, user, contractId, input = {}) {
    const old = await amcRepository.findContractById(contractId);
    if (!old) throw new NotFoundError('AMC contract');
    if (old.status === 'RENEWED') throw new RuleViolationError('Contract has already been renewed');
    if (old.branchId) assertInScope(user, { branchId: old.branchId }, { resource: 'contract branch' });
    const plan = await amcRepository.findPlanById(input.amcPlanId ?? old.amcPlanId);
    if (!plan) throw new NotFoundError('AMC plan');

    return prisma.$transaction(async (tx) => {
      const startDate = input.startDate ?? (old.endDate > new Date() ? old.endDate : new Date());
      const contractNo = await nextCode(tx, 'AMC', { defaultPrefix: 'AMC', defaultPattern: '{prefix}{yy}{seq:6}' });
      const renewal = await amcRepository.createContract(
        { contractNo, customerId: old.customerId, amcPlanId: plan.id, branchId: old.branchId, status: 'ACTIVE', startDate, endDate: addMonths(startDate, plan.durationMonths), price: toMoney(input.price ?? plan.price), paymentStatus: 'PENDING', soldByUserId: user.id, renewedFromId: old.id },
        tx,
      );
      await amcRepository.updateContract(contractId, { status: 'RENEWED' }, tx);
      await amcRepository.addContractHistory({ amcContractId: contractId, fromStatus: old.status, toStatus: 'RENEWED', changedByUserId: user.id }, tx);
      await amcRepository.addContractHistory({ amcContractId: renewal.id, fromStatus: null, toStatus: 'ACTIVE', note: `renewed from ${old.contractNo}`, changedByUserId: user.id }, tx);
      await writeAudit(tx, { ...actor, action: 'amc.contract.renew', module: 'amc', entityType: 'AmcContract', entityId: renewal.id, beforeData: { renewedFromId: contractId } });
      return renewal;
    });
  },

  async listContracts(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'endDate', 'status'], 'createdAt');
    const where = {};
    if (query.status) where.status = query.status;
    if (query.customerId) where.customerId = query.customerId;
    if (query.branchId) where.branchId = query.branchId;
    const { rows, total } = await amcRepository.listContracts({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async getContract(user, id) {
    const contract = await amcRepository.findContractById(id);
    if (!contract) throw new NotFoundError('AMC contract');
    if (contract.branchId) assertInScope(user, { branchId: contract.branchId }, { resource: 'contract branch' });
    return contract;
  },

  async listLeads(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'status'], 'createdAt');
    const where = {};
    if (query.status) where.status = query.status;
    if (query.branchId) where.branchId = query.branchId;
    if (query.customerId) where.customerId = query.customerId;
    const { rows, total } = await amcRepository.listLeads({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async listOrders(user, query) {
    const paging = resolvePaging(query, ['orderedAt', 'status'], 'orderedAt');
    const where = {};
    if (query.status) where.status = query.status;
    if (query.branchId) where.branchId = query.branchId;
    const { rows, total } = await amcRepository.listOrders({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async getOrder(user, id) {
    const order = await amcRepository.findOrderById(id);
    if (!order) throw new NotFoundError('AMC order');
    if (order.branchId) assertInScope(user, { branchId: order.branchId }, { resource: 'order branch' });
    return order;
  },

  /**
   * Service-eligibility check: is there an active AMC covering this customer
   * (and, if given, this product model) as of `at`? A contract covers "any
   * product" when it lists no specific products, or a specific model when it
   * lists that model. Expired/cancelled/renewed contracts never qualify (they
   * are excluded by status + date window). Returns the qualifying contracts so
   * the caller can link a complaint to the applicable AMC.
   */
  async checkEligibility(user, { customerId, productModelId, at } = {}) {
    const now = at ? new Date(at) : new Date();
    const contracts = await amcRepository.findActiveContractsForCustomer(customerId, now);
    const inScope = contracts.filter((c) => {
      if (!c.branchId) return true;
      try {
        assertInScope(user, { branchId: c.branchId }, { resource: 'AMC contract' });
        return true;
      } catch {
        return false;
      }
    });
    const matching = productModelId
      ? inScope.filter((c) => c.products.length === 0 || c.products.some((p) => p.productModelId == null || p.productModelId === productModelId))
      : inScope;
    return {
      eligible: matching.length > 0,
      asOf: now,
      contracts: matching.map((c) => ({
        id: c.id,
        contractNo: c.contractNo,
        planName: c.amcPlan?.name,
        status: c.status,
        startDate: c.startDate,
        endDate: c.endDate,
        paymentStatus: c.paymentStatus,
        coversAnyProduct: c.products.length === 0,
      })),
    };
  },

  /** Upcoming-expiry list within a window (days). */
  async listExpiring(user, { days = 30, page = 1, pageSize = 20 } = {}) {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + days * 86_400_000);
    const skip = (page - 1) * pageSize;
    const { rows, total } = await amcRepository.listExpiringContracts({ now, windowEnd, skip, take: pageSize });
    return { rows, total, page, pageSize };
  },
};

export default amcService;
