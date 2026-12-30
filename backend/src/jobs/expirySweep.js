/**
 * Expiry / overdue sweeps (scheduled, SYSTEM actor). Safe to run repeatedly:
 *
 *  - AMC: an ACTIVE contract past its endDate transitions to EXPIRED; one within
 *    the configurable window transitions to EXPIRING. Each transition appends an
 *    AmcStatusHistory row (so a later run sees the new status and does nothing)
 *    and emits a single in-app notification (dedupeKey) to the seller.
 *  - RGP: a DISPATCHED returnable gate pass older than the overdue window raises
 *    a one-time "overdue return" notification to its creator. The challan is NOT
 *    mutated (no status for "overdue"); idempotency is via the notification
 *    dedupeKey, so the alert fires exactly once per challan.
 *
 * Nothing here renews, pays, closes or double-applies; it only advances expiry
 * status and alerts. Snapshotted contract dates mean the outcome is deterministic.
 */
import { prisma } from '../database/prismaClient.js';
import { config } from '../config/index.js';
import { writeAudit } from '../lib/audit.js';
import { notifyUser } from '../events/notify.js';
import { logger } from '../lib/logger.js';

const log = logger.child({ module: 'expiry-sweep' });
const SYSTEM_ACTOR = { actorUserId: null, actorRole: 'SYSTEM' };
const DAY_MS = 86_400_000;

export async function runAmcExpirySweep({ limit = 500 } = {}) {
  const now = new Date();
  const windowEnd = new Date(now.getTime() + config.jobs.amcExpiryWindowDays * DAY_MS);
  let expired = 0;
  let expiring = 0;

  // EXPIRED: ACTIVE/EXPIRING contracts past end date.
  const past = await prisma.amcContract.findMany({
    where: { status: { in: ['ACTIVE', 'EXPIRING'] }, endDate: { lt: now } },
    take: limit,
    select: { id: true, contractNo: true, status: true, soldByUserId: true },
  });
  for (const c of past) {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.amcContract.update({ where: { id: c.id }, data: { status: 'EXPIRED' } });
        await tx.amcStatusHistory.create({ data: { amcContractId: c.id, fromStatus: c.status, toStatus: 'EXPIRED', note: 'Auto-expired (sweep)', changedByUserId: null } });
        await writeAudit(tx, { ...SYSTEM_ACTOR, action: 'amc.contract.expired', module: 'amc', entityType: 'AmcContract', entityId: c.id });
        await notifyUser(tx, { userId: c.soldByUserId, title: `AMC ${c.contractNo} expired`, category: 'AMC', entityType: 'AmcContract', entityId: c.id, dedupeKey: `amc-expired:${c.id}` });
      });
      expired += 1;
    } catch (err) {
      log.error({ contractId: c.id, err }, 'failed to expire AMC contract');
    }
  }

  // EXPIRING: ACTIVE contracts whose end date is within the window.
  const soon = await prisma.amcContract.findMany({
    where: { status: 'ACTIVE', endDate: { gte: now, lte: windowEnd } },
    take: limit,
    select: { id: true, contractNo: true, endDate: true, soldByUserId: true },
  });
  for (const c of soon) {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.amcContract.update({ where: { id: c.id }, data: { status: 'EXPIRING' } });
        await tx.amcStatusHistory.create({ data: { amcContractId: c.id, fromStatus: 'ACTIVE', toStatus: 'EXPIRING', note: 'Approaching expiry (sweep)', changedByUserId: null } });
        await writeAudit(tx, { ...SYSTEM_ACTOR, action: 'amc.contract.expiring', module: 'amc', entityType: 'AmcContract', entityId: c.id });
        await notifyUser(tx, { userId: c.soldByUserId, title: `AMC ${c.contractNo} is expiring soon`, body: `Expires on ${new Date(c.endDate).toISOString().slice(0, 10)}`, category: 'AMC', entityType: 'AmcContract', entityId: c.id, dedupeKey: `amc-expiring:${c.id}` });
      });
      expiring += 1;
    } catch (err) {
      log.error({ contractId: c.id, err }, 'failed to mark AMC contract expiring');
    }
  }

  return { expired, expiring };
}

export async function runRgpOverdueSweep({ limit = 500 } = {}) {
  const cutoff = new Date(Date.now() - config.jobs.rgpOverdueDays * DAY_MS);
  const overdue = await prisma.challan.findMany({
    where: { mode: 'RGP', status: 'DISPATCHED', settled: false, dispatchedAt: { lt: cutoff } },
    take: limit,
    select: { id: true, challanNo: true, createdByUserId: true, dispatchedAt: true },
  });
  let alerted = 0;
  for (const ch of overdue) {
    try {
      await prisma.$transaction(async (tx) => {
        const res = await notifyUser(tx, {
          userId: ch.createdByUserId,
          title: `RGP ${ch.challanNo} return is overdue`,
          body: `Dispatched ${new Date(ch.dispatchedAt).toISOString().slice(0, 10)}; items not yet returned.`,
          category: 'INVENTORY',
          entityType: 'Challan',
          entityId: ch.id,
          dedupeKey: `rgp-overdue:${ch.id}`,
        });
        if (res) await writeAudit(tx, { ...SYSTEM_ACTOR, action: 'challan.rgp.overdue', module: 'inventory', entityType: 'Challan', entityId: ch.id });
      });
      alerted += 1;
    } catch (err) {
      log.error({ challanId: ch.id, err }, 'failed to raise RGP overdue alert');
    }
  }
  return { scanned: overdue.length, alerted };
}

export async function runExpirySweeps() {
  const amc = await runAmcExpirySweep();
  const rgp = await runRgpOverdueSweep();
  return { ...amc, rgpAlerted: rgp.alerted };
}
