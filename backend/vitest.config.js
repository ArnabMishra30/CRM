import { defineConfig } from 'vitest/config';

/**
 * Isolated test configuration. Unit tests (tests/unit) run with no database.
 * Integration tests (tests/integration) self-skip unless TEST_DATABASE_URL is
 * set to a DISPOSABLE test database — they must NEVER point at production or any
 * existing customer database (the suite refuses to run data-destructive setup
 * otherwise).
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    testTimeout: 20000,
    env: {
      NODE_ENV: 'test',
      // Dummy values so modules that read config can be imported in unit tests.
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://user:pass@localhost:5432/soms_test?schema=public',
      JWT_ACCESS_SECRET: 'test_access_secret_please_change_1234567890',
      JWT_REFRESH_SECRET: 'test_refresh_secret_please_change_1234567890',
      JWT_ACCESS_TTL: '15m',
      JWT_REFRESH_TTL: '30d',
      LOG_LEVEL: 'error',
      // Deterministic policy for integration tests: rate limits high enough that
      // account LOCKOUT (not the rate limiter) is what the lockout test observes.
      RATE_LIMIT_MAX: '100000',
      AUTH_RATE_LIMIT_MAX: '100000',
      LOGIN_MAX_ATTEMPTS: '5',
      LOGIN_LOCK_MINUTES: '15',
      OTP_LENGTH: '6',
      OTP_TTL_MINUTES: '10',
      OTP_MAX_ATTEMPTS: '3',
      OTP_RESEND_COOLDOWN_SECONDS: '60',
    },
    // Integration tests share one PostgreSQL database; never run test files in
    // parallel against it. Unit tests are unaffected (no DB).
    fileParallelism: false,
  },
});
