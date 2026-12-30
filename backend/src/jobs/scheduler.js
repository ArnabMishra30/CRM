/**
 * In-process job scheduler (no external broker, per the architecture).
 *
 * Runs two periodic tasks:
 *   - outbox drain: deliver pending integration/notification events.
 *   - SLA sweep: detect complaints that have breached their response/resolution
 *     SLA and record the breach (+ raise an escalation). Snapshotted SLA on the
 *     complaint means the policy in force at logging time is what's enforced.
 *
 * Each task is guarded against overlapping runs. A multi-instance deployment
 * would elect a single runner (ops concern); the tasks themselves are
 * idempotent so an accidental double-run does not double-apply.
 */
import { config } from '../config/index.js';
import { logger } from '../lib/logger.js';
import { drainOutbox } from '../events/outbox.js';
import { runSlaSweep } from '../modules/complaint/complaint.jobs.js';
import { runExpirySweeps } from './expirySweep.js';

const log = logger.child({ module: 'scheduler' });

const timers = [];
const running = new Set();

function scheduleTask(name, intervalMs, task) {
  const tick = async () => {
    if (running.has(name)) return; // prevent overlap
    running.add(name);
    try {
      const result = await task();
      if (result && (result.dispatched || result.failed || result.breached || result.expired || result.expiring || result.rgpAlerted)) {
        log.info({ task: name, result }, 'job completed with activity');
      }
    } catch (err) {
      log.error({ task: name, err }, 'job failed');
    } finally {
      running.delete(name);
    }
  };
  const t = setInterval(tick, intervalMs);
  t.unref();
  timers.push(t);
}

export function startJobs() {
  log.info('starting background jobs');
  scheduleTask('outbox-drain', config.jobs.outboxPollIntervalMs, () => drainOutbox({ batchSize: 25 }));
  scheduleTask('sla-sweep', 60_000, () => runSlaSweep());
  scheduleTask('expiry-sweep', config.jobs.expirySweepIntervalMs, () => runExpirySweeps());
}

export function stopJobs() {
  for (const t of timers) clearInterval(t);
  timers.length = 0;
  log.info('background jobs stopped');
}
