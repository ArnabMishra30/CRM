import { api } from '@/lib/api-client';
import type { Paginated } from '@/types/api';

/**
 * Sales — technician-led quotations and sales of finished products and spare
 * parts. Prices are computed and validated on the backend from the item master
 * (list price, discount guard-rails, GST) and frozen as a snapshot on every
 * line, so a later master-price change never alters a historical quote/sale.
 *
 * Quotation lifecycle: DRAFT → PRESENTED → ACCEPTED / REJECTED / EXPIRED.
 * A customer must explicitly accept (signature/photo evidence) before a sale.
 * Sale lifecycle: DRAFT → CONFIRMED (stock deducted, commission computed) →
 * INVOICED → HANDED_OVER; or CANCELLED (restocked, commission reversed).
 *
 * Paths/params match backend sales.routes.js exactly.
 */
export type SaleItemKind = 'PRODUCT' | 'SPARE_PART';
export type DiscountType = 'NONE' | 'FIXED' | 'PERCENT';
export type QuotationStatus = 'DRAFT' | 'PRESENTED' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CONVERTED';
export type SaleStatus = 'DRAFT' | 'CONFIRMED' | 'INVOICED' | 'HANDED_OVER' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'PARTIAL' | 'COMPLETED' | 'FAILED';
export type AcceptanceMethod = 'NONE' | 'SIGNATURE' | 'PHOTO' | 'OTP';
export type SalePaymentMethod = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER' | 'OTHER';
export type HandoverMethod = 'NONE' | 'OTP' | 'SIGNATURE' | 'PHOTO';

/** One line as the client sends it; the backend prices it. */
export interface LineInput {
  itemKind: SaleItemKind;
  productModelId?: string;
  sparePartId?: string;
  quantity: number;
  discountType?: DiscountType;
  discountValue?: string | number;
  /** A warranty/free line: recorded (stock still deducts) but charged nothing. */
  noCharge?: boolean;
}

/** A priced line snapshot returned by the backend. */
export interface QuotationLine {
  id: string;
  itemKind: SaleItemKind;
  productModelId?: string | null;
  sparePartId?: string | null;
  itemName: string;
  itemCode?: string | null;
  imageUrl?: string | null;
  quantity: number;
  unitListPrice: string;
  discountType: DiscountType;
  discountValue: string;
  unitDiscount: string;
  unitOfferPrice: string;
  taxConfigId?: string | null;
  taxRatePct: string;
  taxAmount: string;
  lineSubtotal: string;
  lineTotal: string;
}

export interface Quotation {
  id: string;
  quoteNo: string;
  status: QuotationStatus;
  customerId: string;
  technicianId: string;
  branchId?: string | null;
  complaintId?: string | null;
  visitId?: string | null;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  grandTotal: string;
  validUntil?: string | null;
  notes?: string | null;
  acceptanceMethod: AcceptanceMethod;
  acceptanceRef?: string | null;
  presentedAt?: string | null;
  acceptedAt?: string | null;
  rejectedReason?: string | null;
  createdAt: string;
  lines: QuotationLine[];
}

export interface SaleLine extends Omit<QuotationLine, 'discountValue' | 'imageUrl'> {
  handedOverQty: number;
}

export interface SalePayment {
  id: string;
  amount: string;
  method: SalePaymentMethod;
  reference?: string | null;
  receivedAt: string;
}

export interface Handover {
  id: string;
  saleLineId?: string | null;
  quantity: number;
  method: HandoverMethod;
  confirmationRef?: string | null;
  confirmedByName?: string | null;
  notes?: string | null;
  handedOverAt: string;
}

export interface Sale {
  id: string;
  saleNo: string;
  status: SaleStatus;
  quotationId?: string | null;
  customerId: string;
  technicianId: string;
  branchId?: string | null;
  complaintId?: string | null;
  billingEntityId?: string | null;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  grandTotal: string;
  /** Snapshotted service/labour charge (null label when the job had none). */
  serviceChargeLabel?: string | null;
  serviceChargeAmount?: string | null;
  serviceChargeGstPct?: string | null;
  serviceChargeTaxable?: string | null;
  serviceChargeTax?: string | null;
  paymentStatus: PaymentStatus;
  paidAmount: string;
  invoiceNo?: string | null;
  invoicedAt?: string | null;
  confirmedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  createdAt: string;
  lines: SaleLine[];
  payments: SalePayment[];
  handovers: Handover[];
  /** Present on confirm when a rule gap/ambiguity produced no commission. */
  commissionWarnings?: string[];
}

export type QuotationListParams = {
  page?: number;
  pageSize?: number;
  status?: QuotationStatus;
  customerId?: string;
  technicianId?: string;
  complaintId?: string;
};

export type SaleListParams = {
  page?: number;
  pageSize?: number;
  status?: SaleStatus;
  paymentStatus?: PaymentStatus;
  customerId?: string;
  technicianId?: string;
  complaintId?: string;
};

export interface CreateQuotationInput {
  customerId: string;
  technicianId?: string;
  branchId?: string;
  complaintId?: string;
  visitId?: string;
  validUntil?: string;
  notes?: string;
  interState?: boolean;
  lines: LineInput[];
}

export interface CreateSaleInput {
  quotationId?: string;
  customerId?: string;
  technicianId?: string;
  branchId?: string;
  complaintId?: string;
  billingEntityId?: string;
  interState?: boolean;
  lines?: LineInput[];
}

export const salesService = {
  // --- Quotations ------------------------------------------------------------
  listQuotations(params?: QuotationListParams): Promise<Paginated<Quotation>> {
    return api.list<Quotation>('/sales/quotations', params);
  },
  getQuotation(id: string) {
    return api.get<Quotation>(`/sales/quotations/${id}`);
  },
  createQuotation(input: CreateQuotationInput) {
    return api.post<Quotation>('/sales/quotations', input);
  },
  updateQuotation(id: string, input: Partial<CreateQuotationInput>) {
    return api.patch<Quotation>(`/sales/quotations/${id}`, input);
  },
  presentQuotation(id: string) {
    return api.post<Quotation>(`/sales/quotations/${id}/present`, {});
  },
  acceptQuotation(id: string, input: { acceptanceMethod: 'SIGNATURE' | 'PHOTO' | 'OTP'; acceptanceRef: string }) {
    return api.post<Quotation>(`/sales/quotations/${id}/accept`, input);
  },
  rejectQuotation(id: string, input: { reason?: string }) {
    return api.post<Quotation>(`/sales/quotations/${id}/reject`, input);
  },

  // --- Sales -----------------------------------------------------------------
  listSales(params?: SaleListParams): Promise<Paginated<Sale>> {
    return api.list<Sale>('/sales', params);
  },
  /**
   * The live bills on one job/complaint, fully populated for the job screen.
   * The list endpoint returns only line ids, so each live (non-cancelled) bill
   * is re-fetched in full — lines, prices and service charge — to render the
   * breakdown and the "parts used" list. There is normally one live bill.
   */
  async listByComplaint(complaintId: string): Promise<Sale[]> {
    const { rows } = await api.list<Sale>('/sales', { complaintId, pageSize: 50 });
    const live = rows.filter((r) => r.status !== 'CANCELLED');
    return Promise.all(live.map((r) => this.getSale(r.id)));
  },
  getSale(id: string) {
    return api.get<Sale>(`/sales/${id}`);
  },
  createSale(input: CreateSaleInput) {
    return api.post<Sale>('/sales', input);
  },
  /** Add item(s) to a draft bill (the job's cart). Returns the updated bill. */
  addLines(saleId: string, lines: LineInput[]) {
    return api.post<Sale>(`/sales/${saleId}/lines`, { lines });
  },
  /** Remove one line from a draft bill (cart). Returns the updated bill. */
  removeLine(saleId: string, lineId: string) {
    return api.del<Sale>(`/sales/${saleId}/lines/${lineId}`);
  },
  confirmSale(id: string, input?: { acceptanceRef?: string }) {
    return api.post<Sale>(`/sales/${id}/confirm`, input ?? {});
  },
  invoiceSale(id: string, input?: { billingEntityId?: string }) {
    return api.post<Sale>(`/sales/${id}/invoice`, input ?? {});
  },
  recordPayment(id: string, input: { amount: string | number; method?: SalePaymentMethod; reference?: string; receivedAt?: string }) {
    return api.post<Sale>(`/sales/${id}/payments`, input);
  },
  handover(id: string, input: { saleLineId: string; quantity: number; method?: HandoverMethod; confirmationRef?: string; confirmedByName?: string; notes?: string }) {
    return api.post<Sale>(`/sales/${id}/handovers`, input);
  },
  cancel(id: string, input?: { reason?: string }) {
    return api.post<Sale>(`/sales/${id}/cancel`, input ?? {});
  },
};

export default salesService;
