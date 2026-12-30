/**
 * Prisma client singleton.
 *
 * One PrismaClient per process (a new client per request would exhaust the
 * connection pool). The generated client comes from the root schema
 * (../../prisma/schema.prisma) via `@prisma/client`. Query logging is wired to
 * the structured logger at debug level only, so SQL never spams production logs.
 *
 * Repositories import `prisma` from here; nothing else talks to the database
 * directly. Transactions use `prisma.$transaction(...)`.
 */
import { PrismaClient } from '@prisma/client';
import { logger } from '../lib/logger.js';
import { config } from '../config/index.js';

const log = logger.child({ module: 'prisma' });

export const prisma = new PrismaClient({
  log: [
    { level: 'warn', emit: 'event' },
    { level: 'error', emit: 'event' },
    ...(config.log.level === 'trace' || config.log.level === 'debug'
      ? [{ level: 'query', emit: 'event' }]
      : []),
  ],
});

prisma.$on('warn', (e) => log.warn({ prisma: e }, 'prisma warning'));
prisma.$on('error', (e) => log.error({ prisma: e }, 'prisma error'));
if (config.log.level === 'trace' || config.log.level === 'debug') {
  prisma.$on('query', (e) => log.debug({ durationMs: e.duration }, e.query));
}

export async function connectDatabase() {
  await prisma.$connect();
  log.info('database connected');
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
  log.info('database disconnected');
}

/** Lightweight liveness probe for the readiness endpoint. */
export async function pingDatabase() {
  await prisma.$queryRaw`SELECT 1`;
  return true;
}

export default prisma;
