/**
 * Rate limiting.
 *
 * A general limiter for the whole API and a stricter limiter for auth endpoints
 * (login, password reset, OTP) to blunt credential stuffing and OTP guessing.
 * The default in-memory store is per-process; a multi-instance deployment would
 * swap in a shared store, but that is an ops concern, not a code change here.
 */
import rateLimit from 'express-rate-limit';
import { config } from '../config/index.js';
import { sendError } from '../lib/apiResponse.js';
import { ErrorCodes } from '../lib/errors.js';

function handler(_req, res) {
  return sendError(res, {
    status: 429,
    code: ErrorCodes.RATE_LIMITED,
    message: 'Too many requests, please slow down and try again shortly',
  });
}

export const generalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
});

export const authLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
});
