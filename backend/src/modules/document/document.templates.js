/**
 * Per-document-type layouts. Each takes the loaded record + the pdf Helper and
 * draws the document. Values come straight from the record; financial documents
 * render the amounts SNAPSHOTTED on the saved row (never recomputed), so a
 * generated PDF can never disagree with the stored figure. Signatures/e-sign are
 * never fabricated — a document only prints a signature block if the record
 * actually carries one.
 */
import { money, fmtDate, fmtDateTime, amountInWords } from './pdf.js';

const DISCLAIMER = 'This is a computer-generated document. No physical signature is required unless stated.';

function branchAddress(branch) {
  if (!branch) return null;
  return [branch.addressLine1, branch.addressLine2, [branch.city, branch.state, branch.pincode].filter(Boolean).join(', ')].filter(Boolean).join('\n');
}
function branchIssuer(branch) {
  const org = branch?.organization;
  return { name: org?.legalName || org?.name || branch?.name || 'Service Operations', address: branchAddress(branch), contact: branch?.name ? `Branch: ${branch.name}` : null };
}
function entityIssuer(entity) {
  if (!entity) return { name: 'Billing Entity', address: null, gstin: null, pan: null };
  const statePart = [entity.state, entity.stateCode ? `(code ${entity.stateCode})` : null].filter(Boolean).join(' ');
  const address = [entity.address, statePart].filter(Boolean).join('\n') || null;
  const contact = [entity.phone, entity.email].filter(Boolean).join(' · ') || null;
  return { name: entity.legalName || entity.name || 'Billing Entity', address, gstin: entity.gstin || null, pan: entity.pan || null, contact };
}
function techName(t) {
  return t?.user?.fullName || t?.employee?.fullName || t?.code || '—';
}
function customerAddress(addr) {
  if (!addr) return null;
  return [addr.line1, addr.line2, [addr.city, addr.state, addr.pincode].filter(Boolean).join(', ')].filter(Boolean).join('\n');
}

export const templates = {
  complaintAck(h, c) {
    h.header({ issuer: branchIssuer(c.branch), title: 'SERVICE ACKNOWLEDGEMENT', meta: [['Complaint No', c.complaintNo], ['Date', fmtDate(c.createdAt)], ['Status', c.status]] });
    h.sectionTitle('Customer');
    h.keyValues([
      ['Name', c.customer?.fullName],
      ['Customer ID', c.customer?.customerCode],
      ['Phone', c.customer?.primaryPhone],
      ['Email', c.customer?.email],
    ]);
    if (c.serviceAddress) h.paragraph('Service address', customerAddress(c.serviceAddress));
    h.sectionTitle('Complaint');
    h.keyValues([
      ['Category', c.serviceCategory?.name],
      ['Type', c.complaintType?.name],
      ['Priority', c.priority],
      ['Warranty', c.warrantyStatus],
      ['Product', c.customerProduct?.productModel?.name],
      ['Serial', c.customerProduct?.serialNumber],
      ['Source', c.source],
      ['Chargeable', c.isChargeable ? 'Yes' : 'No'],
    ]);
    h.paragraph('Reported defect', c.defectReported);
    if (c.slaResolutionDueAt) h.paragraph('Target resolution by', fmtDateTime(c.slaResolutionDueAt));
    h.note('Please quote the complaint number for all follow-ups. ' + DISCLAIMER);
  },

  jobSheet(h, c) {
    h.header({ issuer: branchIssuer(c.branch), title: 'JOB SHEET', meta: [['Complaint No', c.complaintNo], ['Date', fmtDate(c.createdAt)], ['Priority', c.priority]] });
    h.sectionTitle('Customer & Product');
    h.keyValues([
      ['Customer', c.customer?.fullName],
      ['Phone', c.customer?.primaryPhone],
      ['Product', c.customerProduct?.productModel?.name],
      ['Serial', c.customerProduct?.serialNumber],
      ['Warranty', c.warrantyStatus],
      ['Type', c.complaintType?.name],
    ]);
    if (c.serviceAddress) h.paragraph('Service address', customerAddress(c.serviceAddress));
    h.paragraph('Reported defect', c.defectReported);
    h.sectionTitle('Assignment');
    h.keyValues([
      ['Technician', c.currentAssignment ? techName(c.currentAssignment.technician) : 'Unassigned'],
      ['Assigned at', c.currentAssignment ? fmtDateTime(c.currentAssignment.assignedAt) : '—'],
      ['Assignment status', c.currentAssignment?.status],
      ['SLA due', c.slaResolutionDueAt ? fmtDateTime(c.slaResolutionDueAt) : '—'],
    ]);
    h.sectionTitle('Visits');
    h.table({
      columns: [
        { key: 'no', header: '#', width: 0.08, align: 'right' },
        { key: 'tech', header: 'Technician', width: 0.3 },
        { key: 'status', header: 'Status', width: 0.18 },
        { key: 'inAt', header: 'Check-in', width: 0.22 },
        { key: 'outAt', header: 'Check-out', width: 0.22 },
      ],
      rows: (c.visits ?? []).map((v) => ({ no: v.visitNo, tech: techName(v.technician), status: v.status, inAt: fmtDateTime(v.checkInAt), outAt: fmtDateTime(v.checkOutAt) })),
    });
    h.sectionTitle('Parts requested');
    h.table({
      columns: [
        { key: 'part', header: 'Part', width: 0.5 },
        { key: 'code', header: 'Code', width: 0.22 },
        { key: 'qty', header: 'Qty', width: 0.14, align: 'right' },
        { key: 'status', header: 'Status', width: 0.14 },
      ],
      rows: (c.partRequests ?? []).map((p) => ({ part: p.sparePart?.name, code: p.sparePart?.partCode, qty: p.quantity, status: p.status })),
    });
    h.sectionTitle('Work performed (to be completed on site)');
    h.paragraph(null, '\n\n');
    h.note('Technician signature: ____________________    Customer signature: ____________________');
  },

  visitReport(h, v) {
    const c = v.complaint;
    const report = v.jobReports?.[0];
    h.header({ issuer: branchIssuer(c.branch), title: 'SERVICE VISIT REPORT', meta: [['Complaint No', c.complaintNo], ['Visit No', v.visitNo], ['Date', fmtDate(v.checkInAt ?? v.createdAt)]] });
    h.sectionTitle('Visit');
    h.keyValues([
      ['Technician', techName(v.technician)],
      ['Status', v.status],
      ['Check-in', fmtDateTime(v.checkInAt)],
      ['Check-out', fmtDateTime(v.checkOutAt)],
      ['Delayed', v.isDelayed ? 'Yes' : 'No'],
      ['GPS captured', v.checkInLat != null && v.checkInLng != null ? 'Yes (supporting evidence only)' : 'No'],
    ]);
    h.sectionTitle('Customer & Product');
    h.keyValues([
      ['Customer', c.customer?.fullName],
      ['Phone', c.customer?.primaryPhone],
      ['Product', c.customerProduct?.productModel?.name],
      ['Serial', c.customerProduct?.serialNumber],
    ]);
    h.paragraph('Work notes', v.workNotes);
    if (report) {
      h.sectionTitle('Job report');
      h.keyValues([['Report status', report.status], ['Submitted', fmtDateTime(report.submittedAt)], ['Verified', report.verifiedAt ? fmtDateTime(report.verifiedAt) : 'Pending manager verification']]);
      h.paragraph('Findings', report.findings);
      h.paragraph('Solution', report.solution);
      h.paragraph('Work done', report.workDone);
    }
    h.note('GPS location is supporting evidence only; customer OTP and photos are the primary proof of service. ' + DISCLAIMER);
  },

  challan(h, ch) {
    const mode = ch.mode;
    const title = mode === 'RGP' ? 'RETURNABLE GATE PASS (RGP)' : mode === 'NRGP' ? 'NON-RETURNABLE GATE PASS (NRGP)' : 'DELIVERY CHALLAN';
    h.header({ issuer: branchIssuer(ch.fromLocation?.branch), title, meta: [['Challan No', ch.challanNo], ['Date', fmtDate(ch.createdAt)], ['Type', ch.type], ['Status', ch.status]] });
    h.sectionTitle('Movement');
    h.keyValues([
      ['From', ch.fromLocation?.name],
      ['To', ch.toLocation?.name || (ch.toLocation?.technician ? techName(ch.toLocation.technician) : '—')],
      ['Mode', mode],
      ['Dispatched', fmtDateTime(ch.dispatchedAt)],
      ['Received', fmtDateTime(ch.receivedAt)],
      ['Transporter', ch.transporter],
      ['LR No', ch.lrNo],
      ['Vehicle', ch.truckNo],
    ]);
    h.sectionTitle('Items');
    h.table({
      columns: [
        { key: 'part', header: 'Part', width: 0.44 },
        { key: 'code', header: 'Code', width: 0.2 },
        { key: 'cond', header: 'Condition', width: 0.18 },
        { key: 'qty', header: 'Qty', width: 0.18, align: 'right' },
      ],
      rows: (ch.lines ?? []).map((l) => ({ part: l.sparePart?.name, code: l.sparePart?.partCode, cond: l.condition, qty: l.quantity })),
      totals: [['Total units', String((ch.lines ?? []).reduce((s, l) => s + (l.quantity || 0), 0)), true]],
    });
    if (mode === 'RGP') h.note('Returnable: items issued under this gate pass must be returned. ' + DISCLAIMER);
    else h.note(DISCLAIMER);
    h.paragraph(null, '\n');
    h.note('Issued by: ____________________    Received by: ____________________');
  },

  purchaseOrder(h, po) {
    h.header({ issuer: branchIssuer(po.branch), title: 'PURCHASE ORDER', meta: [['PO No', po.poNo], ['Date', fmtDate(po.poDate)], ['Type', po.type], ['Status', po.status]] });
    h.sectionTitle('Details');
    h.keyValues([
      ['Branch', po.branch?.name],
      ['Deliver to', po.location?.name],
      ['Payment term', po.paymentTerm],
      ['SAP Doc', po.sapDocNo],
    ]);
    h.sectionTitle('Line items');
    h.table({
      columns: [
        { key: 'part', header: 'Part', width: 0.5 },
        { key: 'code', header: 'Code', width: 0.22 },
        { key: 'uom', header: 'UOM', width: 0.14 },
        { key: 'qty', header: 'Qty', width: 0.14, align: 'right' },
      ],
      rows: (po.lines ?? []).map((l) => ({ part: l.sparePart?.name, code: l.sparePart?.partCode, uom: l.sparePart?.uom, qty: l.quantity })),
      totals: [['Total ordered units', String((po.lines ?? []).reduce((s, l) => s + (l.quantity || 0), 0)), true]],
    });
    h.note('Prices/taxes are governed by the applicable purchase agreement and are not asserted on this document unless configured. ' + DISCLAIMER);
    h.paragraph(null, '\n');
    h.note('Approved by: ____________________');
  },

  amcCertificate(h, ct) {
    h.header({ issuer: branchIssuer(ct.branch), title: 'AMC CERTIFICATE', meta: [['Certificate No', ct.contractNo], ['Issued', fmtDate(new Date())], ['Status', ct.status]] });
    h.sectionTitle('Coverage');
    h.keyValues([
      ['Customer', ct.customer?.fullName],
      ['Customer ID', ct.customer?.customerCode],
      ['Phone', ct.customer?.primaryPhone],
      ['Plan', ct.amcPlan?.name],
      ['Plan code', ct.amcPlan?.code],
      ['Duration', `${ct.amcPlan?.durationMonths ?? '—'} months`],
      ['Start date', fmtDate(ct.startDate)],
      ['Expiry date', fmtDate(ct.endDate)],
      ['Contract value', money(ct.price, { symbol: 'INR' })],
      ['Payment status', ct.paymentStatus],
    ]);
    const addr = ct.customer?.addresses?.[0];
    if (addr) h.paragraph('Registered address', customerAddress(addr));
    if (ct.amcPlan?.coverageTerms) h.paragraph('Coverage terms', ct.amcPlan.coverageTerms);
    h.sectionTitle('Covered products');
    h.table({
      columns: [
        { key: 'model', header: 'Product model', width: 0.5 },
        { key: 'serial', header: 'Serial', width: 0.3 },
        { key: 'note', header: 'Coverage note', width: 0.2 },
      ],
      rows: (ct.products ?? []).map((p) => ({ model: p.productModel?.name || 'Any covered product', serial: p.serialNumber, note: p.coverageNote })),
    });
    h.note('This certificate is valid for the coverage period shown above, subject to plan terms. ' + DISCLAIMER);
  },

  claimSummary(h, cl) {
    const c = cl.complaint;
    h.header({ issuer: branchIssuer(c.branch), title: 'CLAIM SUMMARY', meta: [['Complaint No', c.complaintNo], ['Period', `${String(cl.claimPeriodMonth).padStart(2, '0')}/${cl.claimPeriodYear}`], ['Status', cl.status]] });
    h.sectionTitle('Claim');
    h.keyValues([
      ['Customer', c.customer?.fullName],
      ['Complaint type', c.complaintType?.name],
      ['Warranty', cl.warrantyStatus],
      ['Payout matrix', cl.payoutMatrix ? `${cl.payoutMatrix.name} v${cl.payoutMatrix.version}` : '—'],
      ['Applied payout', money(cl.appliedPayoutAmount, { symbol: 'INR' })],
      ['Submitted', fmtDateTime(cl.submittedAt)],
      ['SSI approved', fmtDateTime(cl.ssiApprovedAt)],
      ['Resubmissions', cl.resubmitCount],
    ]);
    h.sectionTitle('Status history');
    h.table({
      columns: [
        { key: 'when', header: 'When', width: 0.28 },
        { key: 'from', header: 'From', width: 0.22 },
        { key: 'to', header: 'To', width: 0.22 },
        { key: 'amt', header: 'Amount', width: 0.28, align: 'right' },
      ],
      rows: (cl.statusHistory ?? []).map((s) => ({ when: fmtDateTime(s.changedAt), from: s.fromStatus ?? '—', to: s.toStatus, amt: s.appliedPayoutAmount != null ? money(s.appliedPayoutAmount) : '—' })),
    });
    h.note('The payout amount is the value snapshotted on the claim at eligibility from the active payout matrix version. ' + DISCLAIMER);
  },

  proforma(h, pf) {
    h.header({ issuer: branchIssuer(pf.branch), title: 'PROFORMA INVOICE', meta: [['Proforma No', pf.piNo], ['Period', `${String(pf.claimPeriodMonth).padStart(2, '0')}/${pf.claimPeriodYear}`], ['Status', pf.status]] });
    h.sectionTitle('Summary');
    h.keyValues([
      ['Branch', pf.branch?.name],
      ['Call count', pf.callCount],
      ['Total amount', money(pf.totalAmount, { symbol: 'INR' })],
      ['Generated', fmtDate(pf.createdAt)],
    ]);
    h.sectionTitle('Claims included');
    h.table({
      columns: [
        { key: 'cmp', header: 'Complaint', width: 0.4 },
        { key: 'warr', header: 'Warranty', width: 0.3 },
        { key: 'amt', header: 'Payout', width: 0.3, align: 'right' },
      ],
      rows: (pf.claimLines ?? []).map((cl) => ({ cmp: cl.complaint?.complaintNo, warr: cl.warrantyStatus, amt: money(cl.appliedPayoutAmount) })),
      totals: [['Total (INR)', money(pf.totalAmount), true]],
    });
    h.note('A proforma invoice is not a tax invoice and is not a demand for payment. ' + DISCLAIMER);
  },

  taxInvoice(h, inv) {
    const interState = Number(inv.igstAmount) > 0;
    h.header({ issuer: entityIssuer(inv.billingEntity), title: inv.status === 'REVISED' ? 'TAX INVOICE (REVISED)' : 'TAX INVOICE', meta: [['Invoice No', inv.invoiceNo], ['Date', fmtDate(inv.invoiceDate)], ['Status', inv.status]] });
    h.sectionTitle('Billing');
    h.keyValues([
      ['Billing entity', inv.billingEntity?.name],
      ['GSTIN', inv.billingEntity?.gstin],
      ['Place of supply', inv.placeOfSupply],
      ['Proforma', inv.proformaInvoice?.piNo],
      ['Branch', inv.proformaInvoice?.branch?.name],
      ['Supply type', interState ? 'Inter-state (IGST)' : 'Intra-state (CGST+SGST)'],
    ]);
    h.sectionTitle('Line items');
    h.table({
      columns: [
        { key: 'desc', header: 'Description', width: 0.34 },
        { key: 'hsn', header: 'HSN', width: 0.12 },
        { key: 'qty', header: 'Qty', width: 0.08, align: 'right' },
        { key: 'taxable', header: 'Taxable', width: 0.16, align: 'right' },
        { key: 'rate', header: 'Tax %', width: 0.14, align: 'right' },
        { key: 'total', header: 'Line total', width: 0.16, align: 'right' },
      ],
      rows: (inv.lines ?? []).map((l) => ({
        desc: l.description,
        hsn: l.hsnCode,
        qty: l.quantity,
        taxable: money(l.taxableAmount),
        rate: interState ? `${Number(l.igstRate)} (IGST)` : `${Number(l.cgstRate) + Number(l.sgstRate)}`,
        total: money(l.lineTotal),
      })),
      totals: [
        ['Subtotal', money(inv.subtotal)],
        ...(interState ? [['IGST', money(inv.igstAmount)]] : [['CGST', money(inv.cgstAmount)], ['SGST', money(inv.sgstAmount)]]),
        ['Total (INR)', money(inv.totalAmount), true],
      ],
    });
    h.paragraph('Amount in words', amountInWords(inv.totalAmount));
    const paid = (inv.payments ?? []).reduce((s, p) => s + Number(p.amount), 0);
    const credited = (inv.creditNotes ?? []).reduce((s, cn) => s + Number(cn.amount), 0);
    if (paid || credited) {
      h.keyValues([
        ['Payments recorded', money(paid, { symbol: 'INR' })],
        ['Credit notes', money(credited, { symbol: 'INR' })],
        ['Net outstanding', money(Number(inv.totalAmount) - paid - credited, { symbol: 'INR' })],
      ], { columns: 3 });
    }
    // Only print a signature line if the record actually carries an e-sign; never fabricate one.
    if (inv.signedBy) h.paragraph('Digitally signed by', `${inv.signedBy}${inv.signedAt ? ` on ${fmtDateTime(inv.signedAt)}` : ''}`);
    else h.note('No e-signature is recorded on this invoice.');
    h.note(DISCLAIMER);
  },

  creditNote(h, cn) {
    const inv = cn.taxInvoice;
    h.header({ issuer: entityIssuer(inv?.billingEntity), title: 'CREDIT NOTE', meta: [['Credit Note No', cn.creditNoteNo], ['Date', fmtDate(cn.issuedAt)], ['Against invoice', inv?.invoiceNo]] });
    h.sectionTitle('Details');
    h.keyValues([
      ['Billing entity', inv?.billingEntity?.name],
      ['GSTIN', inv?.billingEntity?.gstin],
      ['Against invoice', inv?.invoiceNo],
      ['Invoice total', money(inv?.totalAmount, { symbol: 'INR' })],
      ['Credit amount', money(cn.amount, { symbol: 'INR' })],
    ]);
    h.paragraph('Amount in words', amountInWords(cn.amount));
    if (cn.note) h.paragraph('Note', cn.note);
    h.note('This credit note reduces the amount receivable against the referenced tax invoice. ' + DISCLAIMER);
  },

  saleInvoice(h, rec) {
    const { sale, customer, technician, billingEntity, branch, payments } = rec;
    const issuer = billingEntity ? entityIssuer(billingEntity) : branchIssuer(branch);
    const invoiced = Boolean(sale.invoiceNo);
    h.header({
      issuer,
      title: invoiced ? 'TAX INVOICE' : 'BILL (PROFORMA)',
      meta: invoiced
        ? [['Invoice No', sale.invoiceNo], ['Date', fmtDate(sale.invoicedAt)], ['Sale No', sale.saleNo], ['Status', sale.status]]
        : [['Bill No', sale.saleNo], ['Date', fmtDate(sale.createdAt)], ['Status', sale.status]],
    });
    h.sectionTitle('Customer & seller');
    h.keyValues([
      ['Customer', customer?.fullName],
      ['Phone', customer?.primaryPhone],
      ['Customer ID', customer?.customerCode],
      ['Sold by (technician)', techName(technician)],
      ['Billing entity', billingEntity?.name],
      ['GSTIN', billingEntity?.gstin],
    ]);
    h.sectionTitle('Items');
    h.table({
      columns: [
        { key: 'item', header: 'Item', width: 0.3 },
        { key: 'code', header: 'Code', width: 0.14 },
        { key: 'qty', header: 'Qty', width: 0.07, align: 'right' },
        { key: 'list', header: 'List', width: 0.12, align: 'right' },
        { key: 'disc', header: 'Disc/unit', width: 0.12, align: 'right' },
        { key: 'rate', header: 'Tax %', width: 0.09, align: 'right' },
        { key: 'total', header: 'Line total', width: 0.16, align: 'right' },
      ],
      rows: [
        // Service / labour charge (snapshotted from the complaint) shown first.
        ...(Number(sale.serviceChargeTaxable) > 0 || Number(sale.serviceChargeAmount) > 0
          ? [{
              item: sale.serviceChargeLabel || 'Service / labour charge',
              code: '—',
              qty: 1,
              list: money(sale.serviceChargeTaxable),
              disc: money(0),
              rate: `${Number(sale.serviceChargeGstPct)}`,
              total: money(Number(sale.serviceChargeTaxable) + Number(sale.serviceChargeTax)),
            }]
          : []),
        ...(sale.lines ?? []).map((l) => ({
          item: `${l.itemName}${l.itemKind === 'SPARE_PART' ? ' (part)' : ''}`,
          code: l.itemCode,
          qty: l.quantity,
          list: money(l.unitListPrice),
          disc: money(l.unitDiscount),
          rate: `${Number(l.taxRatePct)}`,
          total: money(l.lineTotal),
        })),
      ],
      totals: [
        ['Taxable value', money(sale.subtotal)],
        ['Discount', money(sale.discountTotal)],
        ['Tax (GST)', money(sale.taxTotal)],
        ['Total (INR)', money(sale.grandTotal), true],
      ],
    });
    h.paragraph('Amount in words', amountInWords(sale.grandTotal));
    const paid = (payments ?? []).reduce((s, p) => s + Number(p.amount), 0);
    h.keyValues([
      ['Payment status', sale.paymentStatus],
      ['Paid', money(paid, { symbol: 'INR' })],
      ['Outstanding', money(Number(sale.grandTotal) - paid, { symbol: 'INR' })],
    ], { columns: 3 });
    h.note(
      (billingEntity?.declaration ? billingEntity.declaration + ' ' : '') +
      (invoiced
        ? 'Prices, discounts and tax shown are the values captured at the time of sale. '
        : 'This is a proforma bill for the customer, not a final tax invoice. Prices and the ongoing discount are as configured by the company. ') + DISCLAIMER,
    );
  },

  salarySlip(h, rec) {
    const { statement, breakdown, technician, period, billingEntity } = rec;
    const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const periodLabel = period ? `${MONTHS[period.month]} ${period.year}` : '—';
    const EARNING_LABELS = {
      SERVICE_COMMISSION: 'Service commission',
      PRODUCT_COMMISSION: 'Product commission',
      SPARE_PARTS_COMMISSION: 'Spare-parts commission',
      AMC_COMMISSION: 'AMC commission',
      MONTHLY_INCENTIVE: 'Monthly incentive',
      PERFORMANCE_BONUS: 'Performance bonus',
      CUSTOMER_FEEDBACK_INCENTIVE: 'Customer-feedback incentive',
      SPECIAL_BONUS: 'Special bonus',
      OTHER_EARNINGS: 'Other earnings',
    };
    h.header({
      issuer: entityIssuer(billingEntity),
      title: 'SALARY SLIP',
      meta: [['Statement No', statement.statementNo], ['Period', periodLabel], ['Status', statement.status]],
    });
    h.sectionTitle('Technician');
    h.keyValues([
      ['Name', techName(technician)],
      ['Technician ID', technician?.code],
      ['Period', periodLabel],
      ['Generated', fmtDate(statement.createdAt)],
    ]);

    // Earnings: fixed salary + commission ledger grouped by category.
    const byCat = new Map();
    for (const e of breakdown?.earnings ?? []) {
      byCat.set(e.category, Number(byCat.get(e.category) ?? 0) + Number(e.amount));
    }
    const earningRows = [{ head: 'Fixed monthly salary', amt: money(statement.fixedSalary) }];
    for (const [cat, amt] of byCat) earningRows.push({ head: EARNING_LABELS[cat] || cat, amt: money(amt) });
    h.sectionTitle('Earnings');
    h.table({
      columns: [{ key: 'head', header: 'Component', width: 0.7 }, { key: 'amt', header: 'Amount', width: 0.3, align: 'right' }],
      rows: earningRows,
      totals: [['Gross earnings', money(statement.grossAmount), true]],
    });

    // Deductions
    h.sectionTitle('Deductions');
    const dedRows = (breakdown?.deductions ?? []).map((d) => ({ head: d.category === 'ADVANCE_RECOVERY' ? 'Advance recovery' : d.category === 'COMMISSION_CLAWBACK' ? 'Commission clawback' : d.category, amt: money(d.amount) }));
    h.table({
      columns: [{ key: 'head', header: 'Component', width: 0.7 }, { key: 'amt', header: 'Amount', width: 0.3, align: 'right' }],
      rows: dedRows,
      totals: [['Total deductions', money(statement.deductionTotal), true]],
    });

    h.sectionTitle('Net pay');
    h.keyValues([
      ['Gross', money(statement.grossAmount, { symbol: 'INR' })],
      ['Deductions', money(statement.deductionTotal, { symbol: 'INR' })],
      ['Net payable', money(statement.netAmount, { symbol: 'INR' })],
    ], { columns: 3 });
    h.paragraph('Net pay in words', amountInWords(statement.netAmount));
    if (statement.paymentReference) h.keyValues([['Payment reference', statement.paymentReference], ['Paid on', fmtDate(statement.paidAt)]]);
    h.note(
      (billingEntity?.declaration ? billingEntity.declaration + ' ' : '') +
      'Salary and earning figures are the values consolidated for this period from the technician earnings ledger. ' +
      (statement.status === 'LOCKED' ? 'This statement is locked; the figures are final. ' : 'This statement is not yet locked; figures may change until it is locked. ') + DISCLAIMER,
    );
  },
};

export default templates;
