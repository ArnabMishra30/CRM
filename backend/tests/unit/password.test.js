import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, describePasswordWeakness } from '../../src/lib/password.js';

describe('password hashing (scrypt)', () => {
  it('verifies a correct password and rejects a wrong one', async () => {
    const hash = await hashPassword('Str0ngPass!');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('Str0ngPass!', hash)).toBe(true);
    expect(await verifyPassword('wrong', hash)).toBe(false);
  });

  it('produces a different salt each time (hashes differ)', async () => {
    const a = await hashPassword('samePassword1A');
    const b = await hashPassword('samePassword1A');
    expect(a).not.toBe(b);
    expect(await verifyPassword('samePassword1A', a)).toBe(true);
    expect(await verifyPassword('samePassword1A', b)).toBe(true);
  });

  it('rejects malformed stored hashes without throwing', async () => {
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('x', '')).toBe(false);
  });

  it('reports policy weaknesses', () => {
    expect(describePasswordWeakness('short', 10).length).toBeGreaterThan(0);
    expect(describePasswordWeakness('Longenough1', 10)).toEqual([]);
  });
});
