-- =============================================================================
-- 0002_scope_grant_dims_uq
-- Enforce ONE scope grant per (user, scopeType, dimension tuple), treating a
-- NULL dimension as equal to any other NULL. Prisma's plain @@unique on
-- (userId, scopeType, branchId, dealerId, refId) cannot enforce this because
-- PostgreSQL treats NULLs as DISTINCT in a btree unique index, so two identical
-- GLOBAL grants (all dimensions NULL) would both be allowed. This mirrors the
-- §8 NULL-distinct pattern already used for payout_rule_dims_uq.
--
-- scopeType is NOT NULL (no COALESCE needed); branchId/dealerId/refId are the
-- nullable text dimensions. Columns are camelCase (no @map) and must be quoted.
-- =============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS "scope_grants_dims_uq"
  ON "scope_grants" (
    "userId",
    "scopeType",
    COALESCE("branchId", ''),
    COALESCE("dealerId", ''),
    COALESCE("refId", '')
  );
