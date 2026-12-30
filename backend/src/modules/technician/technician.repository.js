/**
 * Technician data access: technicians, skills (master + assignment), attendance,
 * performance signals.
 */
import { prisma } from '../../database/prismaClient.js';

export const technicianRepository = {
  create(data, client = prisma) {
    return client.technician.create({ data });
  },
  findById(id, client = prisma) {
    return client.technician.findUnique({
      where: { id },
      include: { technicianSkills: { include: { skill: true } }, user: { select: { id: true, fullName: true, email: true, status: true } } },
    });
  },
  update(id, data, client = prisma) {
    return client.technician.update({ where: { id }, data });
  },
  async list({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.technician.findMany({ where, skip, take, orderBy: { createdAt: 'desc' }, include: { user: { select: { fullName: true, email: true } } } }),
      client.technician.count({ where }),
    ]);
    return { rows, total };
  },

  // Skills
  createSkill(data, client = prisma) {
    return client.skill.create({ data });
  },
  listSkills(client = prisma) {
    return client.skill.findMany({ where: { isActive: true }, orderBy: { code: 'asc' } });
  },
  upsertTechnicianSkill(technicianId, skillId, level, client = prisma) {
    return client.technicianSkill.upsert({
      where: { technicianId_skillId: { technicianId, skillId } },
      create: { technicianId, skillId, level },
      update: { level },
    });
  },
  removeTechnicianSkill(technicianId, skillId, client = prisma) {
    return client.technicianSkill.deleteMany({ where: { technicianId, skillId } });
  },

  // Attendance
  upsertAttendance(technicianId, date, data, client = prisma) {
    return client.attendance.upsert({
      where: { technicianId_date: { technicianId, date } },
      create: { technicianId, date, ...data },
      update: data,
    });
  },
  listAttendance(where, client = prisma) {
    return client.attendance.findMany({ where, orderBy: { date: 'desc' } });
  },

  // Performance
  createSignal(data, client = prisma) {
    return client.technicianPerformanceSignal.create({ data });
  },
  sumRecentSignalWeight(technicianId, since, client = prisma) {
    return client.technicianPerformanceSignal.aggregate({ where: { technicianId, createdAt: { gte: since } }, _sum: { weight: true } });
  },
  async listSignals({ where, skip, take }, client = prisma) {
    const [rows, total] = await Promise.all([
      client.technicianPerformanceSignal.findMany({ where, skip, take, orderBy: { createdAt: 'desc' } }),
      client.technicianPerformanceSignal.count({ where }),
    ]);
    return { rows, total };
  },
};

export default technicianRepository;
