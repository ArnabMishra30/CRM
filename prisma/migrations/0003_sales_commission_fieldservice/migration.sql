-- =============================================================================
-- 0003_sales_commission_fieldservice
-- -----------------------------------------------------------------------------
-- Additive migration for the Product Master / Technician Sales / Commission /
-- Field-Service scope. All statements are additive:
--   * 9 new enums + 1 new VisitStatus value (REACHED).
--   * New nullable/defaulted columns on product_models, spare_parts, visits.
--   * 8 new tables (quotations, quotation_lines, sales, sale_lines,
--     sale_payments, handovers, commission_rules, commission_entries).
-- No column is dropped, retyped or made NOT NULL on existing data; no existing
-- row is touched. Run by the owner/migrator role (postgres). Grants to the
-- non-owner app role (soms_app) and the append-only REVOKEs for the new
-- commission ledger are applied separately (see docs/backend/SETUP.md and
-- prisma/sql/revoke-ledger-writes.sql), because the app role may not exist at
-- migrate time.
-- =============================================================================

-- CreateEnum
CREATE TYPE "QuotationStatus" AS ENUM ('DRAFT', 'PRESENTED', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED');

-- CreateEnum
CREATE TYPE "SaleItemKind" AS ENUM ('PRODUCT', 'SPARE_PART');

-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('NONE', 'FIXED', 'PERCENT');

-- CreateEnum
CREATE TYPE "SaleStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'INVOICED', 'HANDED_OVER', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SalePaymentMethod" AS ENUM ('CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'OTHER');

-- CreateEnum
CREATE TYPE "AcceptanceMethod" AS ENUM ('NONE', 'OTP', 'SIGNATURE', 'PHOTO');

-- CreateEnum
CREATE TYPE "HandoverMethod" AS ENUM ('NONE', 'OTP', 'SIGNATURE', 'PHOTO');

-- CreateEnum
CREATE TYPE "CommissionBasis" AS ENUM ('FIXED_PER_ITEM', 'PERCENT_OF_SELLING', 'PERCENT_OF_NET');

-- CreateEnum
CREATE TYPE "CommissionStatus" AS ENUM ('PENDING', 'ELIGIBLE', 'APPROVED', 'PAID', 'REVERSED', 'HELD');

-- AlterEnum
ALTER TYPE "VisitStatus" ADD VALUE 'REACHED';

-- AlterTable
ALTER TABLE "product_models" ADD COLUMN     "description" TEXT,
ADD COLUMN     "gstTaxConfigId" TEXT,
ADD COLUMN     "isDiscontinued" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "listPrice" DECIMAL(14,2),
ADD COLUMN     "maxDiscountPct" DECIMAL(5,2),
ADD COLUMN     "minSellingPrice" DECIMAL(14,2),
ADD COLUMN     "mrp" DECIMAL(14,2),
ADD COLUMN     "sellable" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "spare_parts" ADD COLUMN     "gstTaxConfigId" TEXT,
ADD COLUMN     "maxDiscountPct" DECIMAL(5,2),
ADD COLUMN     "minSellingPrice" DECIMAL(14,2);

-- AlterTable
ALTER TABLE "visits" ADD COLUMN     "reachedAt" TIMESTAMPTZ(6),
ADD COLUMN     "workCompletedAt" TIMESTAMPTZ(6),
ADD COLUMN     "workStartedAt" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "quotations" (
    "id" TEXT NOT NULL,
    "quoteNo" TEXT NOT NULL,
    "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "customerId" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "branchId" TEXT,
    "complaintId" TEXT,
    "visitId" TEXT,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "validUntil" TIMESTAMPTZ(6),
    "notes" TEXT,
    "acceptanceMethod" "AcceptanceMethod" NOT NULL DEFAULT 'NONE',
    "acceptanceRef" TEXT,
    "presentedAt" TIMESTAMPTZ(6),
    "acceptedAt" TIMESTAMPTZ(6),
    "rejectedReason" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "quotations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_lines" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "itemKind" "SaleItemKind" NOT NULL,
    "productModelId" TEXT,
    "sparePartId" TEXT,
    "itemName" TEXT NOT NULL,
    "itemCode" TEXT,
    "imageUrl" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitListPrice" DECIMAL(14,2) NOT NULL,
    "discountType" "DiscountType" NOT NULL DEFAULT 'NONE',
    "discountValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "unitDiscount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "unitOfferPrice" DECIMAL(14,2) NOT NULL,
    "taxConfigId" TEXT,
    "taxRatePct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lineSubtotal" DECIMAL(14,2) NOT NULL,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "quotation_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales" (
    "id" TEXT NOT NULL,
    "saleNo" TEXT NOT NULL,
    "status" "SaleStatus" NOT NULL DEFAULT 'DRAFT',
    "quotationId" TEXT,
    "customerId" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "branchId" TEXT,
    "complaintId" TEXT,
    "locationId" TEXT,
    "billingEntityId" TEXT,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discountTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grandTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "invoiceNo" TEXT,
    "invoicedAt" TIMESTAMPTZ(6),
    "confirmedAt" TIMESTAMPTZ(6),
    "cancelledAt" TIMESTAMPTZ(6),
    "cancelReason" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_lines" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "itemKind" "SaleItemKind" NOT NULL,
    "productModelId" TEXT,
    "sparePartId" TEXT,
    "itemName" TEXT NOT NULL,
    "itemCode" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitListPrice" DECIMAL(14,2) NOT NULL,
    "unitDiscount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "unitOfferPrice" DECIMAL(14,2) NOT NULL,
    "taxRatePct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lineSubtotal" DECIMAL(14,2) NOT NULL,
    "lineTotal" DECIMAL(14,2) NOT NULL,
    "handedOverQty" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sale_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_payments" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "method" "SalePaymentMethod" NOT NULL DEFAULT 'CASH',
    "reference" TEXT,
    "receivedByUserId" TEXT,
    "receivedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "handovers" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "saleLineId" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "method" "HandoverMethod" NOT NULL DEFAULT 'NONE',
    "confirmationRef" TEXT,
    "confirmedByName" TEXT,
    "technicianId" TEXT,
    "notes" TEXT,
    "handedOverAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "handovers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_rules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "basis" "CommissionBasis" NOT NULL,
    "rate" DECIMAL(14,4) NOT NULL,
    "minAmount" DECIMAL(14,2),
    "maxAmount" DECIMAL(14,2),
    "itemKind" "SaleItemKind",
    "productModelId" TEXT,
    "sparePartId" TEXT,
    "categoryId" TEXT,
    "technicianId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "effectiveFrom" TIMESTAMPTZ(6) NOT NULL,
    "effectiveTo" TIMESTAMPTZ(6),
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "commission_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commission_entries" (
    "id" TEXT NOT NULL,
    "saleId" TEXT NOT NULL,
    "saleLineId" TEXT,
    "technicianId" TEXT NOT NULL,
    "commissionRuleId" TEXT,
    "basis" "CommissionBasis" NOT NULL,
    "rate" DECIMAL(14,4) NOT NULL,
    "baseAmount" DECIMAL(14,2) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "CommissionStatus" NOT NULL DEFAULT 'PENDING',
    "reversalOfId" TEXT,
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMPTZ(6),
    "paidAt" TIMESTAMPTZ(6),
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "commission_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "quotations_quoteNo_key" ON "quotations"("quoteNo");

-- CreateIndex
CREATE INDEX "quotations_customerId_idx" ON "quotations"("customerId");

-- CreateIndex
CREATE INDEX "quotations_technicianId_idx" ON "quotations"("technicianId");

-- CreateIndex
CREATE INDEX "quotations_complaintId_idx" ON "quotations"("complaintId");

-- CreateIndex
CREATE INDEX "quotations_status_idx" ON "quotations"("status");

-- CreateIndex
CREATE INDEX "quotation_lines_quotationId_idx" ON "quotation_lines"("quotationId");

-- CreateIndex
CREATE UNIQUE INDEX "sales_saleNo_key" ON "sales"("saleNo");

-- CreateIndex
CREATE UNIQUE INDEX "sales_quotationId_key" ON "sales"("quotationId");

-- CreateIndex
CREATE UNIQUE INDEX "sales_invoiceNo_key" ON "sales"("invoiceNo");

-- CreateIndex
CREATE INDEX "sales_customerId_idx" ON "sales"("customerId");

-- CreateIndex
CREATE INDEX "sales_technicianId_idx" ON "sales"("technicianId");

-- CreateIndex
CREATE INDEX "sales_complaintId_idx" ON "sales"("complaintId");

-- CreateIndex
CREATE INDEX "sales_status_idx" ON "sales"("status");

-- CreateIndex
CREATE INDEX "sale_lines_saleId_idx" ON "sale_lines"("saleId");

-- CreateIndex
CREATE INDEX "sale_payments_saleId_idx" ON "sale_payments"("saleId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_payments_saleId_reference_key" ON "sale_payments"("saleId", "reference");

-- CreateIndex
CREATE INDEX "handovers_saleId_idx" ON "handovers"("saleId");

-- CreateIndex
CREATE INDEX "commission_rules_isActive_idx" ON "commission_rules"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "commission_rules_name_version_key" ON "commission_rules"("name", "version");

-- CreateIndex
CREATE UNIQUE INDEX "commission_entries_reversalOfId_key" ON "commission_entries"("reversalOfId");

-- CreateIndex
CREATE INDEX "commission_entries_technicianId_status_idx" ON "commission_entries"("technicianId", "status");

-- CreateIndex
CREATE INDEX "commission_entries_saleId_idx" ON "commission_entries"("saleId");

-- AddForeignKey
ALTER TABLE "quotation_lines" ADD CONSTRAINT "quotation_lines_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "handovers" ADD CONSTRAINT "handovers_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_entries" ADD CONSTRAINT "commission_entries_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_entries" ADD CONSTRAINT "commission_entries_commissionRuleId_fkey" FOREIGN KEY ("commissionRuleId") REFERENCES "commission_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;
