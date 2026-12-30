/**
 * Process entry point: connect the database, start the HTTP listener, start
 * background jobs, and shut everything down gracefully on a signal so in-flight
 * requests finish and the DB pool closes cleanly.
 */
import { createApp } from './app.js';
import { config } from './config/index.js';
import { logger } from './lib/logger.js';
import { connectDatabase, disconnectDatabase } from './database/prismaClient.js';
import { startJobs, stopJobs } from './jobs/scheduler.js';

const log = logger.child({ module: 'server' });

async function main() {
  await connectDatabase();

  const app = createApp();
  const server = app.listen(config.port, () => {
    log.info({ port: config.port, env: config.env, base: config.apiBasePath }, 'SOMS backend listening');
  });

  if (config.jobs.enabled) startJobs();

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    log.info({ signal }, 'shutting down');

    stopJobs();
    server.close(async (err) => {
      if (err) log.error({ err }, 'error closing http server');
      try {
        await disconnectDatabase();
      } catch (e) {
        log.error({ err: e }, 'error disconnecting database');
      }
      process.exit(err ? 1 : 0);
    });

    // Hard stop if graceful close hangs.
    setTimeout(() => {
      log.error('forced shutdown after timeout');
      process.exit(1);
    }, 10_000).unref();
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => log.error({ err: reason }, 'unhandledRejection'));
  process.on('uncaughtException', (err) => {
    log.fatal({ err }, 'uncaughtException');
    shutdown('uncaughtException');
  });
}

main().catch((err) => {
  log.fatal({ err }, 'failed to start');
  process.exit(1);
});
