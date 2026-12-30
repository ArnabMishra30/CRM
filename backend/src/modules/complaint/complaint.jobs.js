/**
 * SLA sweep (scheduled). Finds complaints whose snapshotted SLA deadline has
 * passed while still open, marks them breached, and auto-raises an SLA
 * escalation (idempotent: skips complaints that already have an open one).
 *
 * Runs as the SYSTEM actor (no user). Because the SLA deadlines were snapshotted
 * onto the complaint at validation time, a later policy edit never changes which
 * complaints breach here.
 */
import { prisma } from '../../database/prismaClient.js';
import { complaintRepository } from './complaint.repository.js';
import { nextCode } from '../../lib/numbering.js';
import { writeAudit } from '../../lib/audit.js';
import { logger } from '../../lib/logger.js';

const log = logger.child({ module: 'sla-sweep' });
const SYSTEM_ACTOR = { actorUserId: null, actorRole: 'SYSTEM' };

export async function runSlaSweep({ limit = 100 } = {}) {
  const now = new Date();
  const candidates = await complaintRepository.findSlaBreachCandidates(now, limit);
  let breached = 0;

  for (const c of candidates) {
    try {
      await prisma.$transaction(async (tx) => {
        await complaintRepository.update(c.id, { slaBreached: true }, tx);
        const open = await complaintRepository.findOpenEscalationForComplaint(c.id, tx);
        if (!open) {
          const escalationNo = await nextCode(tx, 'ESCALATION', { defaultPrefix: 'ESC', defaultPattern: '{prefix}{yy}{mm}{seq:5}' });
          await complaintRepository.createEscalation(
            { escalationNo, complaintId: c.id, status: 'OPEN', type: 'SLA', source: 'SLA_SWEEP', remark: 'Auto-raised on SLA breach' },
            tx,
          );
        }
        await writeAudit(tx, {
          ...SYSTEM_ACTOR,
          action: 'complaint.sla.breach',
          module: 'complaint',
          entityType: 'Complaint',
          entityId: c.id,
          afterData: { slaResolutionDueAt: c.slaResolutionDueAt, slaResponseDueAt: c.slaResponseDueAt },
        });
      });
      breached += 1;
    } catch (err) {
      log.error({ complaintId: c.id, err }, 'failed to process SLA breach');
    }
  }

  return { scanned: candidates.length, breached };
}
