-- Migration 0004: guided field-service workflow
-- Adds reach-location verification, technician location pings (admin tracking),
-- the per-job service charge/payment, and tokenised customer feedback.
-- Additive only: no existing column is dropped or retyped; existing records and
-- the complaint/visit lifecycle are untouched. Column identifiers are camelCase
-- (quoted) because the Prisma models carry no @map; table names are snake_case.

-- CreateEnum
CREATE TYPE "ReachVerification" AS ENUM ('VERIFIED', 'OUTSIDE_ALLOWED_RADIUS', 'LOCATION_UNAVAILABLE', 'MANUAL_ADMIN_OVERRIDE');

-- CreateEnum
CREATE TYPE "JobPaymentStatus" AS ENUM ('PENDING', 'PROCESSING', 'CONFIRMED', 'FAILED');

-- AlterTable: visits — reach-location verification
ALTER TABLE "visits"
  ADD COLUMN "reachVerification"     "ReachVerification",
  ADD COLUMN "reachDistanceMeters"   DECIMAL(10,2),
  ADD COLUMN "reachOverrideReason"   TEXT,
  ADD COLUMN "reachOverrideByUserId" TEXT;

-- AlterTable: complaints — technician final-submit
ALTER TABLE "complaints"
  ADD COLUMN "finalSubmittedByUserId" TEXT,
  ADD COLUMN "finalSubmittedAt"       TIMESTAMPTZ(6);

-- CreateTable: technician_locations (append-only GPS pings)
CREATE TABLE "technician_locations" (
  "id"           TEXT         NOT NULL,
  "technicianId" TEXT         NOT NULL,
  "complaintId"  TEXT,
  "visitId"      TEXT,
  "latitude"     DECIMAL(9,6) NOT NULL,
  "longitude"    DECIMAL(9,6) NOT NULL,
  "accuracy"     DECIMAL(8,2),
  "source"       TEXT,
  "recordedAt"   TIMESTAMPTZ(6) NOT NULL,
  "createdAt"    TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "technician_locations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "technician_locations_technicianId_recordedAt_idx" ON "technician_locations" ("technicianId", "recordedAt");
CREATE INDEX "technician_locations_complaintId_idx" ON "technician_locations" ("complaintId");

-- CreateTable: job_payments (one service charge per complaint)
CREATE TABLE "job_payments" (
  "id"                TEXT             NOT NULL,
  "complaintId"       TEXT             NOT NULL,
  "customerId"        TEXT             NOT NULL,
  "saleId"            TEXT,
  "amount"            DECIMAL(14,2)    NOT NULL,
  "method"            TEXT,
  "reference"         TEXT,
  "status"            "JobPaymentStatus" NOT NULL DEFAULT 'PENDING',
  "confirmedByUserId" TEXT,
  "confirmedAt"       TIMESTAMPTZ(6),
  "failureReason"     TEXT,
  "note"              TEXT,
  "createdAt"         TIMESTAMPTZ(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"         TIMESTAMPTZ(6)   NOT NULL,
  CONSTRAINT "job_payments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "job_payments_complaintId_key" ON "job_payments" ("complaintId");
CREATE INDEX "job_payments_customerId_idx" ON "job_payments" ("customerId");
CREATE INDEX "job_payments_status_idx" ON "job_payments" ("status");

-- CreateTable: job_feedback (one tokenised submission per complaint)
CREATE TABLE "job_feedback" (
  "id"             TEXT           NOT NULL,
  "complaintId"    TEXT           NOT NULL,
  "customerId"     TEXT           NOT NULL,
  "technicianId"   TEXT,
  "token"          TEXT           NOT NULL,
  "tokenExpiresAt" TIMESTAMPTZ(6) NOT NULL,
  "rating"         INTEGER,
  "experience"     TEXT,
  "comment"        TEXT,
  "submittedAt"    TIMESTAMPTZ(6),
  "createdAt"      TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "job_feedback_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "job_feedback_complaintId_key" ON "job_feedback" ("complaintId");
CREATE UNIQUE INDEX "job_feedback_token_key" ON "job_feedback" ("token");

-- Foreign keys
ALTER TABLE "technician_locations"
  ADD CONSTRAINT "technician_locations_technicianId_fkey" FOREIGN KEY ("technicianId") REFERENCES "technicians" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "technician_locations"
  ADD CONSTRAINT "technician_locations_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "visits" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "job_payments"
  ADD CONSTRAINT "job_payments_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "job_feedback"
  ADD CONSTRAINT "job_feedback_complaintId_fkey" FOREIGN KEY ("complaintId") REFERENCES "complaints" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;
