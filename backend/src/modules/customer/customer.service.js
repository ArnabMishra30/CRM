/**
 * Customer service: creation with duplicate awareness, scope-aware reads, and
 * the SINGLE authoritative customer merge.
 *
 * Merge semantics (Prompt 3.1):
 *   - One CustomerMerge row is the authoritative link; mergedCustomerId is
 *     UNIQUE, so a customer can be merged at most once (DB-enforced).
 *   - Child references (complaints, products, …) are PRESERVED, not repointed;
 *     the app resolves a merged customer to its survivor via resolveSurvivor().
 *   - The merged customer row is kept with status = MERGED and a JSON snapshot
 *     is stored for audit. Merging requires the customer:merge permission and is
 *     fully audited.
 */
import { prisma } from '../../database/prismaClient.js';
import { customerRepository } from './customer.repository.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { buildScopeWhere, assertInScope } from '../../lib/scope.js';
import { resolvePaging } from '../../lib/pagination.js';
import { NotFoundError, ConflictError, RuleViolationError } from '../../lib/errors.js';

const SCOPE_MAPPING = {
  dealerField: 'dealerId',
  selfWhere: (user) => ({ createdByUserId: user.id }),
};

const SORTABLE = ['createdAt', 'fullName', 'customerCode', 'status'];

export function normalizePhone(phone) {
  return String(phone ?? '').replace(/\D/g, '');
}

export const customerService = {
  async create(actor, input, user) {
    const normalizedPhone = normalizePhone(input.primaryPhone);
    const duplicates = await customerRepository.findByNormalizedPhone(normalizedPhone);

    const customer = await prisma.$transaction(async (tx) => {
      const customerCode = await nextCode(tx, 'CUSTOMER', { defaultPrefix: 'CUST', defaultPattern: '{prefix}{seq:6}' });
      const created = await customerRepository.create(
        {
          customerCode,
          fullName: input.fullName,
          primaryPhone: input.primaryPhone,
          normalizedPhone,
          altPhone: input.altPhone ?? null,
          email: input.email ?? null,
          source: input.source ?? 'STAFF',
          status: input.status ?? 'ACTIVE',
          dealerId: user.principalType === 'DEALER' ? user.dealerId : input.dealerId ?? null,
          createdByUserId: user.id,
          notes: input.notes ?? null,
        },
        tx,
      );
      await writeAudit(tx, {
        ...actor,
        action: 'customer.create',
        module: 'customer',
        entityType: 'Customer',
        entityId: created.id,
        afterData: { customerCode, fullName: created.fullName, dealerId: created.dealerId },
      });
      return created;
    });

    return { customer, possibleDuplicates: duplicates };
  },

  async getById(user, id) {
    const customer = await customerRepository.findById(id);
    if (!customer) throw new NotFoundError('Customer');
    assertInScope(user, { dealerId: customer.dealerId, isSelf: customer.createdByUserId === user.id }, { resource: 'customer' });
    return customer;
  },

  async list(user, query) {
    const paging = resolvePaging(query, SORTABLE, 'createdAt');
    const scopeWhere = buildScopeWhere(user, SCOPE_MAPPING);
    const where = { AND: [scopeWhere, { deletedAt: null }] };

    if (query.status) where.AND.push({ status: query.status });
    if (query.search) {
      const term = query.search.trim();
      if (term) {
        const or = [
          { fullName: { contains: term, mode: 'insensitive' } },
          { customerCode: { contains: term, mode: 'insensitive' } },
        ];
        // Only match on phone when the term actually contains digits.
        // normalizePhone() strips non-digits, so a text term like "ab" yields
        // an empty string — never use a NUL sentinel ('\u0000'), which
        // PostgreSQL rejects in string literals and would 500 the request.
        const normalizedPhone = normalizePhone(term);
        if (normalizedPhone) or.push({ normalizedPhone: { contains: normalizedPhone } });
        where.AND.push({ OR: or });
      }
    }

    const { rows, total } = await customerRepository.list({ where, ...paging });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async update(actor, user, id, patch) {
    const existing = await this.getById(user, id); // scope-checked
    const data = { ...patch };
    if (patch.primaryPhone) data.normalizedPhone = normalizePhone(patch.primaryPhone);

    const updated = await prisma.$transaction(async (tx) => {
      const row = await customerRepository.update(id, data, tx);
      await writeAudit(tx, {
        ...actor,
        action: 'customer.update',
        module: 'customer',
        entityType: 'Customer',
        entityId: id,
        beforeData: { fullName: existing.fullName, primaryPhone: existing.primaryPhone, status: existing.status },
        afterData: { fullName: row.fullName, primaryPhone: row.primaryPhone, status: row.status },
      });
      return row;
    });
    return updated;
  },

  async addAddress(actor, user, customerId, input) {
    await this.getById(user, customerId);
    return prisma.$transaction(async (tx) => {
      const address = await customerRepository.addAddress({ customerId, ...input }, tx);
      await writeAudit(tx, { ...actor, action: 'customer.address.add', module: 'customer', entityType: 'CustomerAddress', entityId: address.id });
      return address;
    });
  },

  async addContact(actor, user, customerId, input) {
    await this.getById(user, customerId);
    return prisma.$transaction(async (tx) => {
      const contact = await customerRepository.addContact({ customerId, ...input }, tx);
      await writeAudit(tx, { ...actor, action: 'customer.contact.add', module: 'customer', entityType: 'CustomerContact', entityId: contact.id });
      return contact;
    });
  },

  async addProduct(actor, user, customerId, input) {
    await this.getById(user, customerId);
    return prisma.$transaction(async (tx) => {
      const product = await customerRepository.addProduct(
        {
          customerId,
          productModelId: input.productModelId,
          serialNumber: input.serialNumber ?? null,
          purchaseDate: input.purchaseDate ?? null,
          soldByDealerId: input.soldByDealerId ?? null,
          warrantyRegNo: input.warrantyRegNo ?? null,
          warrantyStart: input.warrantyStart ?? null,
          warrantyEnd: input.warrantyEnd ?? null,
          invoiceReference: input.invoiceReference ?? null,
          notes: input.notes ?? null,
        },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'customer.product.add', module: 'customer', entityType: 'CustomerProduct', entityId: product.id });
      return product;
    });
  },

  async findDuplicates(user, phone) {
    buildScopeWhere(user, SCOPE_MAPPING); // ensure caller is scoped context
    return customerRepository.findByNormalizedPhone(normalizePhone(phone));
  },

  /** Follow the merge chain to the authoritative surviving customer id. */
  async resolveSurvivor(customerId) {
    let currentId = customerId;
    const seen = new Set();
    // Walk mergedCustomerId -> survivingCustomerId until a non-merged customer.
    // The @unique on mergedCustomerId guarantees at most one hop per node; the
    // visited guard defends against any accidental cycle.
    // eslint-disable-next-line no-constant-condition
    while (true) {
      if (seen.has(currentId)) break;
      seen.add(currentId);
      const merge = await customerRepository.findMergeByMergedId(currentId);
      if (!merge) break;
      currentId = merge.survivingCustomerId;
    }
    return currentId;
  },

  /**
   * Merge `mergedCustomerId` INTO `survivingCustomerId`. Authoritative, single,
   * irreversible-by-design (corrected forward, never un-merged in place).
   */
  async merge(actor, user, { survivingCustomerId, mergedCustomerId, reasonCodeId, note }) {
    if (survivingCustomerId === mergedCustomerId) {
      throw new RuleViolationError('A customer cannot be merged into itself');
    }

    const [survivor, merged] = await Promise.all([
      customerRepository.findRawById(survivingCustomerId),
      customerRepository.findRawById(mergedCustomerId),
    ]);
    if (!survivor || survivor.deletedAt) throw new NotFoundError('Surviving customer');
    if (!merged || merged.deletedAt) throw new NotFoundError('Customer to merge');

    // Scope: actor must be able to act on BOTH records.
    assertInScope(user, { dealerId: survivor.dealerId, isSelf: survivor.createdByUserId === user.id }, { resource: 'surviving customer' });
    assertInScope(user, { dealerId: merged.dealerId, isSelf: merged.createdByUserId === user.id }, { resource: 'customer to merge' });

    if (survivor.status === 'MERGED') throw new RuleViolationError('The surviving customer is itself already merged; choose the active survivor');
    if (merged.status === 'MERGED') throw new ConflictError('This customer has already been merged');

    const existingMerge = await customerRepository.findMergeByMergedId(mergedCustomerId);
    if (existingMerge) throw new ConflictError('This customer has already been merged');

    try {
      return await prisma.$transaction(async (tx) => {
        const mergeRecord = await tx.customerMerge.create({
          data: {
            survivingCustomerId,
            mergedCustomerId,
            performedByUserId: user.id,
            reasonCodeId: reasonCodeId ?? null,
            note: note ?? null,
            mergedSnapshot: {
              id: merged.id,
              customerCode: merged.customerCode,
              fullName: merged.fullName,
              primaryPhone: merged.primaryPhone,
              email: merged.email,
              status: merged.status,
              dealerId: merged.dealerId,
            },
          },
        });
        // Keep the merged row (references preserved) but mark it MERGED.
        await tx.customer.update({ where: { id: mergedCustomerId }, data: { status: 'MERGED' } });
        await writeAudit(tx, {
          ...actor,
          action: 'customer.merge',
          module: 'customer',
          entityType: 'Customer',
          entityId: survivingCustomerId,
          beforeData: { mergedCustomerId, mergedStatus: merged.status },
          afterData: { survivingCustomerId, mergedCustomerId, reasonCodeId: reasonCodeId ?? null },
        });
        return mergeRecord;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('This customer has already been merged');
      throw err;
    }
  },
};

export default customerService;
