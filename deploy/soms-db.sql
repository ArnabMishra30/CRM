-- ── SOMS database bootstrap (two-role security model) ───────────────────────
-- SOMS keeps its financial ledgers append-only at the DATABASE level, which
-- only works when the app connects as a NON-owner role. So we create two roles:
--
--   soms_owner  — owns the database, runs Prisma migrations (the "migrator")
--   soms_app    — the runtime role the app connects as (restricted; later has
--                 UPDATE/DELETE revoked on the ledgers by revoke-ledger-writes.sql)
--
-- Run as the postgres superuser (peer auth, no password needed):
--   sudo -u postgres psql \
--     -v owner_pw="'CHANGE_ME_OWNER_PW'" \
--     -v app_pw="'CHANGE_ME_APP_PW'" \
--     -f deploy/soms-db.sql
--
-- Re-running after the roles/DBs exist just prints "already exists" — ignore it.
-- Next steps (migrations, grants, revoke) are in deploy/DEPLOY.md.

-- 1) Roles -------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'soms_owner') THEN
    CREATE ROLE soms_owner LOGIN PASSWORD :owner_pw;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'soms_app') THEN
    CREATE ROLE soms_app LOGIN PASSWORD :app_pw;
  END IF;
END
$$;

-- 2) Databases (owned by the migrator role) ----------------------------------
--    CREATE DATABASE can't run inside a DO block; harmless error if they exist.
CREATE DATABASE soms      OWNER soms_owner;
CREATE DATABASE soms_test OWNER soms_owner;

-- 3) Baseline access for the app role (table/sequence grants come AFTER the
--    migrations create the tables — see deploy/soms-grants.sql).
\connect soms
GRANT CONNECT ON DATABASE soms TO soms_app;
GRANT USAGE ON SCHEMA public TO soms_app;

\connect soms_test
GRANT CONNECT ON DATABASE soms_test TO soms_app;
GRANT USAGE ON SCHEMA public TO soms_app;
