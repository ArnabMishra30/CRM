/**
 * Notification reads/acks. Every operation is scoped to the authenticated user's
 * OWN rows — a user can never read or mutate someone else's notifications. The
 * in-app channel is the only one actually delivered today; SMS/email remain
 * unconnected stubs (see integrations), so this surface lists what the server
 * really wrote, nothing fabricated.
 */
import { prisma } from '../../database/prismaClient.js';
import { NotFoundError } from '../../lib/errors.js';

export const notificationService = {
  async list(userId, { status, page, pageSize }) {
    const where = { userId };
    if (status) where.status = status;
    const [rows, total] = await Promise.all([
      prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.notification.count({ where }),
    ]);
    return { rows, total, page, pageSize };
  },

  async unreadCount(userId) {
    return prisma.notification.count({ where: { userId, readAt: null } });
  },

  async markRead(userId, id) {
    const res = await prisma.notification.updateMany({
      where: { id, userId }, // ownership guard baked into the where
      data: { status: 'READ', readAt: new Date() },
    });
    if (res.count === 0) throw new NotFoundError('Notification');
    return prisma.notification.findUnique({ where: { id } });
  },

  async markAllRead(userId) {
    const res = await prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { status: 'READ', readAt: new Date() },
    });
    return { updated: res.count };
  },
};

export default notificationService;
