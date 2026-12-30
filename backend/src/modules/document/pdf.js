/**
 * Low-level PDF toolkit (pdfkit, pure-JS — no native binary, no headless browser).
 *
 * This is a thin, enterprise-print-oriented layer over pdfkit: an issuer header,
 * a document meta box, key/value rows, a line-item table with totals, section
 * rules and a footer carrying a generation reference + "computer generated"
 * disclaimer. Everything a template draws comes from the saved record passed in;
 * nothing here invents values. Templates call `renderPdf(builder)` and get a
 * Buffer back.
 */
import PDFDocument from 'pdfkit';

const INK = '#1f2937'; // slate-800
const MUTED = '#6b7280'; // gray-500
const LINE = '#d1d5db'; // gray-300
const ACCENT = '#4f46e5'; // indigo-600 (single restrained accent)

const PAGE = { size: 'A4', margin: 42 };
const FONT = 'Helvetica';
const FONT_BOLD = 'Helvetica-Bold';

/** Collect a pdfkit document's output into a single Buffer. */
export function renderPdf(build) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ ...PAGE, bufferPages: true, info: {} });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      const h = new Helper(doc);
      build(h);
      h.finalizeFooters();
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

class Helper {
  constructor(doc) {
    this.doc = doc;
    this.left = doc.page.margins.left;
    this.right = doc.page.width - doc.page.margins.right;
    this.width = this.right - this.left;
    this._footer = null;
  }

  /** Issuer block (left) + document title & meta (right). */
  header({ issuer, title, meta = [] }) {
    const { doc } = this;
    const top = doc.y;
    // Issuer (left column)
    doc.fillColor(INK).font(FONT_BOLD).fontSize(15).text(issuer.name ?? 'Service Operations', this.left, top, { width: this.width * 0.58 });
    doc.font(FONT).fontSize(8.5).fillColor(MUTED);
    const issuerLines = [issuer.address, issuer.gstin ? `GSTIN: ${issuer.gstin}` : null, issuer.pan ? `PAN: ${issuer.pan}` : null, issuer.contact].filter(Boolean);
    if (issuerLines.length) doc.text(issuerLines.join('\n'), { width: this.width * 0.58 });

    // Title + meta (right column)
    doc.font(FONT_BOLD).fontSize(16).fillColor(ACCENT).text(title, this.left + this.width * 0.58, top, { width: this.width * 0.42, align: 'right' });
    doc.font(FONT).fontSize(9).fillColor(INK);
    for (const [k, val] of meta) {
      doc.text(`${k}: ${val ?? '—'}`, this.left + this.width * 0.58, doc.y, { width: this.width * 0.42, align: 'right' });
    }
    const bottom = Math.max(doc.y, top + issuerLines.length * 11 + 20);
    doc.y = bottom + 6;
    this.rule(ACCENT, 1.2);
    doc.moveDown(0.6);
  }

  rule(color = LINE, w = 0.7) {
    const { doc } = this;
    doc.save().strokeColor(color).lineWidth(w).moveTo(this.left, doc.y).lineTo(this.right, doc.y).stroke().restore();
    doc.y += 2;
  }

  sectionTitle(text) {
    const { doc } = this;
    doc.moveDown(0.5);
    doc.font(FONT_BOLD).fontSize(10.5).fillColor(INK).text(text.toUpperCase(), this.left);
    doc.moveDown(0.15);
    this.rule(LINE, 0.6);
    doc.moveDown(0.3);
  }

  /** Two-column key/value grid. `rows` is an array of [label, value]. */
  keyValues(rows, { columns = 2 } = {}) {
    const { doc } = this;
    const colW = this.width / columns;
    const startY = doc.y;
    let col = 0;
    let rowY = startY;
    let maxY = startY;
    for (const [label, value] of rows) {
      const x = this.left + col * colW;
      doc.font(FONT).fontSize(8).fillColor(MUTED).text(String(label).toUpperCase(), x, rowY, { width: colW - 12 });
      doc.font(FONT).fontSize(10).fillColor(INK).text(value == null || value === '' ? '—' : String(value), x, doc.y, { width: colW - 12 });
      maxY = Math.max(maxY, doc.y);
      col += 1;
      if (col >= columns) {
        col = 0;
        rowY = maxY + 6;
        doc.y = rowY;
      } else {
        doc.y = rowY;
      }
    }
    doc.y = maxY + 8;
  }

  /**
   * Line-item table. `columns` = [{ key, header, width (fraction), align }].
   * `rows` = array of objects. `totals` = array of [label, value].
   */
  table({ columns, rows, totals = [] }) {
    const { doc } = this;
    const widths = columns.map((c) => c.width * this.width);
    const xs = [];
    let acc = this.left;
    for (const w of widths) {
      xs.push(acc);
      acc += w;
    }
    const drawRow = (cells, { bold = false, bg = null, size = 9 } = {}) => {
      const padY = 4;
      const heights = cells.map((text, i) =>
        doc.font(bold ? FONT_BOLD : FONT).fontSize(size).heightOfString(String(text ?? ''), { width: widths[i] - 8, align: columns[i].align ?? 'left' }),
      );
      const rowH = Math.max(...heights) + padY * 2;
      if (doc.y + rowH > doc.page.height - doc.page.margins.bottom - 40) this.addPage();
      const y = doc.y;
      if (bg) doc.save().rect(this.left, y, this.width, rowH).fill(bg).restore();
      cells.forEach((text, i) => {
        doc.font(bold ? FONT_BOLD : FONT).fontSize(size).fillColor(bold ? INK : INK).text(String(text ?? ''), xs[i] + 4, y + padY, { width: widths[i] - 8, align: columns[i].align ?? 'left' });
      });
      doc.y = y + rowH;
      doc.save().strokeColor(LINE).lineWidth(0.4).moveTo(this.left, doc.y).lineTo(this.right, doc.y).stroke().restore();
    };
    // Header
    drawRow(columns.map((c) => c.header), { bold: true, bg: '#f3f4f6', size: 8.5 });
    if (rows.length === 0) {
      doc.font(FONT).fontSize(9).fillColor(MUTED).text('No line items.', this.left + 4, doc.y + 6);
      doc.y += 20;
    }
    for (const r of rows) drawRow(columns.map((c) => r[c.key]), {});
    // Totals (right aligned block)
    if (totals.length) {
      doc.moveDown(0.4);
      const labelW = this.width * 0.72;
      for (const [label, value, strong] of totals) {
        const y = doc.y;
        doc.font(strong ? FONT_BOLD : FONT).fontSize(strong ? 10.5 : 9.5).fillColor(INK).text(String(label), this.left, y, { width: labelW, align: 'right' });
        doc.font(strong ? FONT_BOLD : FONT).fontSize(strong ? 10.5 : 9.5).fillColor(strong ? ACCENT : INK).text(String(value), this.left + labelW, y, { width: this.width - labelW, align: 'right' });
        doc.y = y + (strong ? 16 : 14);
      }
    }
  }

  paragraph(label, text) {
    const { doc } = this;
    if (label) doc.font(FONT).fontSize(8).fillColor(MUTED).text(label.toUpperCase(), this.left);
    doc.font(FONT).fontSize(10).fillColor(INK).text(text == null || text === '' ? '—' : String(text), this.left, doc.y, { width: this.width });
    doc.moveDown(0.5);
  }

  note(text) {
    const { doc } = this;
    doc.moveDown(0.4);
    doc.font('Helvetica-Oblique').fontSize(8.5).fillColor(MUTED).text(text, this.left, doc.y, { width: this.width });
  }

  addPage() {
    this.doc.addPage();
    this.doc.y = this.doc.page.margins.top;
  }

  /** Register footer text drawn on every page at finalize time. */
  setFooter({ reference, disclaimer }) {
    this._footer = { reference, disclaimer };
  }

  finalizeFooters() {
    const { doc } = this;
    const f = this._footer;
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      const y = doc.page.height - doc.page.margins.bottom - 16;
      doc.save().strokeColor(LINE).lineWidth(0.5).moveTo(this.left, y - 4).lineTo(this.right, y - 4).stroke().restore();
      doc.font(FONT).fontSize(7.5).fillColor(MUTED);
      const refLine = f?.reference ? `Ref: ${f.reference}` : '';
      doc.text(refLine, this.left, y, { width: this.width * 0.6, align: 'left' });
      doc.text(`Page ${i - range.start + 1} of ${range.count}`, this.left + this.width * 0.6, y, { width: this.width * 0.4, align: 'right' });
      if (f?.disclaimer) doc.text(f.disclaimer, this.left, y + 9, { width: this.width, align: 'left' });
    }
  }
}

/** Format a Decimal/number/string as a money string (no currency symbol by default). */
export function money(value, { symbol = '' } = {}) {
  const n = Number(value ?? 0);
  const s = n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return symbol ? `${symbol} ${s}` : s;
}

/** Format a date as DD MMM YYYY (UTC, locale-stable). */
export function fmtDate(d) {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function fmtDateTime(d) {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  return `${fmtDate(d)} ${date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' })} UTC`;
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`;
}
function threeDigits(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return `${h ? ONES[h] + ' Hundred' + (r ? ' ' : '') : ''}${r ? twoDigits(r) : ''}`;
}

/** Indian-system amount in words from a number faithfully derived from the stored total. */
export function amountInWords(value, currency = 'Rupees') {
  const num = Math.round(Number(value ?? 0) * 100) / 100;
  const whole = Math.floor(num);
  const paise = Math.round((num - whole) * 100);
  if (whole === 0 && paise === 0) return `${currency} Zero Only`;
  let n = whole;
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundred = n;
  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(threeDigits(hundred));
  let words = parts.join(' ').trim();
  if (!words) words = 'Zero';
  let out = `${currency} ${words}`;
  if (paise) out += ` and ${twoDigits(paise)} Paise`;
  return `${out} Only`;
}

export default { renderPdf, money, fmtDate, fmtDateTime, amountInWords };
