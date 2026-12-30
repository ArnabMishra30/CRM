-- =============================================================================
-- revoke-ledger-writes.sql  —  Append-only enforcement for the SOMS app role
-- =============================================================================
-- WHY THIS IS A SEPARATE SCRIPT (not inside migration.sql):
--   These REVOKE statements target the *application* database role (soms_app).
--   That role is created by the operator when provisioning the database, which
--   happens AFTER `prisma migrate deploy` runs under the (privileged) migration
--   role. If these statements lived inside migration.sql they would abort the
--   migration whenever the role did not yet exist. They are therefore sequenced
--   here and run once, by hand, after the app role has been created and granted
--   its normal CRUD privileges.
--
-- WHAT IT DOES:
--   Removes UPDATE and DELETE from the append-only ledgers and the financial
--   spine for the application role. Those rows are *immutable*:
--     - stock_movements / inventory ledgers: corrected forward with a reversing
--       movement, never edited or deleted.
--     - audit_logs and *_status_history: tamper-evident history, append-only.
--     - tax_invoices / tax_invoice_lines / payments / credit_notes: financial
--       documents are corrected forward via a credit note or a new invoice
--       revision, never edited in place.
--
-- PREREQUISITES (run as a superuser / the database owner):
--   1. Database created and `prisma migrate deploy` completed successfully.
--   2. Application role exists and owns normal privileges, e.g.:
--        CREATE ROLE soms_app LOGIN PASSWORD '***';           -- secret via env, never committed
--        GRANT CONNECT ON DATABASE soms TO soms_app;
--        GRANT USAGE ON SCHEMA public TO soms_app;
--        GRANT SELECT, INSERT, UPDATE, DELETE
--          ON ALL TABLES IN SCHEMA public TO soms_app;
--        GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO soms_app;
--   3. THEN run this script. It is idempotent (REVOKE of an absent grant is a no-op).
--
-- If the application connects as the database owner (not recommended for
-- production), these REVOKEs do NOT apply to the owner and the immutability
-- guarantee must instead be enforced only in the application layer. Use a
-- dedicated, non-owner app role to get DB-level protection.
-- =============================================================================

-- Adjust the role name if your deployment uses a different one.
\set app_role soms_app

REVOKE UPDATE, DELETE ON stock_movements           FROM soms_app;
REVOKE UPDATE, DELETE ON audit_logs                 FROM soms_app;
REVOKE UPDATE, DELETE ON complaint_status_history   FROM soms_app;
REVOKE UPDATE, DELETE ON escalation_history         FROM soms_app;
REVOKE UPDATE, DELETE ON amc_status_history         FROM soms_app;
REVOKE UPDATE, DELETE ON claim_status_history       FROM soms_app;

-- Financial spine: corrected forward via credit note / new revision, never edited.
REVOKE UPDATE, DELETE ON tax_invoices               FROM soms_app;
REVOKE UPDATE, DELETE ON tax_invoice_lines          FROM soms_app;
REVOKE UPDATE, DELETE ON payments                   FROM soms_app;
REVOKE UPDATE, DELETE ON credit_notes               FROM soms_app;

-- A tax invoice's MONETARY content (subtotal, cgst/sgst/igst amounts, total) is
-- immutable. Its non-monetary LIFECYCLE must still advance: revising an invoice
-- moves the superseded one ISSUED -> REVISED (invoice.service.js reviseTaxInvoice)
-- so exactly one invoice is active, and an invoice may be CANCELLED. Permit ONLY
-- those lifecycle columns to change; the amounts remain un-updatable at the DB.
GRANT UPDATE ("status", "cancellationReasonId", "cancelledAt") ON tax_invoices TO soms_app;

-- Technician commission ledger (migration 0003). A commission entry's COMPUTED
-- content (basis, rate, baseAmount, amount) and its provenance (saleId,
-- saleLineId, technicianId, commissionRuleId, reversalOfId) are immutable: a
-- correction is a NEW reversing entry (negative amount, reversalOfId -> original),
-- never an edit. Only the settlement LIFECYCLE advances
-- (PENDING -> ELIGIBLE -> APPROVED -> PAID / REVERSED / HELD) with its approval
-- and payment metadata. Permit ONLY those lifecycle columns to change
-- ("updatedAt" is Prisma's managed @updatedAt timestamp, written on every
-- update() — it must be grantable or even the status-only transition is denied;
-- the money/snapshot columns basis/rate/baseAmount/amount stay immutable).
-- Migration 0007 extended this table into the central technician EARNINGS ledger
-- (service/AMC/incentive/bonus categories). The earning classification and
-- provenance (category, ruleType, sourceType, sourceId, complaintId,
-- amcContractId, earnedAt, transactionRef, ...) are snapshotted at INSERT and
-- stay immutable; only "payrollStatementId" may be stamped later, when the
-- earning is consolidated into a locked monthly payroll statement.
REVOKE UPDATE, DELETE ON commission_entries          FROM soms_app;
GRANT  UPDATE ("status", "approvedByUserId", "approvedAt", "paidAt", "notes", "updatedAt", "payrollStatementId") ON commission_entries TO soms_app;

-- Note: INSERT remains granted on every table above so the application can keep
-- appending. SELECT remains granted so it can read history. Only mutation and
-- deletion of already-written rows are withdrawn.
