-- 0007_technician_earnings_payroll
-- Additive: extend the commission ledger (commission_entries) into the central
-- technician EARNINGS ledger (service/AMC/incentive/bonus categories, provenance,
-- idempotency key, period-assignment timestamp), extend commission_rules with the
-- SERVICE/AMC/FEEDBACK rule families + their selection dimensions, and add the
-- technician payroll tables (fixed salary, advances, deductions, monthly
-- statements) plus the monthly sales-incentive target config.
--
-- commission_entries stays append-only at the DB layer. saleId becomes NULLABLE
-- (non-sale earnings have no sale); its FK is re-created ON DELETE SET NULL.
-- New tables are owned by the migrator (postgres); ALTER DEFAULT PRIVILEGES
-- already grants soms_app full DML on them. The only new grant required is the
-- column-level UPDATE on commission_entries."payrollStatementId" (stamped when an
-- earning is consolidated into a locked statement) — appended at the end, guarded.

-- CreateEnum
CREATE TYPE "EarningCategory" AS ENUM ('SERVICE_COMMISSION', 'PRODUCT_COMMISSION', 'SPARE_PARTS_COMMISSION', 'AMC_COMMISSION', 'MONTHLY_INCENTIVE', 'PERFORMANCE_BONUS', 'CUSTOMER_FEEDBACK_INCENTIVE', 'SPECIAL_BONUS', 'OTHER_EARNINGS');

-- CreateEnum
CREATE TYPE "EarningRuleType" AS ENUM ('SALE', 'SERVICE', 'AMC', 'FEEDBACK');

-- CreateEnum
CREATE TYPE "EarningSourceType" AS ENUM ('SALE_LINE', 'COMPLAINT', 'AMC_CONTRACT', 'JOB_FEEDBACK', 'INCENTIVE_RUN', 'MANUAL');

-- CreateEnum
CREATE TYPE "TechPayrollStatus" AS ENUM ('DRAFT', 'APPROVED', 'PAID', 'LOCKED');

-- CreateEnum
CREATE TYPE "AdvanceStatus" AS ENUM ('OUTSTANDING', 'CLEARED', 'CANCELLED');

-- DropForeignKey
ALTER TABLE "commission_entries" DROP CONSTRAINT "commission_entries_saleId_fkey";

-- AlterTable
ALTER TABLE "commission_entries" ADD COLUMN     "amcContractId" TEXT,
ADD COLUMN     "category" "EarningCategory",
ADD COLUMN     "complaintId" TEXT,
ADD COLUMN     "earnedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "isRenewal" BOOLEAN,
ADD COLUMN     "payrollStatementId" TEXT,
ADD COLUMN     "productModelId" TEXT,
ADD COLUMN     "quantity" INTEGER,
ADD COLUMN     "ruleType" "EarningRuleType",
ADD COLUMN     "ruleVersion" INTEGER,
ADD COLUMN     "sourceId" TEXT,
ADD COLUMN     "sourceType" "EarningSourceType",
ADD COLUMN     "sparePartId" TEXT,
ADD COLUMN     "transactionRef" TEXT,
ALTER COLUMN "saleId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "commission_rules" ADD COLUMN     "amcPlanId" TEXT,
ADD COLUMN     "isRenewal" BOOLEAN,
ADD COLUMN     "minRating" INTEGER,
ADD COLUMN     "ruleType" "EarningRuleType" NOT NULL DEFAULT 'SALE';

-- CreateTable
CREATE TABLE "technician_salary_structures" (
    "id" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "monthlyAmount" DECIMAL(14,2) NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "note" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "technician_salary_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "technician_advances" (
    "id" TEXT NOT NULL,
    "advanceNo" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "recoveredAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "perPeriodAmount" DECIMAL(14,2),
    "reason" TEXT,
    "status" "AdvanceStatus" NOT NULL DEFAULT 'OUTSTANDING',
    "approvedByUserId" TEXT,
    "createdByUserId" TEXT,
    "advancedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "technician_advances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "technician_deductions" (
    "id" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "advanceId" TEXT,
    "payrollStatementId" TEXT,
    "category" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT,
    "periodYear" INTEGER,
    "periodMonth" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "approvedByUserId" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "technician_deductions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "technician_payroll_statements" (
    "id" TEXT NOT NULL,
    "statementNo" TEXT NOT NULL,
    "payrollPeriodId" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "fixedSalary" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "earningsTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "grossAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "deductionTotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "TechPayrollStatus" NOT NULL DEFAULT 'DRAFT',
    "snapshot" JSONB,
    "paymentReference" TEXT,
    "paidAt" TIMESTAMPTZ(6),
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMPTZ(6),
    "lockedAt" TIMESTAMPTZ(6),
    "reopenReason" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "technician_payroll_statements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_incentive_targets" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "technicianId" TEXT,
    "targetAmount" DECIMAL(14,2) NOT NULL,
    "basis" "CommissionBasis" NOT NULL,
    "rate" DECIMAL(14,4) NOT NULL,
    "eligibleCategories" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sales_incentive_targets_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "technician_salary_structures_technicianId_effectiveFrom_idx" ON "technician_salary_structures"("technicianId", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "technician_advances_advanceNo_key" ON "technician_advances"("advanceNo");

-- CreateIndex
CREATE INDEX "technician_advances_technicianId_status_idx" ON "technician_advances"("technicianId", "status");

-- CreateIndex
CREATE INDEX "technician_deductions_technicianId_status_idx" ON "technician_deductions"("technicianId", "status");

-- CreateIndex
CREATE INDEX "technician_deductions_payrollStatementId_idx" ON "technician_deductions"("payrollStatementId");

-- CreateIndex
CREATE UNIQUE INDEX "technician_payroll_statements_statementNo_key" ON "technician_payroll_statements"("statementNo");

-- CreateIndex
CREATE INDEX "technician_payroll_statements_technicianId_idx" ON "technician_payroll_statements"("technicianId");

-- CreateIndex
CREATE UNIQUE INDEX "technician_payroll_statements_payrollPeriodId_technicianId_key" ON "technician_payroll_statements"("payrollPeriodId", "technicianId");

-- CreateIndex
CREATE INDEX "sales_incentive_targets_isActive_idx" ON "sales_incentive_targets"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "commission_entries_transactionRef_key" ON "commission_entries"("transactionRef");

-- CreateIndex
CREATE INDEX "commission_entries_technicianId_category_idx" ON "commission_entries"("technicianId", "category");

-- CreateIndex
CREATE INDEX "commission_entries_earnedAt_idx" ON "commission_entries"("earnedAt");

-- CreateIndex
CREATE INDEX "commission_entries_payrollStatementId_idx" ON "commission_entries"("payrollStatementId");

-- CreateIndex
CREATE INDEX "commission_entries_complaintId_idx" ON "commission_entries"("complaintId");

-- CreateIndex
CREATE INDEX "commission_entries_amcContractId_idx" ON "commission_entries"("amcContractId");

-- AddForeignKey
ALTER TABLE "commission_entries" ADD CONSTRAINT "commission_entries_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technician_deductions" ADD CONSTRAINT "technician_deductions_advanceId_fkey" FOREIGN KEY ("advanceId") REFERENCES "technician_advances"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technician_payroll_statements" ADD CONSTRAINT "technician_payroll_statements_payrollPeriodId_fkey" FOREIGN KEY ("payrollPeriodId") REFERENCES "payroll_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ----------------------------------------------------------------------------
-- Data backfill: classify pre-existing sale commission rows as the central
-- ledger now requires (category/ruleType/sourceType/provenance/earnedAt). Run as
-- the migrator (owner), so the ledger's app-role immutability does not apply here.
-- ----------------------------------------------------------------------------
UPDATE "commission_entries" ce
SET "category"       = CASE WHEN sl."itemKind" = 'PRODUCT' THEN 'PRODUCT_COMMISSION'::"EarningCategory"
                            ELSE 'SPARE_PARTS_COMMISSION'::"EarningCategory" END,
    "ruleType"       = 'SALE'::"EarningRuleType",
    "sourceType"     = 'SALE_LINE'::"EarningSourceType",
    "sourceId"       = ce."saleLineId",
    "productModelId" = sl."productModelId",
    "sparePartId"    = sl."sparePartId",
    "quantity"       = sl."quantity",
    "earnedAt"       = ce."createdAt"
FROM "sale_lines" sl
WHERE ce."saleLineId" = sl."id" AND ce."category" IS NULL;

-- Defensive: any remaining sale-linked rows with no line reference.
UPDATE "commission_entries"
SET "ruleType"   = 'SALE'::"EarningRuleType",
    "sourceType" = 'SALE_LINE'::"EarningSourceType",
    "earnedAt"   = "createdAt"
WHERE "saleId" IS NOT NULL AND "ruleType" IS NULL;

-- ----------------------------------------------------------------------------
-- Append-only ledger grant: allow the app role to stamp the consolidation link
-- only. All other commission_entries columns remain INSERT-only for soms_app.
-- Guarded so the migration still applies on a database without the soms_app role.
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'soms_app') THEN
    EXECUTE 'GRANT UPDATE ("payrollStatementId") ON "commission_entries" TO soms_app';
  END IF;
END $$;
