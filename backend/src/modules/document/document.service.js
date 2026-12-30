/**
 * Document service: resolves a document type to its loader + template, renders a
 * real PDF (pdfkit) from the saved record, and records a `document.generate`
 * audit event. Generation is a READ of the record plus presentation — it never
 * mutates the record, so a generated document can never change a historical
 * financial value. Scope is enforced by the loader before any bytes are produced.
 */
import { nanoid } from 'nanoid';
import { prisma } from '../../database/prismaClient.js';
import { renderPdf } from './pdf.js';
import { documentLoaders } from './document.loaders.js';
import { templates } from './document.templates.js';
import { writeAudit } from '../../lib/audit.js';
import { ValidationError } from '../../lib/errors.js';

const DISCLAIMER = 'This is a computer-generated document. No physical signature is required unless stated.';

/** type -> { loader, template, permission, entityType, prefix, number(record) } */
const REGISTRY = {
  'complaint-acknowledgement': { loader: documentLoaders.complaintAck, template: templates.complaintAck, permission: 'complaint:read', entityType: 'Complaint', prefix: 'ACK', number: (r) => r.complaintNo },
  'job-sheet': { loader: documentLoaders.jobSheet, template: templates.jobSheet, permission: 'complaint:read', entityType: 'Complaint', prefix: 'JOB', number: (r) => r.complaintNo },
  'visit-report': { loader: documentLoaders.visitReport, template: templates.visitReport, permission: 'complaint:read', entityType: 'Visit', prefix: 'VISIT', number: (r) => `${r.complaint?.complaintNo}-V${r.visitNo}` },
  challan: { loader: documentLoaders.challan, template: templates.challan, permission: 'inventory:read', entityType: 'Challan', prefix: 'CH', number: (r) => r.challanNo },
  'gate-pass': { loader: documentLoaders.challan, template: templates.challan, permission: 'inventory:read', entityType: 'Challan', prefix: 'GP', number: (r) => r.challanNo },
  'purchase-order': { loader: documentLoaders.purchaseOrder, template: templates.purchaseOrder, permission: 'inventory:read', entityType: 'PurchaseOrder', prefix: 'PO', number: (r) => r.poNo },
  'amc-certificate': { loader: documentLoaders.amcCertificate, template: templates.amcCertificate, permission: 'amc:read', entityType: 'AmcContract', prefix: 'AMC', number: (r) => r.contractNo },
  'claim-summary': { loader: documentLoaders.claimSummary, template: templates.claimSummary, permission: 'claim:read', entityType: 'ClaimLine', prefix: 'CLAIM', number: (r) => r.complaint?.complaintNo },
  'proforma-invoice': { loader: documentLoaders.proforma, template: templates.proforma, permission: 'finance:read', entityType: 'ProformaInvoice', prefix: 'PI', number: (r) => r.piNo },
  'tax-invoice': { loader: documentLoaders.taxInvoice, template: templates.taxInvoice, permission: 'finance:read', entityType: 'TaxInvoice', prefix: 'INV', number: (r) => r.invoiceNo },
  'credit-note': { loader: documentLoaders.creditNote, template: templates.creditNote, permission: 'finance:read', entityType: 'CreditNote', prefix: 'CN', number: (r) => r.creditNoteNo },
  'sale-invoice': { loader: documentLoaders.saleInvoice, template: templates.saleInvoice, permission: 'sales:read', entityType: 'Sale', prefix: 'SINV', number: (r) => r.sale?.invoiceNo ?? r.sale?.saleNo },
  'salary-slip': { loader: documentLoaders.salarySlip, template: templates.salarySlip, permission: 'commission:read', entityType: 'TechnicianPayrollStatement', prefix: 'SLIP', number: (r) => r.statement?.statementNo },
};

export function documentTypes() {
  return Object.keys(REGISTRY);
}

export function permissionFor(type) {
  return REGISTRY[type]?.permission ?? null;
}

function safe(s) {
  return String(s ?? 'document').replace(/[^A-Za-z0-9._-]+/g, '_');
}

export const documentService = {
  async generate(actor, user, type, id) {
    const def = REGISTRY[type];
    if (!def) throw new ValidationError(`Unknown document type "${type}"`);

    const record = await def.loader(user, id); // scope asserted here
    const docNo = def.number(record) || id;
    const reference = `${def.prefix}-${safe(docNo)}-${nanoid(6)}`;
    const filename = `${safe(def.prefix)}-${safe(docNo)}.pdf`;

    const buffer = await renderPdf((h) => {
      def.template(h, record);
      h.setFooter({ reference, disclaimer: DISCLAIMER });
    });

    // Record generation (audit is append-only; no record mutation occurs).
    await writeAudit(prisma, {
      ...actor,
      action: 'document.generate',
      module: 'document',
      entityType: def.entityType,
      entityId: id,
      afterData: { documentType: type, reference, bytes: buffer.length },
    });

    return { filename, buffer, reference, documentType: type };
  },
};

export default documentService;
