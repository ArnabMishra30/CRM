/**
 * Human-readable business code generation (complaint numbers, customer codes,
 * invoice numbers, …) backed by the NumberSequence table.
 *
 * Surrogate keys are cuids; these codes are the user-facing identifiers. The
 * counter is incremented atomically at the row level inside the caller's
 * transaction, so two concurrent creates can never receive the same code.
 *
 * Pattern tokens (NumberSequence.pattern), app-interpreted:
 *   {prefix}  -> sequence prefix
 *   {yy}{yyyy}-> 2/4-digit year     {mm} -> 2-digit month    {dd} -> 2-digit day
 *   {seq}     -> raw counter        {seq:N} -> counter zero-padded to N digits
 *
 * Default pattern when none is configured: "{prefix}{seq:6}".
 */
import { prisma } from '../database/prismaClient.js';

const DEFAULT_PATTERN = '{prefix}{seq:6}';

export function renderPattern(pattern, { prefix, seq, now }) {
  const yyyy = String(now.getUTCFullYear());
  const yy = yyyy.slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(now.getUTCDate()).padStart(2, '0');

  return pattern
    .replace(/\{prefix\}/g, prefix ?? '')
    .replace(/\{yyyy\}/g, yyyy)
    .replace(/\{yy\}/g, yy)
    .replace(/\{mm\}/g, mm)
    .replace(/\{dd\}/g, dd)
    .replace(/\{seq:(\d+)\}/g, (_m, n) => String(seq).padStart(Number(n), '0'))
    .replace(/\{seq\}/g, String(seq));
}

/**
 * Reserve the next code for `key`. MUST be called inside a transaction (`tx`) so
 * the reservation commits with the row that uses the code; if the surrounding
 * transaction rolls back, the counter advance rolls back too.
 *
 * The sequence row must be pre-seeded (see src/scripts/seed.js). If it is
 * missing we create it on first use with the supplied defaults, which keeps new
 * code types from needing a migration while still being explicit.
 */
export async function nextCode(tx, key, { defaultPrefix = '', defaultPattern = DEFAULT_PATTERN } = {}) {
  const client = tx ?? prisma;

  const existing = await client.numberSequence.findUnique({ where: { key } });
  const seq = existing
    ? await client.numberSequence.update({
        where: { key },
        data: { nextValue: { increment: 1 } },
      })
    : await client.numberSequence.create({
        data: { key, prefix: defaultPrefix, pattern: defaultPattern, nextValue: BigInt(2) },
      });

  // The value we USE is the counter before increment (1-based start).
  const used = existing ? existing.nextValue : BigInt(1);
  const prefix = seq.prefix ?? defaultPrefix;
  const pattern = seq.pattern ?? defaultPattern;

  return renderPattern(pattern, { prefix, seq: used.toString(), now: new Date() });
}
