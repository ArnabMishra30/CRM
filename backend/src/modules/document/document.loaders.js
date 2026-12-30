/**
 * Document data loaders — this module's read repository.
 *
 * Each loader fetches exactly the saved record (+ the joins a template needs) and
 * asserts the caller's branch/dealer scope BEFORE any bytes are produced, so a
 * document can never be generated for a record outside the user's scope. Loaders
 * return plain records; templates format them. Nothing here computes or invents a
 * value — a document always mirrors the stored row and its financial snapshot.
 */
import { prisma } from '../../database/prismaClient.js';
import { assertInScope } from '../../lib/scope.js';
import { payrollService } from '../payroll/payroll.service.js';
import { NotFoundError, RuleViolationError } from '../../lib/errors.js';

const techUser = { include: { user: { select: { fullName: true, email: true } }, employee: { select: { fullName: true } } } };

export const documentLoaders = {
  async complaintAck(user, id) {
    const complaint = await prisma.complaint.findUnique({
      where: { id },
      include: {
        customer: true,
        serviceAddress: true,
        branch: { include: { organization: true } },
        dealer: true,
        complaintType: true,
        serviceCategory: true,
        customerProduct: { include: { productModel: true } },
        slaPolicy: true,
      },
    });
    if (!complaint) throw new NotFoundError('Complaint');
    assertInScope(user, { branchId: complaint.branchId, dealerId: complaint.dealerId }, { resource: 'complaint' });
    return complaint;
  },

  async jobSheet(user, complaintId) {
    const complaint = await prisma.complaint.findUnique({
      where: { id: complaintId },
      include: {
        customer: true,
        serviceAddress: true,
        branch: { include: { organization: true } },
        complaintType: true,
        customerProduct: { include: { productModel: true } },
        currentAssignment: { include: { technician: techUser } },
        partRequests: { include: { sparePart: true } },
        visits: { orderBy: { visitNo: 'asc' }, include: { technician: techUser } },
      },
    });
    if (!complaint) throw new NotFoundError('Complaint');
    assertInScope(user, { branchId: complaint.branchId, dealerId: complaint.dealerId }, { resource: 'complaint' });
    return complaint;
  },

  async visitReport(user, visitId) {
    const visit = await prisma.visit.findUnique({
      where: { id: visitId },
      include: {
        technician: techUser,
        complaint: { include: { customer: true, branch: { include: { organization: true } }, serviceAddress: true, customerProduct: { include: { productModel: true } } } },
        jobReports: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!visit) throw new NotFoundError('Visit');
    assertInScope(user, { branchId: visit.complaint.branchId, dealerId: visit.complaint.dealerId }, { resource: 'complaint' });
    return visit;
  },

  async challan(user, id) {
    const challan = await prisma.challan.findUnique({
      where: { id },
      include: {
        fromLocation: { include: { branch: { include: { organization: true } } } },
        toLocation: { include: { branch: true, technician: techUser } },
        lines: { include: { sparePart: true } },
      },
    });
    if (!challan) throw new NotFoundError('Challan');
    const branchId = challan.fromLocation?.branchId ?? challan.toLocation?.branchId ?? null;
    if (branchId) assertInScope(user, { branchId }, { resource: 'challan' });
    return challan;
  },

  async purchaseOrder(user, id) {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        branch: { include: { organization: true } },
        location: true,
        lines: { include: { sparePart: true } },
      },
    });
    if (!po) throw new NotFoundError('Purchase order');
    if (po.branchId) assertInScope(user, { branchId: po.branchId }, { resource: 'purchase order' });
    return po;
  },

  async amcCertificate(user, contractId) {
    const contract = await prisma.amcContract.findUnique({
      where: { id: contractId },
      include: {
        customer: { include: { addresses: { where: { isPrimary: true }, take: 1 } } },
        amcPlan: true,
        branch: { include: { organization: true } },
        products: { include: { productModel: true } },
      },
    });
    if (!contract) throw new NotFoundError('AMC contract');
    if (contract.branchId) assertInScope(user, { branchId: contract.branchId }, { resource: 'AMC contract' });
    // A certificate attests ACTIVE coverage. Never certify an expired/cancelled/
    // renewed contract as if it were live.
    if (!['ACTIVE', 'EXPIRING'].includes(contract.status)) {
      throw new RuleViolationError(`A certificate can only be generated for an ACTIVE contract (this is ${contract.status})`);
    }
    return contract;
  },

  async claimSummary(user, claimId) {
    const claim = await prisma.claimLine.findUnique({
      where: { id: claimId },
      include: {
        complaint: { include: { customer: true, branch: { include: { organization: true } }, complaintType: true } },
        payoutMatrix: true,
        statusHistory: { orderBy: { changedAt: 'asc' } },
      },
    });
    if (!claim) throw new NotFoundError('Claim');
    assertInScope(user, { branchId: claim.branchId }, { resource: 'claim' });
    return claim;
  },

  async proforma(user, id) {
    const proforma = await prisma.proformaInvoice.findUnique({
      where: { id },
      include: {
        branch: { include: { organization: true } },
        claimLines: { include: { complaint: { select: { complaintNo: true, warrantyStatus: true } } } },
        taxInvoices: { select: { id: true, invoiceNo: true, status: true } },
      },
    });
    if (!proforma) throw new NotFoundError('Proforma invoice');
    assertInScope(user, { branchId: proforma.branchId }, { resource: 'proforma' });
    return proforma;
  },

  async taxInvoice(user, id) {
    const invoice = await prisma.taxInvoice.findUnique({
      where: { id },
      include: {
        lines: true,
        billingEntity: true,
        proformaInvoice: { include: { branch: { include: { organization: true } } } },
        payments: true,
        creditNotes: true,
      },
    });
    if (!invoice) throw new NotFoundError('Tax invoice');
    assertInScope(user, { branchId: invoice.proformaInvoice?.branchId }, { resource: 'tax invoice' });
    return invoice;
  },

  async saleInvoice(user, id) {
    const sale = await prisma.sale.findUnique({ where: { id }, include: { lines: { orderBy: { itemName: 'asc' } } } });
    if (!sale) throw new NotFoundError('Sale');
    // A not-yet-invoiced sale renders as a proforma BILL (the technician can
    // share it on the spot); once invoiced it becomes a TAX INVOICE. The
    // template distinguishes the two by the presence of invoiceNo.
    // Sale relations are soft FKs (scalar ids); fetch the referenced rows.
    const [customer, technician, billingEntity, branch, payments] = await Promise.all([
      prisma.customer.findUnique({ where: { id: sale.customerId }, select: { fullName: true, primaryPhone: true, customerCode: true } }),
      prisma.technician.findUnique({ where: { id: sale.technicianId }, select: { code: true, userId: true, user: { select: { fullName: true } } } }),
      sale.billingEntityId
        ? prisma.billingEntity.findUnique({ where: { id: sale.billingEntityId } })
        : prisma.billingEntity.findFirst({ where: { isDefault: true }, orderBy: { createdAt: 'asc' } }),
      sale.branchId ? prisma.branch.findUnique({ where: { id: sale.branchId }, include: { organization: true } }) : Promise.resolve(null),
      prisma.salePayment.findMany({ where: { saleId: id }, orderBy: { receivedAt: 'asc' } }),
    ]);
    const isSelf = technician?.userId === user.id;
    assertInScope(user, { branchId: sale.branchId, isSelf }, { resource: 'sale' });
    return { sale, customer, technician, billingEntity, branch, payments };
  },

  /** Salary slip for a technician payroll statement. Scope asserted by payrollService. */
  async salarySlip(user, id) {
    const { statement, breakdown } = await payrollService.getStatement(user, id); // scope-checked + breakdown
    const [technician, period, billingEntity] = await Promise.all([
      prisma.technician.findUnique({ where: { id: statement.technicianId }, select: { code: true, userId: true, user: { select: { fullName: true, email: true } } } }),
      prisma.payrollPeriod.findUnique({ where: { id: statement.payrollPeriodId }, select: { year: true, month: true } }),
      prisma.billingEntity.findFirst({ where: { isDefault: true }, orderBy: { createdAt: 'asc' } }),
    ]);
    return { statement, breakdown, technician, period, billingEntity };
  },

  async creditNote(user, id) {
    const cn = await prisma.creditNote.findUnique({
      where: { id },
      include: {
        taxInvoice: { include: { billingEntity: true, proformaInvoice: { include: { branch: { include: { organization: true } } } } } },
      },
    });
    if (!cn) throw new NotFoundError('Credit note');
    assertInScope(user, { branchId: cn.taxInvoice?.proformaInvoice?.branchId }, { resource: 'credit note' });
    return cn;
  },
};

export default documentLoaders;
