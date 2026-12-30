-- ── SOMS app-role grants (run AFTER `prisma migrate deploy`) ─────────────────
-- The migrations create tables owned by soms_owner. This grants the runtime
-- role (soms_app) normal CRUD on them, and sets DEFAULT PRIVILEGES so tables
-- added by FUTURE migrations are granted automatically.
--
-- Run as the migrator/owner (or postgres), against the soms database:
--   sudo -u postgres psql -d soms -f deploy/soms-grants.sql
--
-- Idempotent — safe to re-run after each deploy. AFTER this, run the append-only
-- enforcement:  sudo -u postgres psql -d soms -f prisma/sql/revoke-ledger-writes.sql

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES    IN SCHEMA public TO soms_app;
GRANT USAGE, SELECT                 ON ALL SEQUENCES  IN SCHEMA public TO soms_app;

-- Future migration tables (created by soms_owner) are granted automatically.
ALTER DEFAULT PRIVILEGES FOR ROLE soms_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO soms_app;
ALTER DEFAULT PRIVILEGES FOR ROLE soms_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO soms_app;
