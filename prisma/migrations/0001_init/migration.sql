-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'LOCKED', 'PENDING');

-- CreateEnum
CREATE TYPE "PrincipalType" AS ENUM ('INTERNAL', 'DEALER', 'TECHNICIAN', 'SYSTEM');

-- CreateEnum
CREATE TYPE "ScopeType" AS ENUM ('GLOBAL', 'BRANCH', 'DEALER', 'SELF', 'PRODUCT_DIVISION');

-- CreateEnum
CREATE TYPE "CustomerStatus" AS ENUM ('ACTIVE', 'PROVISIONAL', 'MERGED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "CustomerSource" AS ENUM ('STAFF', 'DEALER', 'WHATSAPP', 'IVR', 'IMPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "WarrantyScope" AS ENUM ('MODEL', 'PART');

-- CreateEnum
CREATE TYPE "WarrantyStatus" AS ENUM ('IN', 'OUT', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('PENDING', 'VALIDATED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'PARTS_PENDING', 'ON_HOLD_REPLACEMENT', 'COMPLETED', 'VERIFIED', 'CLOSED', 'CANCELLED', 'REOPENED');

-- CreateEnum
CREATE TYPE "ComplaintSource" AS ENUM ('STAFF', 'DEALER', 'WHATSAPP', 'IVR', 'PHONE', 'OTHER');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ASSIGNED', 'ACCEPTED', 'REJECTED', 'LAPSED', 'REASSIGNED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('SCHEDULED', 'EN_ROUTE', 'IN_PROGRESS', 'DONE', 'ABORTED');

-- CreateEnum
CREATE TYPE "ProofType" AS ENUM ('OTP', 'PHOTO', 'SIGNATURE', 'GPS', 'OTHER');

-- CreateEnum
CREATE TYPE "OtpStatus" AS ENUM ('PENDING', 'VERIFIED', 'EXPIRED', 'FAILED');

-- CreateEnum
CREATE TYPE "JobReportStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PartRequestStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'ISSUED', 'BACKORDER', 'CONSUMED', 'RETURNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EscalationStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ReplacementStatus" AS ENUM ('RAISED', 'APPROVED', 'REJECTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "StockCondition" AS ENUM ('FRESH', 'FAULTY');

-- CreateEnum
CREATE TYPE "MovementType" AS ENUM ('INWARD', 'ISSUE_TO_TECH', 'RETURN_FROM_TECH', 'DEFECTIVE_RECEIVE', 'CHALLAN_OUT', 'TRANSFER_IN', 'TRANSFER_OUT', 'RETAIL_SALE', 'ADJUSTMENT', 'RESERVE', 'UNRESERVE', 'CONSUME');

-- CreateEnum
CREATE TYPE "MovementMode" AS ENUM ('RGP', 'NRGP', 'NONE');

-- CreateEnum
CREATE TYPE "LocationType" AS ENUM ('BRANCH_STORE', 'ENGINEER', 'DISTRIBUTOR', 'WAREHOUSE', 'TRANSIT');

-- CreateEnum
CREATE TYPE "ChallanType" AS ENUM ('DEFECTIVE_OUT', 'ISSUE', 'TRANSFER', 'RETURN');

-- CreateEnum
CREATE TYPE "ChallanStatus" AS ENUM ('DRAFT', 'PENDING_DISPATCH', 'DISPATCHED', 'RECEIVED', 'SETTLED');

-- CreateEnum
CREATE TYPE "PurchaseOrderType" AS ENUM ('MSL', 'REORDER', 'MANUAL');

-- CreateEnum
CREATE TYPE "PurchaseOrderStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReconciliationStatus" AS ENUM ('OPEN', 'COUNTED', 'ADJUSTED', 'CLOSED');

-- CreateEnum
CREATE TYPE "SapDocStatus" AS ENUM ('PENDING', 'RECEIVED');

-- CreateEnum
CREATE TYPE "AmcLeadStatus" AS ENUM ('OPEN', 'CONTACTED', 'CONVERTED', 'LOST');

-- CreateEnum
CREATE TYPE "AmcContractStatus" AS ENUM ('ACTIVE', 'EXPIRING', 'EXPIRED', 'RENEWED', 'LAPSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PARTIAL', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "AmcStockFlow" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "ClaimStatus" AS ENUM ('ELIGIBLE', 'SUBMITTED', 'RESUBMITTED', 'SSI_APPROVED', 'SSI_REJECTED', 'CLAIMED', 'UNDER_REVIEW', 'EXCLUDED');

-- CreateEnum
CREATE TYPE "ProformaStatus" AS ENUM ('GENERATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'INVOICED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('ISSUED', 'CANCELLED', 'REVISED');

-- CreateEnum
CREATE TYPE "PayoutMatrixStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'SMS', 'EMAIL', 'PUSH');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENT', 'DELIVERED', 'FAILED', 'READ');

-- CreateEnum
CREATE TYPE "IntegrationDirection" AS ENUM ('INBOUND', 'OUTBOUND');

-- CreateEnum
CREATE TYPE "IntegrationLogStatus" AS ENUM ('SUCCESS', 'FAILED', 'PENDING');

-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('PENDING', 'DISPATCHED', 'FAILED');

-- CreateEnum
CREATE TYPE "AuditOutcome" AS ENUM ('ALLOWED', 'DENIED');

-- CreateEnum
CREATE TYPE "ReasonCategory" AS ENUM ('DELAY', 'CANCELLATION', 'REOPEN', 'ASSIGNMENT_REJECT', 'ESCALATION', 'PENDING_ESCALATION', 'VISIT_ABORT', 'STOCK_ADJUST', 'CLAIM_REJECT', 'INVOICE_CANCEL', 'MERGE', 'OTHER');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LEAVE', 'HALF_DAY');

-- CreateEnum
CREATE TYPE "TechnicianStanding" AS ENUM ('GOOD', 'WATCH', 'BLOCKED');

-- CreateEnum
CREATE TYPE "PerformanceSignalType" AS ENUM ('DELAY', 'REJECT', 'REOPEN', 'BEHAVIOR_COMPLAINT', 'QUALITY');

-- CreateEnum
CREATE TYPE "EmployeeStatus" AS ENUM ('ACTIVE', 'TRANSFERRED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "SkillLevel" AS ENUM ('TRAINEE', 'STANDARD', 'EXPERT');

-- CreateEnum
CREATE TYPE "AmcOrderStatus" AS ENUM ('DRAFT', 'PLACED', 'CONFIRMED', 'FULFILLED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LeaveStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PayrollStatus" AS ENUM ('OPEN', 'PROCESSED', 'LOCKED');

-- CreateEnum
CREATE TYPE "PayslipStatus" AS ENUM ('DRAFT', 'FINALISED', 'PAID');

-- CreateEnum
CREATE TYPE "IncentiveStatus" AS ENUM ('PENDING', 'ELIGIBLE', 'APPROVED', 'RELEASED', 'HELD');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legalName" TEXT,
    "settings" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branches" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "addressLine1" TEXT,
    "addressLine2" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dealers" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "branchId" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "dealers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "username" TEXT,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "principalType" "PrincipalType" NOT NULL DEFAULT 'INTERNAL',
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING',
    "dealerId" TEXT,
    "homeBranchId" TEXT,
    "mustResetPwd" BOOLEAN NOT NULL DEFAULT false,
    "lastLoginAt" TIMESTAMPTZ(6),
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "deletedAt" TIMESTAMPTZ(6),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isAssignable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "description" TEXT,
    "isSensitive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "grantedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("roleId","permissionId")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "assignedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assignedBy" TEXT,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("userId","roleId")
);

-- CreateTable
CREATE TABLE "scope_grants" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scopeType" "ScopeType" NOT NULL,
    "branchId" TEXT,
    "dealerId" TEXT,
    "refId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scope_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "revokedAt" TIMESTAMPTZ(6),
    "userAgent" TEXT,
    "ip" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "usedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brands" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_divisions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_divisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_categories" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "divisionId" TEXT,
    "parentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_models" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "materialCode" TEXT,
    "name" TEXT NOT NULL,
    "categoryId" TEXT,
    "divisionId" TEXT,
    "brandId" TEXT,
    "companyCodeId" TEXT,
    "freeInstall" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "product_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spare_parts" (
    "id" TEXT NOT NULL,
    "partCode" TEXT NOT NULL,
    "sapCode" TEXT,
    "name" TEXT NOT NULL,
    "groupCode" TEXT,
    "companyCodeId" TEXT,
    "uom" TEXT NOT NULL DEFAULT 'EA',
    "exFactoryPrice" DECIMAL(14,2),
    "salePrice" DECIMAL(14,2),
    "sapDivision" TEXT,
    "hsnCode" TEXT,
    "partCategory" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDiscontinued" BOOLEAN NOT NULL DEFAULT false,
    "discontinuedAt" TIMESTAMPTZ(6),
    "discontinuedNote" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "spare_parts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "boms" (
    "id" TEXT NOT NULL,
    "productModelId" TEXT NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "boms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alternate_parts" (
    "id" TEXT NOT NULL,
    "mainPartId" TEXT NOT NULL,
    "alternatePartId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alternate_parts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "warranty_policies" (
    "id" TEXT NOT NULL,
    "scope" "WarrantyScope" NOT NULL,
    "productModelId" TEXT,
    "sparePartId" TEXT,
    "modelWarrantyMonths" INTEGER,
    "labourWarrantyMonths" INTEGER,
    "partWarrantyMonths" INTEGER,
    "validFrom" TIMESTAMPTZ(6) NOT NULL,
    "validTo" TIMESTAMPTZ(6),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "warranty_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ecatalogue_documents" (
    "id" TEXT NOT NULL,
    "productModelId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "attachmentId" TEXT,
    "version" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ecatalogue_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_categories" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_types" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "serviceCategoryId" TEXT,
    "defaultPriority" "Priority" NOT NULL DEFAULT 'MEDIUM',
    "isChargeableDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_codes" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reason_codes" (
    "id" TEXT NOT NULL,
    "category" "ReasonCategory" NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reason_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "number_sequences" (
    "key" TEXT NOT NULL,
    "prefix" TEXT,
    "pattern" TEXT,
    "nextValue" BIGINT NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "number_sequences_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "business_policies" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "valueJson" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMPTZ(6),
    "updatedBy" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "business_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sla_policies" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "serviceCategoryId" TEXT,
    "complaintTypeId" TEXT,
    "priority" "Priority",
    "companyCodeId" TEXT,
    "responseMinutes" INTEGER,
    "resolutionHours" INTEGER,
    "warnAtPercent" INTEGER NOT NULL DEFAULT 80,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "validFrom" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validTo" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sla_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gst_tax_configs" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hsnCode" TEXT,
    "cgstRate" DECIMAL(6,3) NOT NULL,
    "sgstRate" DECIMAL(6,3) NOT NULL,
    "igstRate" DECIMAL(6,3) NOT NULL,
    "effectiveFrom" TIMESTAMPTZ(6) NOT NULL,
    "effectiveTo" TIMESTAMPTZ(6),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gst_tax_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing_entities" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gstin" TEXT,
    "pan" TEXT,
    "address" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_entities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "customerCode" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "primaryPhone" TEXT NOT NULL,
    "normalizedPhone" TEXT NOT NULL,
    "altPhone" TEXT,
    "email" TEXT,
    "status" "CustomerStatus" NOT NULL DEFAULT 'ACTIVE',
    "source" "CustomerSource" NOT NULL DEFAULT 'STAFF',
    "dealerId" TEXT,
    "createdByUserId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "deletedAt" TIMESTAMPTZ(6),

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_addresses" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "label" TEXT,
    "line1" TEXT NOT NULL,
    "line2" TEXT,
    "city" TEXT,
    "state" TEXT,
    "pincode" TEXT,
    "country" TEXT NOT NULL DEFAULT 'India',
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "isServiceLocation" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_addresses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_contacts" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "name" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "relation" TEXT,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_products" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productModelId" TEXT NOT NULL,
    "serialNumber" TEXT,
    "purchaseDate" TIMESTAMPTZ(6),
    "soldByDealerId" TEXT,
    "warrantyRegNo" TEXT,
    "warrantyStart" TIMESTAMPTZ(6),
    "warrantyEnd" TIMESTAMPTZ(6),
    "invoiceReference" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customer_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_merges" (
    "id" TEXT NOT NULL,
    "survivingCustomerId" TEXT NOT NULL,
    "mergedCustomerId" TEXT NOT NULL,
    "performedByUserId" TEXT NOT NULL,
    "reasonCodeId" TEXT,
    "note" TEXT,
    "mergedSnapshot" JSONB NOT NULL,
    "mergedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_merges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" TEXT NOT NULL,
    "complaintNo" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "customerProductId" TEXT,
    "serviceAddressId" TEXT,
    "branchId" TEXT NOT NULL,
    "dealerId" TEXT,
    "serviceCategoryId" TEXT,
    "complaintTypeId" TEXT,
    "priority" "Priority" NOT NULL DEFAULT 'MEDIUM',
    "source" "ComplaintSource" NOT NULL DEFAULT 'STAFF',
    "channelReference" TEXT,
    "defectReported" TEXT,
    "warrantyStatus" "WarrantyStatus" NOT NULL DEFAULT 'UNKNOWN',
    "amcContractId" TEXT,
    "isChargeable" BOOLEAN NOT NULL DEFAULT false,
    "status" "ComplaintStatus" NOT NULL DEFAULT 'PENDING',
    "currentAssignmentId" TEXT,
    "slaPolicyId" TEXT,
    "slaResponseDueAt" TIMESTAMPTZ(6),
    "slaResolutionDueAt" TIMESTAMPTZ(6),
    "slaBreached" BOOLEAN NOT NULL DEFAULT false,
    "loggedByUserId" TEXT,
    "requiresFinancialReview" BOOLEAN NOT NULL DEFAULT false,
    "crNumber" TEXT,
    "crAmount" DECIMAL(14,2),
    "closedByUserId" TEXT,
    "closedAt" TIMESTAMPTZ(6),
    "cancelledAt" TIMESTAMPTZ(6),
    "reopenCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_status_history" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "fromStatus" "ComplaintStatus",
    "toStatus" "ComplaintStatus" NOT NULL,
    "reasonCodeId" TEXT,
    "note" TEXT,
    "changedByUserId" TEXT,
    "changedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'ASSIGNED',
    "assignedByUserId" TEXT,
    "assignedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMPTZ(6),
    "acceptedAt" TIMESTAMPTZ(6),
    "rejectReasonId" TEXT,
    "rejectNote" TEXT,
    "slaDueAt" TIMESTAMPTZ(6),
    "supersededById" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visits" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "assignmentId" TEXT,
    "technicianId" TEXT NOT NULL,
    "visitNo" INTEGER NOT NULL,
    "status" "VisitStatus" NOT NULL DEFAULT 'SCHEDULED',
    "scheduledAt" TIMESTAMPTZ(6),
    "checkInAt" TIMESTAMPTZ(6),
    "checkInLat" DECIMAL(9,6),
    "checkInLng" DECIMAL(9,6),
    "checkInAccuracy" DECIMAL(8,2),
    "checkOutAt" TIMESTAMPTZ(6),
    "checkOutLat" DECIMAL(9,6),
    "checkOutLng" DECIMAL(9,6),
    "isDelayed" BOOLEAN NOT NULL DEFAULT false,
    "delayReasonId" TEXT,
    "abortReasonId" TEXT,
    "workNotes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "visits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visit_proofs" (
    "id" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "proofType" "ProofType" NOT NULL,
    "attachmentId" TEXT,
    "otpVerificationId" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "capturedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,

    CONSTRAINT "visit_proofs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_verifications" (
    "id" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "phoneMasked" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'VISIT_CONFIRM',
    "status" "OtpStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "resendCount" INTEGER NOT NULL DEFAULT 0,
    "maxResends" INTEGER NOT NULL DEFAULT 3,
    "lastSentAt" TIMESTAMPTZ(6),
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "verifiedAt" TIMESTAMPTZ(6),
    "consumedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_reports" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "visitId" TEXT,
    "technicianId" TEXT NOT NULL,
    "findings" TEXT,
    "solution" TEXT,
    "workDone" TEXT,
    "status" "JobReportStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMPTZ(6),
    "verifiedByUserId" TEXT,
    "verifiedAt" TIMESTAMPTZ(6),
    "rejectionReasonId" TEXT,
    "rejectionNote" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "job_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "category" TEXT,
    "fileKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT,
    "sizeBytes" INTEGER,
    "checksum" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "capturedAt" TIMESTAMPTZ(6),
    "uploadedByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "part_requests" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "visitId" TEXT,
    "sparePartId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "status" "PartRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "requestedByTechId" TEXT,
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMPTZ(6),
    "rejectionReasonId" TEXT,
    "isChargeable" BOOLEAN NOT NULL DEFAULT false,
    "alternateOfPartId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "part_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalations" (
    "id" TEXT NOT NULL,
    "escalationNo" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "status" "EscalationStatus" NOT NULL DEFAULT 'OPEN',
    "type" TEXT NOT NULL DEFAULT 'NORMAL',
    "escalationReasonId" TEXT,
    "pendingReasonId" TEXT,
    "raisedByUserId" TEXT,
    "source" TEXT,
    "expectedClosureAt" TIMESTAMPTZ(6),
    "remark" TEXT,
    "resolvedByUserId" TEXT,
    "resolvedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "escalations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "escalation_history" (
    "id" TEXT NOT NULL,
    "escalationId" TEXT NOT NULL,
    "fromStatus" "EscalationStatus",
    "toStatus" "EscalationStatus" NOT NULL,
    "note" TEXT,
    "changedByUserId" TEXT,
    "changedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "escalation_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replacement_inquiries" (
    "id" TEXT NOT NULL,
    "inquiryNo" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "productModelId" TEXT,
    "status" "ReplacementStatus" NOT NULL DEFAULT 'RAISED',
    "raisedByUserId" TEXT,
    "decisionByUserId" TEXT,
    "decisionAt" TIMESTAMPTZ(6),
    "decisionNote" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "replacement_inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_locations" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "LocationType" NOT NULL,
    "branchId" TEXT,
    "technicianId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storage_bins" (
    "id" TEXT NOT NULL,
    "inventoryLocationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "storage_bins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_balances" (
    "id" TEXT NOT NULL,
    "inventoryLocationId" TEXT NOT NULL,
    "storageBinId" TEXT,
    "sparePartId" TEXT NOT NULL,
    "condition" "StockCondition" NOT NULL DEFAULT 'FRESH',
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "stock_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" TEXT NOT NULL,
    "movementNo" TEXT,
    "type" "MovementType" NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "condition" "StockCondition" NOT NULL DEFAULT 'FRESH',
    "mode" "MovementMode" NOT NULL DEFAULT 'NONE',
    "fromLocationId" TEXT,
    "toLocationId" TEXT,
    "fromBinId" TEXT,
    "toBinId" TEXT,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "complaintId" TEXT,
    "visitId" TEXT,
    "technicianId" TEXT,
    "challanId" TEXT,
    "sapDocNo" TEXT,
    "performedByUserId" TEXT,
    "occurredAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challans" (
    "id" TEXT NOT NULL,
    "challanNo" TEXT NOT NULL,
    "type" "ChallanType" NOT NULL,
    "status" "ChallanStatus" NOT NULL DEFAULT 'DRAFT',
    "mode" "MovementMode" NOT NULL DEFAULT 'NONE',
    "fromLocationId" TEXT NOT NULL,
    "toLocationId" TEXT NOT NULL,
    "dispatchedAt" TIMESTAMPTZ(6),
    "receivedAt" TIMESTAMPTZ(6),
    "courierName" TEXT,
    "lrNo" TEXT,
    "truckNo" TEXT,
    "transporter" TEXT,
    "sapChallanNo" TEXT,
    "wbsElement" TEXT,
    "settled" BOOLEAN NOT NULL DEFAULT false,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "challans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challan_lines" (
    "id" TEXT NOT NULL,
    "challanId" TEXT NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "condition" "StockCondition" NOT NULL DEFAULT 'FAULTY',
    "note" TEXT,

    CONSTRAINT "challan_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_orders" (
    "id" TEXT NOT NULL,
    "poNo" TEXT NOT NULL,
    "type" "PurchaseOrderType" NOT NULL DEFAULT 'MSL',
    "status" "PurchaseOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "branchId" TEXT,
    "locationId" TEXT,
    "sapDocNo" TEXT,
    "transactionId" TEXT,
    "poDate" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paymentTerm" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "purchase_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_order_lines" (
    "id" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "note" TEXT,

    CONSTRAINT "purchase_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retail_sales" (
    "id" TEXT NOT NULL,
    "saleNo" TEXT NOT NULL,
    "locationId" TEXT,
    "customerName" TEXT,
    "customerPhone" TEXT,
    "customerEmail" TEXT,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "createdByUserId" TEXT,
    "soldAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "retail_sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "retail_sale_lines" (
    "id" TEXT NOT NULL,
    "retailSaleId" TEXT NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "retail_sale_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_reconciliations" (
    "id" TEXT NOT NULL,
    "reconNo" TEXT NOT NULL,
    "locationId" TEXT,
    "status" "ReconciliationStatus" NOT NULL DEFAULT 'OPEN',
    "startedByUserId" TEXT,
    "startedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedByUserId" TEXT,
    "closedAt" TIMESTAMPTZ(6),
    "note" TEXT,

    CONSTRAINT "stock_reconciliations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_reconciliation_lines" (
    "id" TEXT NOT NULL,
    "reconciliationId" TEXT NOT NULL,
    "sparePartId" TEXT NOT NULL,
    "condition" "StockCondition" NOT NULL DEFAULT 'FRESH',
    "systemQty" INTEGER NOT NULL,
    "countedQty" INTEGER NOT NULL,
    "variance" INTEGER NOT NULL,
    "adjustmentMovementId" TEXT,
    "approvedByUserId" TEXT,
    "note" TEXT,

    CONSTRAINT "stock_reconciliation_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sap_inward_documents" (
    "id" TEXT NOT NULL,
    "sapDocNo" TEXT NOT NULL,
    "docType" TEXT,
    "docDate" TIMESTAMPTZ(6),
    "orderNo" TEXT,
    "orderDate" TIMESTAMPTZ(6),
    "lrNo" TEXT,
    "truckNo" TEXT,
    "partyCode" TEXT,
    "partyName" TEXT,
    "status" "SapDocStatus" NOT NULL DEFAULT 'PENDING',
    "receivedByUserId" TEXT,
    "receivedAt" TIMESTAMPTZ(6),
    "rawPayload" JSONB,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sap_inward_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sap_inward_lines" (
    "id" TEXT NOT NULL,
    "sapInwardId" TEXT NOT NULL,
    "sparePartId" TEXT,
    "itemCode" TEXT NOT NULL,
    "description" TEXT,
    "billQty" INTEGER NOT NULL,
    "mrp" DECIMAL(14,2),
    "grossAmount" DECIMAL(14,2),
    "sgstAmount" DECIMAL(14,2),
    "cgstAmount" DECIMAL(14,2),
    "igstAmount" DECIMAL(14,2),
    "billAmount" DECIMAL(14,2),
    "storageBinId" TEXT,

    CONSTRAINT "sap_inward_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_plans" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "durationMonths" INTEGER NOT NULL,
    "price" DECIMAL(14,2) NOT NULL,
    "divisionId" TEXT,
    "companyCodeId" TEXT,
    "coverageTerms" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "amc_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_leads" (
    "id" TEXT NOT NULL,
    "leadNo" TEXT NOT NULL,
    "customerId" TEXT,
    "customerName" TEXT,
    "phone" TEXT,
    "divisionId" TEXT,
    "interested" BOOLEAN,
    "status" "AmcLeadStatus" NOT NULL DEFAULT 'OPEN',
    "source" TEXT,
    "branchId" TEXT,
    "assignedToUserId" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "amc_leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_contracts" (
    "id" TEXT NOT NULL,
    "contractNo" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "amcPlanId" TEXT NOT NULL,
    "branchId" TEXT,
    "status" "AmcContractStatus" NOT NULL DEFAULT 'ACTIVE',
    "startDate" TIMESTAMPTZ(6) NOT NULL,
    "endDate" TIMESTAMPTZ(6) NOT NULL,
    "price" DECIMAL(14,2) NOT NULL,
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMode" TEXT,
    "paymentReference" TEXT,
    "soldByUserId" TEXT,
    "soldByDealerId" TEXT,
    "leadId" TEXT,
    "certificateAttId" TEXT,
    "renewedFromId" TEXT,
    "soldAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "amc_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_contract_products" (
    "id" TEXT NOT NULL,
    "amcContractId" TEXT NOT NULL,
    "productModelId" TEXT,
    "serialNumber" TEXT,
    "coverageNote" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "amc_contract_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_status_history" (
    "id" TEXT NOT NULL,
    "amcContractId" TEXT NOT NULL,
    "fromStatus" "AmcContractStatus",
    "toStatus" "AmcContractStatus" NOT NULL,
    "note" TEXT,
    "changedByUserId" TEXT,
    "changedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "amc_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_stock_balances" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "amcPlanId" TEXT NOT NULL,
    "availableQty" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "amc_stock_balances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_stock_movements" (
    "id" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "amcPlanId" TEXT NOT NULL,
    "flow" "AmcStockFlow" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "referenceType" TEXT,
    "referenceId" TEXT,
    "performedByUserId" TEXT,
    "occurredAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "amc_stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_orders" (
    "id" TEXT NOT NULL,
    "orderNo" TEXT NOT NULL,
    "branchId" TEXT,
    "companyCodeId" TEXT,
    "status" "AmcOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "orderAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paymentMode" TEXT,
    "paymentReference" TEXT,
    "sapDocNo" TEXT,
    "sapInvoiceNo" TEXT,
    "orderedByUserId" TEXT,
    "orderedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "amc_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "amc_order_lines" (
    "id" TEXT NOT NULL,
    "amcOrderId" TEXT NOT NULL,
    "amcPlanId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "taxAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "amc_order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_matrices" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "PayoutMatrixStatus" NOT NULL DEFAULT 'DRAFT',
    "effectiveFrom" TIMESTAMPTZ(6) NOT NULL,
    "effectiveTo" TIMESTAMPTZ(6),
    "createdByUserId" TEXT,
    "approvedByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payout_matrices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_matrix_rules" (
    "id" TEXT NOT NULL,
    "payoutMatrixId" TEXT NOT NULL,
    "complaintTypeId" TEXT,
    "warrantyStatus" "WarrantyStatus" NOT NULL DEFAULT 'IN',
    "productCategoryId" TEXT,
    "companyCodeId" TEXT,
    "locationId" TEXT,
    "payoutAmount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "note" TEXT,

    CONSTRAINT "payout_matrix_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_lines" (
    "id" TEXT NOT NULL,
    "complaintId" TEXT NOT NULL,
    "jobReportId" TEXT,
    "payoutMatrixId" TEXT,
    "payoutMatrixRuleId" TEXT,
    "appliedPayoutAmount" DECIMAL(14,2) NOT NULL,
    "warrantyStatus" "WarrantyStatus" NOT NULL DEFAULT 'IN',
    "status" "ClaimStatus" NOT NULL DEFAULT 'ELIGIBLE',
    "claimPeriodYear" INTEGER NOT NULL,
    "claimPeriodMonth" INTEGER NOT NULL,
    "branchId" TEXT,
    "proformaInvoiceId" TEXT,
    "submittedAt" TIMESTAMPTZ(6),
    "ssiApprovedByUserId" TEXT,
    "ssiApprovedAt" TIMESTAMPTZ(6),
    "rejectionReasonId" TEXT,
    "resubmitCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "claim_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_status_history" (
    "id" TEXT NOT NULL,
    "claimLineId" TEXT NOT NULL,
    "fromStatus" "ClaimStatus",
    "toStatus" "ClaimStatus" NOT NULL,
    "appliedPayoutAmount" DECIMAL(14,2),
    "payoutMatrixId" TEXT,
    "reasonCodeId" TEXT,
    "note" TEXT,
    "changedByUserId" TEXT,
    "changedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "claim_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proforma_invoices" (
    "id" TEXT NOT NULL,
    "piNo" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,
    "claimPeriodYear" INTEGER NOT NULL,
    "claimPeriodMonth" INTEGER NOT NULL,
    "status" "ProformaStatus" NOT NULL DEFAULT 'GENERATED',
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "callCount" INTEGER NOT NULL DEFAULT 0,
    "accepted" BOOLEAN NOT NULL DEFAULT false,
    "generatedByUserId" TEXT,
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMPTZ(6),
    "rejectionReasonId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "proforma_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_invoices" (
    "id" TEXT NOT NULL,
    "invoiceNo" TEXT NOT NULL,
    "proformaInvoiceId" TEXT NOT NULL,
    "billingEntityId" TEXT NOT NULL,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'ISSUED',
    "invoiceDate" TIMESTAMPTZ(6) NOT NULL,
    "placeOfSupply" TEXT,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "amountInWords" TEXT,
    "signedBy" TEXT,
    "signedAt" TIMESTAMPTZ(6),
    "docUid" TEXT,
    "revisedFromId" TEXT,
    "cancellationReasonId" TEXT,
    "cancelledAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tax_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_invoice_lines" (
    "id" TEXT NOT NULL,
    "taxInvoiceId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "hsnCode" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unitAmount" DECIMAL(14,2) NOT NULL,
    "taxableAmount" DECIMAL(14,2) NOT NULL,
    "cgstRate" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "sgstRate" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "igstRate" DECIMAL(6,3) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "tax_invoice_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_notes" (
    "id" TEXT NOT NULL,
    "creditNoteNo" TEXT NOT NULL,
    "taxInvoiceId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reasonCodeId" TEXT,
    "issuedByUserId" TEXT,
    "issuedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,

    CONSTRAINT "credit_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "paymentNo" TEXT,
    "taxInvoiceId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "tdsAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "adjustmentAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "mode" TEXT,
    "reference" TEXT,
    "receivedAt" TIMESTAMPTZ(6) NOT NULL,
    "recordedByUserId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL DEFAULT 'IN_APP',
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "title" TEXT NOT NULL,
    "body" TEXT,
    "category" TEXT,
    "entityType" TEXT,
    "entityId" TEXT,
    "sentAt" TIMESTAMPTZ(6),
    "readAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_configs" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "settings" JSONB,
    "updatedByUserId" TEXT,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "integration_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_logs" (
    "id" TEXT NOT NULL,
    "integrationKey" TEXT NOT NULL,
    "direction" "IntegrationDirection" NOT NULL,
    "operation" TEXT,
    "status" "IntegrationLogStatus" NOT NULL DEFAULT 'PENDING',
    "requestRef" TEXT,
    "responseRef" TEXT,
    "payload" JSONB,
    "error" TEXT,
    "entityType" TEXT,
    "entityId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "aggregateType" TEXT NOT NULL,
    "aggregateId" TEXT NOT NULL,
    "dedupeKey" TEXT,
    "payload" JSONB NOT NULL,
    "status" "OutboxStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 10,
    "lastError" TEXT,
    "availableAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dispatchedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "external_references" (
    "id" TEXT NOT NULL,
    "system" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "external_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT,
    "actorRole" TEXT,
    "action" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "beforeData" JSONB,
    "afterData" JSONB,
    "scopeContext" JSONB,
    "ip" TEXT,
    "userAgent" TEXT,
    "requestId" TEXT,
    "outcome" "AuditOutcome" NOT NULL DEFAULT 'ALLOWED',
    "rowHash" TEXT,
    "prevHash" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "technicians" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "employeeId" TEXT,
    "code" TEXT,
    "branchId" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "standing" "TechnicianStanding" NOT NULL DEFAULT 'GOOD',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "technicians_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendances" (
    "id" TEXT NOT NULL,
    "technicianId" TEXT,
    "employeeId" TEXT,
    "date" DATE NOT NULL,
    "status" "AttendanceStatus" NOT NULL DEFAULT 'PRESENT',
    "checkInAt" TIMESTAMPTZ(6),
    "checkOutAt" TIMESTAMPTZ(6),
    "markedByUserId" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendances_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "technician_performance_signals" (
    "id" TEXT NOT NULL,
    "technicianId" TEXT NOT NULL,
    "type" "PerformanceSignalType" NOT NULL,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "complaintId" TEXT,
    "note" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "technician_performance_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skills" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "technician_skills" (
    "technicianId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "level" "SkillLevel" NOT NULL DEFAULT 'STANDARD',
    "assignedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "technician_skills_pkey" PRIMARY KEY ("technicianId","skillId")
);

-- CreateTable
CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "employeeCode" TEXT NOT NULL,
    "userId" TEXT,
    "fullName" TEXT NOT NULL,
    "branchId" TEXT,
    "designation" TEXT,
    "department" TEXT,
    "dateOfJoining" DATE,
    "dateOfExit" DATE,
    "status" "EmployeeStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_types" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "leave_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "leaveTypeId" TEXT NOT NULL,
    "fromDate" DATE NOT NULL,
    "toDate" DATE NOT NULL,
    "status" "LeaveStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "approvedByUserId" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salary_structures" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "effectiveFrom" DATE NOT NULL,
    "effectiveTo" DATE,
    "components" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salary_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payroll_periods" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" "PayrollStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payroll_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payslips" (
    "id" TEXT NOT NULL,
    "payrollPeriodId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "grossAmount" DECIMAL(14,2) NOT NULL,
    "deductionAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "netAmount" DECIMAL(14,2) NOT NULL,
    "details" JSONB,
    "status" "PayslipStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payslips_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incentive_rules" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "criteria" JSONB NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" TIMESTAMPTZ(6) NOT NULL,
    "effectiveTo" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incentive_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incentive_records" (
    "id" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "incentiveRuleId" TEXT,
    "complaintId" TEXT,
    "claimLineId" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "IncentiveStatus" NOT NULL DEFAULT 'PENDING',
    "approvedByUserId" TEXT,
    "releasedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incentive_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_code_key" ON "organizations"("code");

-- CreateIndex
CREATE UNIQUE INDEX "branches_code_key" ON "branches"("code");

-- CreateIndex
CREATE INDEX "branches_organizationId_idx" ON "branches"("organizationId");

-- CreateIndex
CREATE INDEX "branches_parentId_idx" ON "branches"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "dealers_code_key" ON "dealers"("code");

-- CreateIndex
CREATE INDEX "dealers_branchId_idx" ON "dealers"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "users_dealerId_idx" ON "users"("dealerId");

-- CreateIndex
CREATE INDEX "users_homeBranchId_idx" ON "users"("homeBranchId");

-- CreateIndex
CREATE UNIQUE INDEX "roles_key_key" ON "roles"("key");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE INDEX "permissions_module_idx" ON "permissions"("module");

-- CreateIndex
CREATE INDEX "role_permissions_permissionId_idx" ON "role_permissions"("permissionId");

-- CreateIndex
CREATE INDEX "user_roles_roleId_idx" ON "user_roles"("roleId");

-- CreateIndex
CREATE INDEX "scope_grants_userId_idx" ON "scope_grants"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "scope_grants_userId_scopeType_branchId_dealerId_refId_key" ON "scope_grants"("userId", "scopeType", "branchId", "dealerId", "refId");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_tokenHash_key" ON "password_reset_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_userId_idx" ON "password_reset_tokens"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "brands_code_key" ON "brands"("code");

-- CreateIndex
CREATE UNIQUE INDEX "product_divisions_code_key" ON "product_divisions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "product_categories_code_key" ON "product_categories"("code");

-- CreateIndex
CREATE INDEX "product_categories_divisionId_idx" ON "product_categories"("divisionId");

-- CreateIndex
CREATE INDEX "product_categories_parentId_idx" ON "product_categories"("parentId");

-- CreateIndex
CREATE UNIQUE INDEX "product_models_code_key" ON "product_models"("code");

-- CreateIndex
CREATE INDEX "product_models_categoryId_idx" ON "product_models"("categoryId");

-- CreateIndex
CREATE INDEX "product_models_brandId_idx" ON "product_models"("brandId");

-- CreateIndex
CREATE UNIQUE INDEX "spare_parts_partCode_key" ON "spare_parts"("partCode");

-- CreateIndex
CREATE INDEX "spare_parts_sapCode_idx" ON "spare_parts"("sapCode");

-- CreateIndex
CREATE INDEX "spare_parts_isDiscontinued_idx" ON "spare_parts"("isDiscontinued");

-- CreateIndex
CREATE INDEX "boms_sparePartId_idx" ON "boms"("sparePartId");

-- CreateIndex
CREATE UNIQUE INDEX "boms_productModelId_sparePartId_key" ON "boms"("productModelId", "sparePartId");

-- CreateIndex
CREATE INDEX "alternate_parts_alternatePartId_idx" ON "alternate_parts"("alternatePartId");

-- CreateIndex
CREATE UNIQUE INDEX "alternate_parts_mainPartId_alternatePartId_key" ON "alternate_parts"("mainPartId", "alternatePartId");

-- CreateIndex
CREATE INDEX "warranty_policies_productModelId_idx" ON "warranty_policies"("productModelId");

-- CreateIndex
CREATE INDEX "warranty_policies_sparePartId_idx" ON "warranty_policies"("sparePartId");

-- CreateIndex
CREATE INDEX "ecatalogue_documents_productModelId_idx" ON "ecatalogue_documents"("productModelId");

-- CreateIndex
CREATE UNIQUE INDEX "service_categories_code_key" ON "service_categories"("code");

-- CreateIndex
CREATE UNIQUE INDEX "complaint_types_code_key" ON "complaint_types"("code");

-- CreateIndex
CREATE INDEX "complaint_types_serviceCategoryId_idx" ON "complaint_types"("serviceCategoryId");

-- CreateIndex
CREATE UNIQUE INDEX "company_codes_code_key" ON "company_codes"("code");

-- CreateIndex
CREATE INDEX "reason_codes_category_idx" ON "reason_codes"("category");

-- CreateIndex
CREATE UNIQUE INDEX "reason_codes_category_code_key" ON "reason_codes"("category", "code");

-- CreateIndex
CREATE INDEX "business_policies_key_isActive_idx" ON "business_policies"("key", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "business_policies_key_version_key" ON "business_policies"("key", "version");

-- CreateIndex
CREATE INDEX "sla_policies_complaintTypeId_idx" ON "sla_policies"("complaintTypeId");

-- CreateIndex
CREATE INDEX "sla_policies_priority_idx" ON "sla_policies"("priority");

-- CreateIndex
CREATE INDEX "gst_tax_configs_hsnCode_idx" ON "gst_tax_configs"("hsnCode");

-- CreateIndex
CREATE UNIQUE INDEX "customers_customerCode_key" ON "customers"("customerCode");

-- CreateIndex
CREATE INDEX "customers_normalizedPhone_idx" ON "customers"("normalizedPhone");

-- CreateIndex
CREATE INDEX "customers_status_idx" ON "customers"("status");

-- CreateIndex
CREATE INDEX "customers_dealerId_idx" ON "customers"("dealerId");

-- CreateIndex
CREATE INDEX "customer_addresses_customerId_idx" ON "customer_addresses"("customerId");

-- CreateIndex
CREATE INDEX "customer_contacts_customerId_idx" ON "customer_contacts"("customerId");

-- CreateIndex
CREATE INDEX "customer_products_customerId_idx" ON "customer_products"("customerId");

-- CreateIndex
CREATE INDEX "customer_products_serialNumber_idx" ON "customer_products"("serialNumber");

-- CreateIndex
CREATE UNIQUE INDEX "customer_merges_mergedCustomerId_key" ON "customer_merges"("mergedCustomerId");

-- CreateIndex
CREATE INDEX "customer_merges_survivingCustomerId_idx" ON "customer_merges"("survivingCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "complaints_complaintNo_key" ON "complaints"("complaintNo");

-- CreateIndex
CREATE UNIQUE INDEX "complaints_currentAssignmentId_key" ON "complaints"("currentAssignmentId");

-- CreateIndex
CREATE INDEX "complaints_customerId_idx" ON "complaints"("customerId");

-- CreateIndex
CREATE INDEX "complaints_branchId_idx" ON "complaints"("branchId");

-- CreateIndex
CREATE INDEX "complaints_dealerId_idx" ON "complaints"("dealerId");

-- CreateIndex
CREATE INDEX "complaints_status_idx" ON "complaints"("status");

-- CreateIndex
CREATE INDEX "complaints_complaintTypeId_idx" ON "complaints"("complaintTypeId");

-- CreateIndex
CREATE INDEX "complaints_createdAt_idx" ON "complaints"("createdAt");

-- CreateIndex
CREATE INDEX "complaint_status_history_complaintId_idx" ON "complaint_status_history"("complaintId");

-- CreateIndex
CREATE UNIQUE INDEX "assignments_supersededById_key" ON "assignments"("supersededById");

-- CreateIndex
CREATE INDEX "assignments_complaintId_idx" ON "assignments"("complaintId");

-- CreateIndex
CREATE INDEX "assignments_technicianId_idx" ON "assignments"("technicianId");

-- CreateIndex
CREATE INDEX "assignments_status_idx" ON "assignments"("status");

-- CreateIndex
CREATE INDEX "visits_technicianId_idx" ON "visits"("technicianId");

-- CreateIndex
CREATE INDEX "visits_status_idx" ON "visits"("status");

-- CreateIndex
CREATE UNIQUE INDEX "visits_complaintId_visitNo_key" ON "visits"("complaintId", "visitNo");

-- CreateIndex
CREATE INDEX "visit_proofs_visitId_idx" ON "visit_proofs"("visitId");

-- CreateIndex
CREATE INDEX "otp_verifications_visitId_status_idx" ON "otp_verifications"("visitId", "status");

-- CreateIndex
CREATE INDEX "job_reports_complaintId_idx" ON "job_reports"("complaintId");

-- CreateIndex
CREATE INDEX "job_reports_status_idx" ON "job_reports"("status");

-- CreateIndex
CREATE INDEX "job_reports_technicianId_idx" ON "job_reports"("technicianId");

-- CreateIndex
CREATE INDEX "attachments_entityType_entityId_idx" ON "attachments"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "part_requests_complaintId_idx" ON "part_requests"("complaintId");

-- CreateIndex
CREATE INDEX "part_requests_status_idx" ON "part_requests"("status");

-- CreateIndex
CREATE INDEX "part_requests_sparePartId_idx" ON "part_requests"("sparePartId");

-- CreateIndex
CREATE UNIQUE INDEX "escalations_escalationNo_key" ON "escalations"("escalationNo");

-- CreateIndex
CREATE INDEX "escalations_complaintId_idx" ON "escalations"("complaintId");

-- CreateIndex
CREATE INDEX "escalations_status_idx" ON "escalations"("status");

-- CreateIndex
CREATE INDEX "escalation_history_escalationId_idx" ON "escalation_history"("escalationId");

-- CreateIndex
CREATE UNIQUE INDEX "replacement_inquiries_inquiryNo_key" ON "replacement_inquiries"("inquiryNo");

-- CreateIndex
CREATE INDEX "replacement_inquiries_complaintId_idx" ON "replacement_inquiries"("complaintId");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_locations_code_key" ON "inventory_locations"("code");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_locations_technicianId_key" ON "inventory_locations"("technicianId");

-- CreateIndex
CREATE INDEX "inventory_locations_branchId_idx" ON "inventory_locations"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "storage_bins_inventoryLocationId_code_key" ON "storage_bins"("inventoryLocationId", "code");

-- CreateIndex
CREATE INDEX "stock_balances_sparePartId_idx" ON "stock_balances"("sparePartId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_balances_inventoryLocationId_storageBinId_sparePartId_key" ON "stock_balances"("inventoryLocationId", "storageBinId", "sparePartId", "condition");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_movementNo_key" ON "stock_movements"("movementNo");

-- CreateIndex
CREATE INDEX "stock_movements_sparePartId_idx" ON "stock_movements"("sparePartId");

-- CreateIndex
CREATE INDEX "stock_movements_type_idx" ON "stock_movements"("type");

-- CreateIndex
CREATE INDEX "stock_movements_referenceType_referenceId_idx" ON "stock_movements"("referenceType", "referenceId");

-- CreateIndex
CREATE INDEX "stock_movements_complaintId_idx" ON "stock_movements"("complaintId");

-- CreateIndex
CREATE INDEX "stock_movements_occurredAt_idx" ON "stock_movements"("occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "challans_challanNo_key" ON "challans"("challanNo");

-- CreateIndex
CREATE INDEX "challans_status_idx" ON "challans"("status");

-- CreateIndex
CREATE INDEX "challan_lines_challanId_idx" ON "challan_lines"("challanId");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_orders_poNo_key" ON "purchase_orders"("poNo");

-- CreateIndex
CREATE INDEX "purchase_orders_status_idx" ON "purchase_orders"("status");

-- CreateIndex
CREATE INDEX "purchase_orders_branchId_idx" ON "purchase_orders"("branchId");

-- CreateIndex
CREATE INDEX "purchase_order_lines_purchaseOrderId_idx" ON "purchase_order_lines"("purchaseOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "retail_sales_saleNo_key" ON "retail_sales"("saleNo");

-- CreateIndex
CREATE INDEX "retail_sale_lines_retailSaleId_idx" ON "retail_sale_lines"("retailSaleId");

-- CreateIndex
CREATE UNIQUE INDEX "stock_reconciliations_reconNo_key" ON "stock_reconciliations"("reconNo");

-- CreateIndex
CREATE INDEX "stock_reconciliations_status_idx" ON "stock_reconciliations"("status");

-- CreateIndex
CREATE INDEX "stock_reconciliations_locationId_idx" ON "stock_reconciliations"("locationId");

-- CreateIndex
CREATE INDEX "stock_reconciliation_lines_reconciliationId_idx" ON "stock_reconciliation_lines"("reconciliationId");

-- CreateIndex
CREATE UNIQUE INDEX "sap_inward_documents_sapDocNo_key" ON "sap_inward_documents"("sapDocNo");

-- CreateIndex
CREATE INDEX "sap_inward_documents_status_idx" ON "sap_inward_documents"("status");

-- CreateIndex
CREATE INDEX "sap_inward_lines_sapInwardId_idx" ON "sap_inward_lines"("sapInwardId");

-- CreateIndex
CREATE UNIQUE INDEX "amc_plans_code_key" ON "amc_plans"("code");

-- CreateIndex
CREATE UNIQUE INDEX "amc_leads_leadNo_key" ON "amc_leads"("leadNo");

-- CreateIndex
CREATE INDEX "amc_leads_status_idx" ON "amc_leads"("status");

-- CreateIndex
CREATE INDEX "amc_leads_customerId_idx" ON "amc_leads"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "amc_contracts_contractNo_key" ON "amc_contracts"("contractNo");

-- CreateIndex
CREATE UNIQUE INDEX "amc_contracts_renewedFromId_key" ON "amc_contracts"("renewedFromId");

-- CreateIndex
CREATE INDEX "amc_contracts_customerId_idx" ON "amc_contracts"("customerId");

-- CreateIndex
CREATE INDEX "amc_contracts_status_idx" ON "amc_contracts"("status");

-- CreateIndex
CREATE INDEX "amc_contracts_endDate_idx" ON "amc_contracts"("endDate");

-- CreateIndex
CREATE INDEX "amc_contract_products_amcContractId_idx" ON "amc_contract_products"("amcContractId");

-- CreateIndex
CREATE INDEX "amc_status_history_amcContractId_idx" ON "amc_status_history"("amcContractId");

-- CreateIndex
CREATE UNIQUE INDEX "amc_stock_balances_branchId_amcPlanId_key" ON "amc_stock_balances"("branchId", "amcPlanId");

-- CreateIndex
CREATE INDEX "amc_stock_movements_amcPlanId_idx" ON "amc_stock_movements"("amcPlanId");

-- CreateIndex
CREATE INDEX "amc_stock_movements_branchId_idx" ON "amc_stock_movements"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "amc_orders_orderNo_key" ON "amc_orders"("orderNo");

-- CreateIndex
CREATE INDEX "amc_orders_status_idx" ON "amc_orders"("status");

-- CreateIndex
CREATE INDEX "amc_orders_paymentStatus_idx" ON "amc_orders"("paymentStatus");

-- CreateIndex
CREATE INDEX "amc_order_lines_amcOrderId_idx" ON "amc_order_lines"("amcOrderId");

-- CreateIndex
CREATE INDEX "payout_matrices_status_idx" ON "payout_matrices"("status");

-- CreateIndex
CREATE UNIQUE INDEX "payout_matrices_name_version_key" ON "payout_matrices"("name", "version");

-- CreateIndex
CREATE INDEX "payout_matrix_rules_payoutMatrixId_idx" ON "payout_matrix_rules"("payoutMatrixId");

-- CreateIndex
CREATE UNIQUE INDEX "payout_matrix_rules_payoutMatrixId_complaintTypeId_warranty_key" ON "payout_matrix_rules"("payoutMatrixId", "complaintTypeId", "warrantyStatus", "productCategoryId", "companyCodeId", "locationId");

-- CreateIndex
CREATE UNIQUE INDEX "claim_lines_complaintId_key" ON "claim_lines"("complaintId");

-- CreateIndex
CREATE INDEX "claim_lines_status_idx" ON "claim_lines"("status");

-- CreateIndex
CREATE INDEX "claim_lines_proformaInvoiceId_idx" ON "claim_lines"("proformaInvoiceId");

-- CreateIndex
CREATE INDEX "claim_lines_claimPeriodYear_claimPeriodMonth_idx" ON "claim_lines"("claimPeriodYear", "claimPeriodMonth");

-- CreateIndex
CREATE INDEX "claim_status_history_claimLineId_idx" ON "claim_status_history"("claimLineId");

-- CreateIndex
CREATE UNIQUE INDEX "proforma_invoices_piNo_key" ON "proforma_invoices"("piNo");

-- CreateIndex
CREATE INDEX "proforma_invoices_status_idx" ON "proforma_invoices"("status");

-- CreateIndex
CREATE UNIQUE INDEX "proforma_invoices_branchId_claimPeriodYear_claimPeriodMonth_key" ON "proforma_invoices"("branchId", "claimPeriodYear", "claimPeriodMonth");

-- CreateIndex
CREATE UNIQUE INDEX "tax_invoices_invoiceNo_key" ON "tax_invoices"("invoiceNo");

-- CreateIndex
CREATE UNIQUE INDEX "tax_invoices_revisedFromId_key" ON "tax_invoices"("revisedFromId");

-- CreateIndex
CREATE INDEX "tax_invoices_status_idx" ON "tax_invoices"("status");

-- CreateIndex
CREATE INDEX "tax_invoices_proformaInvoiceId_idx" ON "tax_invoices"("proformaInvoiceId");

-- CreateIndex
CREATE INDEX "tax_invoice_lines_taxInvoiceId_idx" ON "tax_invoice_lines"("taxInvoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "credit_notes_creditNoteNo_key" ON "credit_notes"("creditNoteNo");

-- CreateIndex
CREATE INDEX "credit_notes_taxInvoiceId_idx" ON "credit_notes"("taxInvoiceId");

-- CreateIndex
CREATE UNIQUE INDEX "payments_paymentNo_key" ON "payments"("paymentNo");

-- CreateIndex
CREATE INDEX "payments_taxInvoiceId_idx" ON "payments"("taxInvoiceId");

-- CreateIndex
CREATE INDEX "notifications_userId_status_idx" ON "notifications"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_userId_category_channel_key" ON "notification_preferences"("userId", "category", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "integration_configs_key_key" ON "integration_configs"("key");

-- CreateIndex
CREATE INDEX "integration_logs_integrationKey_status_idx" ON "integration_logs"("integrationKey", "status");

-- CreateIndex
CREATE UNIQUE INDEX "outbox_events_dedupeKey_key" ON "outbox_events"("dedupeKey");

-- CreateIndex
CREATE INDEX "outbox_events_status_availableAt_idx" ON "outbox_events"("status", "availableAt");

-- CreateIndex
CREATE INDEX "external_references_entityType_entityId_idx" ON "external_references"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "external_references_system_externalId_entityType_key" ON "external_references"("system", "externalId", "entityType");

-- CreateIndex
CREATE INDEX "audit_logs_entityType_entityId_idx" ON "audit_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "audit_logs_actorUserId_idx" ON "audit_logs"("actorUserId");

-- CreateIndex
CREATE INDEX "audit_logs_module_idx" ON "audit_logs"("module");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "technicians_userId_key" ON "technicians"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "technicians_employeeId_key" ON "technicians"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "technicians_code_key" ON "technicians"("code");

-- CreateIndex
CREATE INDEX "technicians_branchId_idx" ON "technicians"("branchId");

-- CreateIndex
CREATE INDEX "attendances_employeeId_idx" ON "attendances"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "attendances_technicianId_date_key" ON "attendances"("technicianId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "attendances_employeeId_date_key" ON "attendances"("employeeId", "date");

-- CreateIndex
CREATE INDEX "technician_performance_signals_technicianId_type_idx" ON "technician_performance_signals"("technicianId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "skills_code_key" ON "skills"("code");

-- CreateIndex
CREATE INDEX "technician_skills_skillId_idx" ON "technician_skills"("skillId");

-- CreateIndex
CREATE UNIQUE INDEX "employees_employeeCode_key" ON "employees"("employeeCode");

-- CreateIndex
CREATE UNIQUE INDEX "employees_userId_key" ON "employees"("userId");

-- CreateIndex
CREATE INDEX "employees_branchId_idx" ON "employees"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "leave_types_code_key" ON "leave_types"("code");

-- CreateIndex
CREATE INDEX "leave_requests_employeeId_idx" ON "leave_requests"("employeeId");

-- CreateIndex
CREATE INDEX "salary_structures_employeeId_idx" ON "salary_structures"("employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "payroll_periods_year_month_key" ON "payroll_periods"("year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "payslips_payrollPeriodId_employeeId_key" ON "payslips"("payrollPeriodId", "employeeId");

-- CreateIndex
CREATE UNIQUE INDEX "incentive_rules_name_version_key" ON "incentive_rules"("name", "version");

-- CreateIndex
CREATE INDEX "incentive_records_employeeId_status_idx" ON "incentive_records"("employeeId", "status");

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealers" ADD CONSTRAINT "dealers_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "dealers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_homeBranchId_fkey" FOREIGN KEY ("homeBranchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scope_grants" ADD CONSTRAINT "scope_grants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "product_divisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "product_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_models" ADD CONSTRAINT "product_models_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "product_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_models" ADD CONSTRAINT "product_models_divisionId_fkey" FOREIGN KEY ("divisionId") REFERENCES "product_divisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_models" ADD CONSTRAINT "product_models_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brands"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boms" ADD CONSTRAINT "boms_productModelId_fkey" FOREIGN KEY ("productModelId") REFERENCES "product_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boms" ADD CONSTRAINT "boms_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alternate_parts" ADD CONSTRAINT "alternate_parts_mainPartId_fkey" FOREIGN KEY ("mainPartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alternate_parts" ADD CONSTRAINT "alternate_parts_alternatePartId_fkey" FOREIGN KEY ("alternatePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_policies" ADD CONSTRAINT "warranty_policies_productModelId_fkey" FOREIGN KEY ("productModelId") REFERENCES "product_models"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_policies" ADD CONSTRAINT "warranty_policies_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ecatalogue_documents" ADD CONSTRAINT "ecatalogue_documents_productModelId_fkey" FOREIGN KEY ("productModelId") REFERENCES "product_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_types" ADD CONSTRAINT "complaint_types_serviceCategoryId_fkey" FOREIGN KEY ("serviceCategoryId") REFERENCES "service_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sla_policies" ADD CONSTRAINT "sla_policies_complaintTypeId_fkey" FOREIGN KEY ("complaintTypeId") REFERENCES "complaint_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "dealers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_addresses" ADD CONSTRAINT "customer_addresses_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_contacts" ADD CONSTRAINT "customer_contacts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_products" ADD CONSTRAINT "customer_products_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_products" ADD CONSTRAINT "customer_products_productModelId_fkey" FOREIGN KEY ("productModelId") REFERENCES "product_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_merges" ADD CONSTRAINT "customer_merges_survivingCustomerId_fkey" FOREIGN KEY ("survivingCustomerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_merges" ADD CONSTRAINT "customer_merges_mergedCustomerId_fkey" FOREIGN KEY ("mergedCustomerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_customerProductId_fkey" FOREIGN KEY ("customerProductId") REFERENCES "customer_products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_serviceAddressId_fkey" FOREIGN KEY ("serviceAddressId") REFERENCES "customer_addresses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "dealers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_serviceCategoryId_fkey" FOREIGN KEY ("serviceCategoryId") REFERENCES "service_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_complaintTypeId_fkey" FOREIGN KEY ("complaintTypeId") REFERENCES "complaint_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_slaPolicyId_fkey" FOREIGN KEY ("slaPolicyId") REFERENCES "sla_policies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_amcContractId_fkey" FOREIGN KEY ("amcContractId") REFERENCES "amc_contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_currentAssignmentId_fkey" FOREIGN KEY ("currentAssignmentId") REFERENCES "assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_status_history" ADD CONSTRAINT "complaint_status_history_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "technicians"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_supersededById_fkey" FOREIGN KEY ("supersededById") REFERENCES "assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "technicians"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visit_proofs" ADD CONSTRAINT "visit_proofs_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "visits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "otp_verifications" ADD CONSTRAINT "otp_verifications_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "visits"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_reports" ADD CONSTRAINT "job_reports_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "technicians"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_requests" ADD CONSTRAINT "part_requests_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_requests" ADD CONSTRAINT "part_requests_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "part_requests" ADD CONSTRAINT "part_requests_alternateOfPartId_fkey" FOREIGN KEY ("alternateOfPartId") REFERENCES "spare_parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalations" ADD CONSTRAINT "escalations_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "escalation_history" ADD CONSTRAINT "escalation_history_escalationId_fkey" FOREIGN KEY ("escalationId") REFERENCES "escalations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replacement_inquiries" ADD CONSTRAINT "replacement_inquiries_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replacement_inquiries" ADD CONSTRAINT "replacement_inquiries_productModelId_fkey" FOREIGN KEY ("productModelId") REFERENCES "product_models"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_locations" ADD CONSTRAINT "inventory_locations_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_locations" ADD CONSTRAINT "inventory_locations_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "technicians"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storage_bins" ADD CONSTRAINT "storage_bins_inventoryLocationId_fkey" FOREIGN KEY ("inventoryLocationId") REFERENCES "inventory_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_inventoryLocationId_fkey" FOREIGN KEY ("inventoryLocationId") REFERENCES "inventory_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_storageBinId_fkey" FOREIGN KEY ("storageBinId") REFERENCES "storage_bins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "inventory_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "inventory_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_fromBinId_fkey" FOREIGN KEY ("fromBinId") REFERENCES "storage_bins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_toBinId_fkey" FOREIGN KEY ("toBinId") REFERENCES "storage_bins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "challans"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challans" ADD CONSTRAINT "challans_fromLocationId_fkey" FOREIGN KEY ("fromLocationId") REFERENCES "inventory_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challans" ADD CONSTRAINT "challans_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "inventory_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challan_lines" ADD CONSTRAINT "challan_lines_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "challans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challan_lines" ADD CONSTRAINT "challan_lines_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "inventory_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "purchase_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_order_lines" ADD CONSTRAINT "purchase_order_lines_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retail_sale_lines" ADD CONSTRAINT "retail_sale_lines_retailSaleId_fkey" FOREIGN KEY ("retailSaleId") REFERENCES "retail_sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "retail_sale_lines" ADD CONSTRAINT "retail_sale_lines_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reconciliations" ADD CONSTRAINT "stock_reconciliations_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "inventory_locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reconciliation_lines" ADD CONSTRAINT "stock_reconciliation_lines_reconciliationId_fkey" FOREIGN KEY ("reconciliationId") REFERENCES "stock_reconciliations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_reconciliation_lines" ADD CONSTRAINT "stock_reconciliation_lines_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sap_inward_lines" ADD CONSTRAINT "sap_inward_lines_sapInwardId_fkey" FOREIGN KEY ("sapInwardId") REFERENCES "sap_inward_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sap_inward_lines" ADD CONSTRAINT "sap_inward_lines_sparePartId_fkey" FOREIGN KEY ("sparePartId") REFERENCES "spare_parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_leads" ADD CONSTRAINT "amc_leads_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_contracts" ADD CONSTRAINT "amc_contracts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_contracts" ADD CONSTRAINT "amc_contracts_amcPlanId_fkey" FOREIGN KEY ("amcPlanId") REFERENCES "amc_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_contracts" ADD CONSTRAINT "amc_contracts_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_contracts" ADD CONSTRAINT "amc_contracts_renewedFromId_fkey" FOREIGN KEY ("renewedFromId") REFERENCES "amc_contracts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_contract_products" ADD CONSTRAINT "amc_contract_products_amcContractId_fkey" FOREIGN KEY ("amcContractId") REFERENCES "amc_contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_contract_products" ADD CONSTRAINT "amc_contract_products_productModelId_fkey" FOREIGN KEY ("productModelId") REFERENCES "product_models"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_status_history" ADD CONSTRAINT "amc_status_history_amcContractId_fkey" FOREIGN KEY ("amcContractId") REFERENCES "amc_contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_stock_balances" ADD CONSTRAINT "amc_stock_balances_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_stock_balances" ADD CONSTRAINT "amc_stock_balances_amcPlanId_fkey" FOREIGN KEY ("amcPlanId") REFERENCES "amc_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_stock_movements" ADD CONSTRAINT "amc_stock_movements_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_stock_movements" ADD CONSTRAINT "amc_stock_movements_amcPlanId_fkey" FOREIGN KEY ("amcPlanId") REFERENCES "amc_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_order_lines" ADD CONSTRAINT "amc_order_lines_amcOrderId_fkey" FOREIGN KEY ("amcOrderId") REFERENCES "amc_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "amc_order_lines" ADD CONSTRAINT "amc_order_lines_amcPlanId_fkey" FOREIGN KEY ("amcPlanId") REFERENCES "amc_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_matrix_rules" ADD CONSTRAINT "payout_matrix_rules_payoutMatrixId_fkey" FOREIGN KEY ("payoutMatrixId") REFERENCES "payout_matrices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_matrix_rules" ADD CONSTRAINT "payout_matrix_rules_complaintTypeId_fkey" FOREIGN KEY ("complaintTypeId") REFERENCES "complaint_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payout_matrix_rules" ADD CONSTRAINT "payout_matrix_rules_productCategoryId_fkey" FOREIGN KEY ("productCategoryId") REFERENCES "product_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_lines" ADD CONSTRAINT "claim_lines_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_lines" ADD CONSTRAINT "claim_lines_payoutMatrixId_fkey" FOREIGN KEY ("payoutMatrixId") REFERENCES "payout_matrices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_lines" ADD CONSTRAINT "claim_lines_proformaInvoiceId_fkey" FOREIGN KEY ("proformaInvoiceId") REFERENCES "proforma_invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_status_history" ADD CONSTRAINT "claim_status_history_claimLineId_fkey" FOREIGN KEY ("claimLineId") REFERENCES "claim_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proforma_invoices" ADD CONSTRAINT "proforma_invoices_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_invoices" ADD CONSTRAINT "tax_invoices_proformaInvoiceId_fkey" FOREIGN KEY ("proformaInvoiceId") REFERENCES "proforma_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_invoices" ADD CONSTRAINT "tax_invoices_billingEntityId_fkey" FOREIGN KEY ("billingEntityId") REFERENCES "billing_entities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_invoices" ADD CONSTRAINT "tax_invoices_revisedFromId_fkey" FOREIGN KEY ("revisedFromId") REFERENCES "tax_invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_invoice_lines" ADD CONSTRAINT "tax_invoice_lines_taxInvoiceId_fkey" FOREIGN KEY ("taxInvoiceId") REFERENCES "tax_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_taxInvoiceId_fkey" FOREIGN KEY ("taxInvoiceId") REFERENCES "tax_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_taxInvoiceId_fkey" FOREIGN KEY ("taxInvoiceId") REFERENCES "tax_invoices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technicians" ADD CONSTRAINT "technicians_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technicians" ADD CONSTRAINT "technicians_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendances" ADD CONSTRAINT "attendances_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "technicians"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendances" ADD CONSTRAINT "attendances_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technician_performance_signals" ADD CONSTRAINT "technician_performance_signals_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "technicians"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technician_skills" ADD CONSTRAINT "technician_skills_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "technicians"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "technician_skills" ADD CONSTRAINT "technician_skills_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "skills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_leaveTypeId_fkey" FOREIGN KEY ("leaveTypeId") REFERENCES "leave_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_structures" ADD CONSTRAINT "salary_structures_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_payrollPeriodId_fkey" FOREIGN KEY ("payrollPeriodId") REFERENCES "payroll_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_records" ADD CONSTRAINT "incentive_records_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_records" ADD CONSTRAINT "incentive_records_incentiveRuleId_fkey" FOREIGN KEY ("incentiveRuleId") REFERENCES "incentive_rules"("id") ON DELETE SET NULL ON UPDATE CASCADE;




-- ═════════════════════════════════════════════════════════════════════════════
-- PostgreSQL-only constraints (not expressible in the Prisma schema).
-- Source of truth: docs/database-design/08-indexes-constraints-and-integrity.md §8.
-- Column identifiers are Prisma camelCase (quoted); table names are @@map snake_case.
-- ═════════════════════════════════════════════════════════════════════════════

-- (a) Stock balances: guard the bin-NULL case the plain unique cannot (NULLs are distinct).
CREATE UNIQUE INDEX "stock_balances_nobin_uq"
  ON "stock_balances" ("inventoryLocationId", "sparePartId", "condition")
  WHERE "storageBinId" IS NULL;

-- (b) Tax invoices: many revisions per proforma, but exactly ONE active (ISSUED).
CREATE UNIQUE INDEX "tax_invoices_active_pi_uq"
  ON "tax_invoices" ("proformaInvoiceId")
  WHERE "status" = 'ISSUED';

-- (c) OTP: at most one PENDING code per (visit, purpose).
CREATE UNIQUE INDEX "otp_pending_uq"
  ON "otp_verifications" ("visitId", "purpose")
  WHERE "status" = 'PENDING';

-- (d) Payout rules: overlap/duplicate guard across nullable dimensions (COALESCE sentinels).
CREATE UNIQUE INDEX "payout_rule_dims_uq" ON "payout_matrix_rules" (
  "payoutMatrixId",
  COALESCE("complaintTypeId", ''), "warrantyStatus",
  COALESCE("productCategoryId", ''), COALESCE("companyCodeId", ''),
  COALESCE("locationId", '')
);

-- (e) Append-only ledgers/audit: block UPDATE/DELETE for the application DB role.
--     Left COMMENTED here because REVOKE fails if the role does not yet exist, which
--     would abort the whole migration. Run prisma/sql/revoke-ledger-writes.sql AFTER
--     creating the app role (see docs/backend/SETUP.md). Not omitted — sequenced.
-- REVOKE UPDATE, DELETE ON
--   "stock_movements", "audit_logs", "complaint_status_history", "escalation_history",
--   "amc_status_history", "claim_status_history", "tax_invoices", "tax_invoice_lines",
--   "payments", "credit_notes"
-- FROM soms_app;
