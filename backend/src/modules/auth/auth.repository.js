/**
 * Auth data access: users (by credential lookup), refresh-token sessions,
 * password-reset / activation tokens, and the time-windowed failed-login count
 * used for lockout (sourced from the append-only audit log — there is no
 * separate login_attempts table by design).
 */
import { prisma } from '../../database/prismaClient.js';

export const SAFE_USER_SELECT = Object.freeze({
  id: true,
  email: true,
  username: true,
  fullName: true,
  phone: true,
  principalType: true,
  status: true,
  dealerId: true,
  homeBranchId: true,
  mustResetPwd: true,
  lastLoginAt: true,
  createdAt: true,
});

export const authRepository = {
  findByEmail(email, client = prisma) {
    return client.user.findFirst({ where: { email, deletedAt: null } });
  },

  findById(id, client = prisma) {
    return client.user.findFirst({ where: { id, deletedAt: null } });
  },

  touchLastLogin(id, client = prisma) {
    return client.user.update({ where: { id }, data: { lastLoginAt: new Date() } });
  },

  setPassword(id, passwordHash, { mustResetPwd = false, status } = {}, client = prisma) {
    return client.user.update({
      where: { id },
      data: { passwordHash, mustResetPwd, ...(status ? { status } : {}) },
    });
  },

  // --- Refresh-token sessions ------------------------------------------------
  createSession(data, client = prisma) {
    return client.refreshToken.create({ data });
  },

  findSessionByHash(tokenHash, client = prisma) {
    return client.refreshToken.findUnique({ where: { tokenHash } });
  },

  revokeSessionByHash(tokenHash, client = prisma) {
    return client.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  revokeAllSessions(userId, client = prisma) {
    return client.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  listActiveSessions(userId, client = prisma) {
    return client.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, userAgent: true, ip: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  // --- Reset / activation tokens --------------------------------------------
  createResetToken(data, client = prisma) {
    return client.passwordResetToken.create({ data });
  },

  findResetByHash(tokenHash, client = prisma) {
    return client.passwordResetToken.findUnique({ where: { tokenHash } });
  },

  markResetUsed(id, client = prisma) {
    return client.passwordResetToken.update({ where: { id }, data: { usedAt: new Date() } });
  },

  // --- Lockout (time-windowed failed logins from audit) ----------------------
  countRecentFailedLogins(email, since, client = prisma) {
    return client.auditLog.count({
      where: {
        action: 'auth.login.failed',
        createdAt: { gte: since },
        afterData: { path: ['email'], equals: email },
      },
    });
  },
};

export default authRepository;
