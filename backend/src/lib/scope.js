/**
 * Record-level scope resolution.
 *
 * A user carries a UNION of scope grants (GLOBAL, BRANCH, DEALER, SELF,
 * PRODUCT_DIVISION). Access is granted if a record matches ANY of the user's
 * grants (union semantics, per Prompt 3.1). GLOBAL short-circuits to
 * unrestricted.
 *
 * Two surfaces:
 *   - buildScopeWhere(user, mapping): a Prisma `where` fragment for LIST/READ
 *     queries, so out-of-scope rows are never returned in the first place.
 *   - assertInScope(user, record): a guard for a single already-loaded record
 *     (write/transition endpoints), throwing ForbiddenError(OUT_OF_SCOPE).
 *
 * `mapping` describes how a resource maps to scope dimensions:
 *   { branchField, dealerField, selfWhere, selfValueOf, divisionField }
 * Any field may be omitted when the resource lacks that dimension.
 */
import { ForbiddenError, ErrorCodes } from './errors.js';

const NEVER = { id: '__scope_denies_all__' };

export function isGlobal(user) {
  return user?.scopes?.global === true;
}

/**
 * Build a Prisma `where` OR-fragment from the user's scopes for a resource.
 * Returns `{}` for global (no restriction) or a never-match guard when the user
 * has no scope that applies to this resource.
 */
export function buildScopeWhere(user, mapping = {}) {
  if (isGlobal(user)) return {};

  const ors = [];
  const s = user.scopes;

  if (mapping.branchField && s.branchIds.size > 0) {
    ors.push({ [mapping.branchField]: { in: [...s.branchIds] } });
  }
  if (mapping.dealerField && s.dealerIds.size > 0) {
    ors.push({ [mapping.dealerField]: { in: [...s.dealerIds] } });
  }
  if (mapping.divisionField && s.refIds.size > 0) {
    ors.push({ [mapping.divisionField]: { in: [...s.refIds] } });
  }
  if (s.self && mapping.selfWhere) {
    ors.push(mapping.selfWhere(user));
  }

  if (ors.length === 0) return NEVER;
  if (ors.length === 1) return ors[0];
  return { OR: ors };
}

/**
 * Assert a single loaded record is within the user's scope.
 * @param record values already read from DB: { branchId?, dealerId?, divisionId?, isSelf? }
 */
export function assertInScope(user, record, { resource = 'record' } = {}) {
  if (isGlobal(user)) return;

  const s = user.scopes;
  const matches =
    (record.branchId != null && s.branchIds.has(record.branchId)) ||
    (record.dealerId != null && s.dealerIds.has(record.dealerId)) ||
    (record.divisionId != null && s.refIds.has(record.divisionId)) ||
    (s.self && record.isSelf === true);

  if (!matches) {
    throw new ForbiddenError(
      `This ${resource} is outside your access scope`,
      ErrorCodes.OUT_OF_SCOPE,
    );
  }
}
