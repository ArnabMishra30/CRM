-- 0006_gst_service_invoice
-- Additive only: per-item GST (direct rate + inclusive flag), service/labour
-- charge on the complaint + its snapshot on the sale, and invoice/company
-- details on the billing entity. No drops, no type changes, no new tables, so
-- the app role's existing table-level grants already cover these columns.

-- Per-item GST on products and spare parts
ALTER TABLE "product_models"
  ADD COLUMN "gstRatePct" DECIMAL(5,2),
  ADD COLUMN "priceGstInclusive" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "spare_parts"
  ADD COLUMN "gstRatePct" DECIMAL(5,2),
  ADD COLUMN "priceGstInclusive" BOOLEAN NOT NULL DEFAULT false;

-- Service / labour charge set by admin at assignment time
ALTER TABLE "complaints"
  ADD COLUMN "serviceCharge" DECIMAL(14,2),
  ADD COLUMN "serviceChargeGstPct" DECIMAL(5,2),
  ADD COLUMN "serviceChargeGstInclusive" BOOLEAN NOT NULL DEFAULT false;

-- Service charge snapshotted onto the bill (sale)
ALTER TABLE "sales"
  ADD COLUMN "serviceChargeLabel" TEXT,
  ADD COLUMN "serviceChargeAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "serviceChargeGstPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN "serviceChargeGstInclusive" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "serviceChargeTaxable" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "serviceChargeTax" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- Invoice / company details on the seller (billing entity)
ALTER TABLE "billing_entities"
  ADD COLUMN "legalName" TEXT,
  ADD COLUMN "state" TEXT,
  ADD COLUMN "stateCode" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "email" TEXT,
  ADD COLUMN "invoicePrefix" TEXT,
  ADD COLUMN "declaration" TEXT,
  ADD COLUMN "logoUrl" TEXT,
  ADD COLUMN "isDefault" BOOLEAN NOT NULL DEFAULT false;
