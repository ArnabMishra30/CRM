/**
 * JWT signing and verification for access and refresh tokens.
 *
 * Two separate secrets so a leaked access secret cannot mint refresh tokens.
 * Refresh tokens carry a `jti` (token id) and `sid` (session id) so a specific
 * session can be revoked server-side (rotation + revocation live in the auth
 * service, backed by the sessions table). Payloads NEVER contain secrets or the
 * password hash — only identifiers the API needs to authorise a request.
 */
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { UnauthenticatedError, ErrorCodes } from './errors.js';

const base = { issuer: config.jwt.issuer, audience: config.jwt.audience };

export function signAccessToken(payload) {
  return jwt.sign({ ...payload, typ: 'access' }, config.jwt.accessSecret, {
    ...base,
    expiresIn: config.jwt.accessTtl,
  });
}

export function signRefreshToken(payload) {
  return jwt.sign({ ...payload, typ: 'refresh' }, config.jwt.refreshSecret, {
    ...base,
    expiresIn: config.jwt.refreshTtl,
  });
}

function verify(token, secret, expectedTyp) {
  let decoded;
  try {
    decoded = jwt.verify(token, secret, base);
  } catch (err) {
    if (err?.name === 'TokenExpiredError') {
      throw new UnauthenticatedError('Token has expired', ErrorCodes.TOKEN_EXPIRED);
    }
    throw new UnauthenticatedError('Invalid token', ErrorCodes.TOKEN_INVALID);
  }
  if (decoded.typ !== expectedTyp) {
    throw new UnauthenticatedError('Wrong token type', ErrorCodes.TOKEN_INVALID);
  }
  return decoded;
}

export function verifyAccessToken(token) {
  return verify(token, config.jwt.accessSecret, 'access');
}

export function verifyRefreshToken(token) {
  return verify(token, config.jwt.refreshSecret, 'refresh');
}
