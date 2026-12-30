/**
 * Password hashing using Node's built-in scrypt (no native dependency).
 *
 * Stored format (self-describing so parameters can evolve without a migration):
 *   scrypt$<N>$<r>$<p>$<keylen>$<saltHex>$<hashHex>
 *
 * Verification is constant-time. Hashes are never logged (see logger redaction);
 * only the stored hash string is persisted on the user row, never the plaintext.
 */
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

// Tuned for interactive logins; cost can be raised later and old hashes still verify.
const PARAMS = Object.freeze({ N: 16384, r: 8, p: 1, keylen: 64, saltBytes: 16 });

export async function hashPassword(plain) {
  if (typeof plain !== 'string' || plain.length === 0) {
    throw new Error('hashPassword requires a non-empty string');
  }
  const salt = randomBytes(PARAMS.saltBytes);
  const derived = await scryptAsync(plain, salt, PARAMS.keylen, {
    N: PARAMS.N,
    r: PARAMS.r,
    p: PARAMS.p,
    // scrypt needs a higher memory ceiling for these parameters.
    maxmem: 128 * PARAMS.N * PARAMS.r * 2,
  });
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${PARAMS.keylen}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function verifyPassword(plain, stored) {
  if (typeof plain !== 'string' || typeof stored !== 'string') return false;
  const parts = stored.split('$');
  if (parts.length !== 7 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, keylen, saltHex, hashHex] = parts;
  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const derived = await scryptAsync(plain, salt, Number(keylen), {
      N: Number(N),
      r: Number(r),
      p: Number(p),
      maxmem: 128 * Number(N) * Number(r) * 2,
    });
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/** Basic password strength gate, used alongside the configured minimum length. */
export function describePasswordWeakness(plain, minLength) {
  const problems = [];
  if (plain.length < minLength) problems.push(`must be at least ${minLength} characters`);
  if (!/[a-z]/.test(plain)) problems.push('must contain a lowercase letter');
  if (!/[A-Z]/.test(plain)) problems.push('must contain an uppercase letter');
  if (!/[0-9]/.test(plain)) problems.push('must contain a digit');
  return problems;
}
