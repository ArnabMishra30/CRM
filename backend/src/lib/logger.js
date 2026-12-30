/**
 * Structured logger (pino).
 *
 * One root logger for the process; request-scoped children (with a correlation
 * id) are created by the request-context middleware. Secrets and PII-ish fields
 * are redacted so tokens, passwords, OTP codes and auth headers never reach a
 * log sink — this is a hard requirement of the system (append-only audit lives
 * in the DB, not in logs).
 */
import pino from 'pino';
import { config } from '../config/index.js';

const redactPaths = [
  'req.headers.authorization',
  'req.headers.cookie',
  'password',
  'passwordHash',
  'currentPassword',
  'newPassword',
  'token',
  'accessToken',
  'refreshToken',
  'otp',
  'otpCode',
  'code',
  'secret',
  '*.password',
  '*.passwordHash',
  '*.token',
  '*.refreshToken',
  '*.otpCode',
];

export const logger = pino({
  level: config.log.level,
  base: { service: 'soms-backend', env: config.env },
  redact: { paths: redactPaths, censor: '[REDACTED]' },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level: (label) => ({ level: label }),
  },
  // Pretty transport is opt-in for local dev. Production always emits JSON.
  transport:
    config.log.pretty && !config.isProd
      ? { target: 'pino/file', options: { destination: 1 } }
      : undefined,
});

export default logger;
