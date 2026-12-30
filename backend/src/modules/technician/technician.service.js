/**
 * Technician service: technician records, capability skills, attendance, and
 * performance standing.
 *
 * Standing is RECOMPUTED from recent weighted performance signals against
 * operational thresholds. The thresholds are defaults here and are intended to
 * move to a BusinessPolicy row (a safe configurable boundary) rather than being
 * a customer-specific financial policy — see the note below.
 */
import { prisma } from '../../database/prismaClient.js';
import { technicianRepository } from './technician.repository.js';
import { writeAudit } from '../../lib/audit.js';
import { resolvePaging } from '../../lib/pagination.js';
import { assertInScope, buildScopeWhere } from '../../lib/scope.js';
import { NotFoundError, ConflictError } from '../../lib/errors.js';

// Operational standing thresholds over a rolling window. Not a customer financial
// policy; override via BusinessPolicy when that configuration surface is wired.
const STANDING_WINDOW_DAYS = 90;
const WATCH_THRESHOLD = 3;
const BLOCKED_THRESHOLD = 6;

function standingFor(weight) {
  if (weight >= BLOCKED_THRESHOLD) return 'BLOCKED';
  if (weight >= WATCH_THRESHOLD) return 'WATCH';
  return 'GOOD';
}

export const technicianService = {
  async create(actor, user, input) {
    assertInScope(user, { branchId: input.branchId ?? null }, { resource: 'branch' });
    try {
      return await prisma.$transaction(async (tx) => {
        const tech = await technicianRepository.create(
          { userId: input.userId, code: input.code ?? null, branchId: input.branchId ?? null, status: input.status ?? 'ACTIVE' },
          tx,
        );
        await writeAudit(tx, { ...actor, action: 'technician.create', module: 'technician', entityType: 'Technician', entityId: tech.id, afterData: { userId: input.userId } });
        return tech;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('This user is already a technician, or the code is taken');
      throw err;
    }
  },

  async getById(user, id) {
    const tech = await technicianRepository.findById(id);
    if (!tech) throw new NotFoundError('Technician');
    assertInScope(user, { branchId: tech.branchId }, { resource: 'technician' });
    return tech;
  },

  async list(user, query) {
    const paging = resolvePaging(query, ['createdAt', 'standing', 'status'], 'createdAt');
    const scopeWhere = buildScopeWhere(user, { branchField: 'branchId' });
    const where = { AND: [scopeWhere] };
    if (query.standing) where.AND.push({ standing: query.standing });
    if (query.branchId) where.AND.push({ branchId: query.branchId });
    const { rows, total } = await technicianRepository.list({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async update(actor, user, id, patch) {
    await this.getById(user, id);
    return prisma.$transaction(async (tx) => {
      const updated = await technicianRepository.update(id, patch, tx);
      await writeAudit(tx, { ...actor, action: 'technician.update', module: 'technician', entityType: 'Technician', entityId: id, afterData: patch });
      return updated;
    });
  },

  // --- Skills ----------------------------------------------------------------
  listSkills() {
    return technicianRepository.listSkills();
  },

  async createSkill(actor, _user, input) {
    try {
      return await prisma.$transaction(async (tx) => {
        const skill = await technicianRepository.createSkill(input, tx);
        await writeAudit(tx, { ...actor, action: 'technician.skill.create', module: 'technician', entityType: 'Skill', entityId: skill.id });
        return skill;
      });
    } catch (err) {
      if (err?.code === 'P2002') throw new ConflictError('Skill code already exists');
      throw err;
    }
  },

  async assignSkill(actor, user, technicianId, { skillId, level }) {
    await this.getById(user, technicianId);
    return prisma.$transaction(async (tx) => {
      const ts = await technicianRepository.upsertTechnicianSkill(technicianId, skillId, level ?? 'STANDARD', tx);
      await writeAudit(tx, { ...actor, action: 'technician.skill.assign', module: 'technician', entityType: 'TechnicianSkill', entityId: `${technicianId}:${skillId}`, afterData: { skillId, level: level ?? 'STANDARD' } });
      return ts;
    });
  },

  async removeSkill(actor, user, technicianId, skillId) {
    await this.getById(user, technicianId);
    return prisma.$transaction(async (tx) => {
      await technicianRepository.removeTechnicianSkill(technicianId, skillId, tx);
      await writeAudit(tx, { ...actor, action: 'technician.skill.remove', module: 'technician', entityType: 'TechnicianSkill', entityId: `${technicianId}:${skillId}` });
    });
  },

  // --- Attendance ------------------------------------------------------------
  async markAttendance(actor, user, technicianId, input) {
    await this.getById(user, technicianId);
    const date = new Date(input.date);
    date.setUTCHours(0, 0, 0, 0);
    return prisma.$transaction(async (tx) => {
      const row = await technicianRepository.upsertAttendance(
        technicianId,
        date,
        { status: input.status, checkInAt: input.checkInAt ?? null, checkOutAt: input.checkOutAt ?? null, markedByUserId: user.id, note: input.note ?? null },
        tx,
      );
      await writeAudit(tx, { ...actor, action: 'technician.attendance.mark', module: 'technician', entityType: 'Attendance', entityId: row.id, afterData: { date: input.date, status: input.status } });
      return row;
    });
  },

  async listAttendance(user, technicianId, { from, to }) {
    await this.getById(user, technicianId);
    const where = { technicianId };
    if (from || to) where.date = { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) };
    return technicianRepository.listAttendance(where);
  },

  // --- Performance -----------------------------------------------------------
  async listSignals(user, technicianId, query) {
    await this.getById(user, technicianId); // scope guard
    const paging = resolvePaging(query, ['createdAt', 'weight'], 'createdAt');
    const where = { technicianId };
    if (query.type) where.type = query.type;
    const { rows, total } = await technicianRepository.listSignals({ where, skip: paging.skip, take: paging.take });
    return { rows, total, page: paging.page, pageSize: paging.pageSize };
  },

  async recordSignal(actor, user, technicianId, input) {
    await this.getById(user, technicianId);
    return prisma.$transaction(async (tx) => {
      const signal = await technicianRepository.createSignal(
        { technicianId, type: input.type, weight: input.weight ?? 1, complaintId: input.complaintId ?? null, note: input.note ?? null, createdByUserId: user.id },
        tx,
      );
      // Recompute standing from the rolling window.
      const since = new Date(Date.now() - STANDING_WINDOW_DAYS * 86_400_000);
      const agg = await technicianRepository.sumRecentSignalWeight(technicianId, since, tx);
      const newStanding = standingFor(agg._sum.weight ?? 0);
      await technicianRepository.update(technicianId, { standing: newStanding }, tx);
      await writeAudit(tx, { ...actor, action: 'technician.signal.record', module: 'technician', entityType: 'Technician', entityId: technicianId, afterData: { type: input.type, standing: newStanding } });
      return { signal, standing: newStanding };
    });
  },
};

export default technicianService;
