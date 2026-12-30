/**
 * Transport security: Helmet headers and a strict CORS policy.
 *
 * CORS allows only the origins configured in CORS_ORIGINS (exact match). A
 * non-browser client (no Origin header) is allowed through so server-to-server
 * and health checks work. Credentials are enabled so the refresh cookie flows.
 */
import helmet from 'helmet';
import cors from 'cors';
import { config } from '../config/index.js';
import { ForbiddenError } from '../lib/errors.js';

export const securityHeaders = helmet({
  // API server returns JSON only; a restrictive default CSP is fine.
  contentSecurityPolicy: config.isProd ? undefined : false,
  crossOriginResourcePolicy: { policy: 'same-site' },
});

const allowed = new Set(config.cors.origins);
const allowAll = allowed.has('*');

export const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true); // non-browser / same-origin
    if (allowAll || allowed.has(origin)) return callback(null, true);
    return callback(new ForbiddenError(`Origin ${origin} is not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  exposedHeaders: ['X-Request-Id'],
  maxAge: 600,
});
