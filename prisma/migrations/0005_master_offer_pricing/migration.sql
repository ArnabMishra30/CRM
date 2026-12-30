-- =============================================================================
-- 0005_master_offer_pricing
-- -----------------------------------------------------------------------------
-- Additive migration for admin-set "ongoing discount" on the item masters, so a
-- catalogue can show original -> discount -> selling price and technician bills
-- apply the discount automatically (no per-line discount entry).
--
-- Adds two defaulted columns to product_models and spare_parts. No column is
-- dropped, retyped or made NOT NULL on existing data; no existing row is touched.
-- The "DiscountType" enum already exists (added in 0003). Run by the owner
-- (postgres). The app role (soms_app) has table-level privileges on these tables,
-- which cover the new columns automatically, so no new GRANT is required.
-- =============================================================================

-- AlterTable
ALTER TABLE "product_models"
  ADD COLUMN "offerDiscountType" "DiscountType" NOT NULL DEFAULT 'NONE',
  ADD COLUMN "offerDiscountValue" DECIMAL(14,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "spare_parts"
  ADD COLUMN "offerDiscountType" "DiscountType" NOT NULL DEFAULT 'NONE',
  ADD COLUMN "offerDiscountValue" DECIMAL(14,2) NOT NULL DEFAULT 0;
