/**
 * Application configuration, grouped by concern.
 *
 * Nothing in the app reads process.env directly except config/env.js. Modules
 * import the grouped objects below so configuration is discoverable and typed
 * through one surface. Values are validated in env.js and frozen here.
 */
import { env, isProd, isTest } from './env.js';

export const config = Object.freeze({
  env: env.NODE_ENV,
  isProd,
  isTest,
  port: env.PORT,
  apiBasePath: '/api/v1',

  cors: Object.freeze({
    origins: env.CORS_ORIGINS,
  }),

  jwt: Object.freeze({
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTtl: env.JWT_ACCESS_TTL,
    refreshTtl: env.JWT_REFRESH_TTL,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  }),

  password: Object.freeze({
    minLength: env.PASSWORD_MIN_LENGTH,
    maxAttempts: env.LOGIN_MAX_ATTEMPTS,
    lockMinutes: env.LOGIN_LOCK_MINUTES,
  }),

  otp: Object.freeze({
    length: env.OTP_LENGTH,
    ttlMinutes: env.OTP_TTL_MINUTES,
    maxAttempts: env.OTP_MAX_ATTEMPTS,
    resendCooldownSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
  }),

  rateLimit: Object.freeze({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    authMax: env.AUTH_RATE_LIMIT_MAX,
  }),

  log: Object.freeze({
    level: env.LOG_LEVEL,
    pretty: env.LOG_PRETTY,
  }),

  sap: Object.freeze({
    mode: env.SAP_MODE,
    baseUrl: env.SAP_BASE_URL,
    clientId: env.SAP_CLIENT_ID,
    clientSecret: env.SAP_CLIENT_SECRET,
  }),

  integrations: Object.freeze({
    sms: Object.freeze({ provider: env.SMS_PROVIDER, apiKey: env.SMS_API_KEY, senderId: env.SMS_SENDER_ID }),
    email: Object.freeze({ provider: env.EMAIL_PROVIDER, smtpUrl: env.EMAIL_SMTP_URL, from: env.EMAIL_FROM }),
    whatsapp: Object.freeze({ provider: env.WHATSAPP_PROVIDER, apiKey: env.WHATSAPP_API_KEY }),
    ivr: Object.freeze({ provider: env.IVR_PROVIDER, apiKey: env.IVR_API_KEY }),
    payment: Object.freeze({ provider: env.PAYMENT_PROVIDER, keyId: env.PAYMENT_KEY_ID, keySecret: env.PAYMENT_KEY_SECRET }),
    esign: Object.freeze({ provider: env.ESIGN_PROVIDER, apiKey: env.ESIGN_API_KEY }),
  }),

  jobs: Object.freeze({
    enabled: env.JOBS_ENABLED,
    outboxPollIntervalMs: env.OUTBOX_POLL_INTERVAL_MS,
    expirySweepIntervalMs: env.EXPIRY_SWEEP_INTERVAL_MS,
    amcExpiryWindowDays: env.AMC_EXPIRY_WINDOW_DAYS,
    rgpOverdueDays: env.RGP_OVERDUE_DAYS,
  }),

  storage: Object.freeze({
    driver: env.STORAGE_DRIVER,
    localDir: env.STORAGE_LOCAL_DIR,
    maxBytes: env.UPLOAD_MAX_BYTES,
    allowedMime: env.UPLOAD_ALLOWED_MIME,
  }),

  fieldService: Object.freeze({
    reachAllowedRadiusM: env.REACH_ALLOWED_RADIUS_M,
    reachVerificationEnforced: env.REACH_VERIFICATION_ENFORCED,
    locationPingMinIntervalSec: env.LOCATION_PING_MIN_INTERVAL_SEC,
    feedbackTokenTtlDays: env.FEEDBACK_TOKEN_TTL_DAYS,
    publicAppUrl: env.PUBLIC_APP_URL,
  }),

  seed: Object.freeze({
    adminEmail: env.SEED_ADMIN_EMAIL,
    adminPassword: env.SEED_ADMIN_PASSWORD,
  }),
});

export default config;
