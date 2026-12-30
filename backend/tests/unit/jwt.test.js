import { describe, it, expect } from 'vitest';
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from '../../src/lib/jwt.js';

describe('jwt', () => {
  it('round-trips an access token', () => {
    const token = signAccessToken({ sub: 'u1', sid: 's1' });
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe('u1');
    expect(decoded.typ).toBe('access');
  });

  it('round-trips a refresh token', () => {
    const token = signRefreshToken({ sub: 'u1', sid: 's1', jti: 'j1' });
    const decoded = verifyRefreshToken(token);
    expect(decoded.jti).toBe('j1');
    expect(decoded.typ).toBe('refresh');
  });

  it('rejects an access token used as a refresh token (wrong type)', () => {
    const access = signAccessToken({ sub: 'u1' });
    expect(() => verifyRefreshToken(access)).toThrow();
  });

  it('rejects a tampered token', () => {
    const token = signAccessToken({ sub: 'u1' });
    expect(() => verifyAccessToken(`${token}x`)).toThrow();
  });
});
