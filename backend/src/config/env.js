/**
 * Environment loading and validation.
 *
 * Loads `.env` (via dotenv) then validates and coerces every variable the app
 * reads through a Zod schema. Fails fast with a readable message if anything
 * required is missing or malformed, so the process never boots half-configured.
 *
 * Secrets are read here but NEVER logged. See lib/logger.js redaction.
 */
import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const durationString = z
  .string()
  .regex(/^\d+(ms|s|m|h|d)?$/, 'expected a duration like "15m", "30d", "900s" or a ms number');

const csv = z
  .string()
  .transform((s) => s.split(',').map((v) => v.trim()).filter(Boolean));

const booleanish = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: csv.default('http://localhost:3000'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  JWT_ACCESS_TTL: durationString.default('15m'),
  JWT_REFRESH_TTL: durationString.default('30d'),
  JWT_ISSUER: z.string().default('soms'),
  JWT_AUDIENCE: z.string().default('soms-api'),

  PASSWORD_MIN_LENGTH: z.coerce.number().int().min(8).default(10),
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),

  OTP_LENGTH: z.coerce.number().int().min(4).max(10).default(6),
  OTP_TTL_MINUTES: z.coerce.number().int().positive().default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(60),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),

  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
  LOG_PRETTY: booleanish.default('false'),

  SAP_MODE: z.enum(['stub', 'live']).default('stub'),
  SAP_BASE_URL: z.string().optional().default(''),
  SAP_CLIENT_ID: z.string().optional().default(''),
  SAP_CLIENT_SECRET: z.string().optional().default(''),

  // External messaging / payment / e-sign providers. Each defaults to a disabled
  // ("none"/"stub") mode: the adapter boundary exists but NO provider is
  // contacted and NO success is ever fabricated until real credentials are set.
  // Only the PRESENCE of a setting is ever read for status — secret VALUES are
  // never logged or returned.
  SMS_PROVIDER: z.enum(['none', 'twilio', 'msg91', 'gupshup']).default('none'),
  SMS_API_KEY: z.string().optional().default(''),
  SMS_SENDER_ID: z.string().optional().default(''),
  EMAIL_PROVIDER: z.enum(['none', 'smtp', 'ses', 'sendgrid']).default('none'),
  EMAIL_SMTP_URL: z.string().optional().default(''),
  EMAIL_FROM: z.string().optional().default(''),
  WHATSAPP_PROVIDER: z.enum(['none', 'gupshup', 'meta', 'twilio']).default('none'),
  WHATSAPP_API_KEY: z.string().optional().default(''),
  IVR_PROVIDER: z.enum(['none', 'exotel', 'twilio', 'knowlarity']).default('none'),
  IVR_API_KEY: z.string().optional().default(''),
  PAYMENT_PROVIDER: z.enum(['none', 'razorpay', 'payu', 'cashfree']).default('none'),
  PAYMENT_KEY_ID: z.string().optional().default(''),
  PAYMENT_KEY_SECRET: z.string().optional().default(''),
  ESIGN_PROVIDER: z.enum(['none', 'digio', 'leegality', 'nsdl']).default('none'),
  ESIGN_API_KEY: z.string().optional().default(''),

  // Field-service workflow (all operational, configurable — no business policy
  // is hardcoded). Reach verification compares the technician's REACHED GPS with
  // the customer's registered service-address coordinates.
  REACH_ALLOWED_RADIUS_M: z.coerce.number().int().positive().default(500),
  REACH_VERIFICATION_ENFORCED: booleanish.default('true'), // gate START WORK on a verified reach / override
  LOCATION_PING_MIN_INTERVAL_SEC: z.coerce.number().int().nonnegative().default(30),
  FEEDBACK_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(14),
  // Public base URL used to build the customer feedback link encoded in the QR.
  PUBLIC_APP_URL: z.string().default('http://localhost:3000'),

  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(15_000),
  JOBS_ENABLED: booleanish.default('true'),
  // Scheduled-sweep windows (operational, configurable).
  AMC_EXPIRY_WINDOW_DAYS: z.coerce.number().int().positive().default(30),
  RGP_OVERDUE_DAYS: z.coerce.number().int().positive().default(30),
  EXPIRY_SWEEP_INTERVAL_MS: z.coerce.number().int().positive().default(3_600_000), // hourly

  // File upload / attachment storage. Only the local-disk driver ships today;
  // the adapter boundary (lib/storage) is replaceable with S3-compatible object
  // storage later WITHOUT touching callers. No external provider is contacted.
  STORAGE_DRIVER: z.enum(['local']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('./var/uploads'),
  UPLOAD_MAX_BYTES: z.coerce.number().int().positive().default(10_485_760), // 10 MiB
  UPLOAD_ALLOWED_MIME: csv.default('image/jpeg,image/png,image/webp,application/pdf'),

  SEED_ADMIN_EMAIL: z.string().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('\n');
  // Intentionally throw before anything else boots. No secret values are printed.
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

if (parsed.data.SAP_MODE === 'live' && !parsed.data.SAP_BASE_URL) {
  throw new Error('SAP_MODE=live requires SAP_BASE_URL to be set.');
}

export const env = Object.freeze(parsed.data);
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
