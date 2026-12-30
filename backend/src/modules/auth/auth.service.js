/**
 * Auth service: the login lifecycle and credential management.
 *
 * Invariants enforced here:
 *   - Passwords are verified with constant-time scrypt; plaintext is never
 *     stored or logged.
 *   - Lockout: after LOGIN_MAX_ATTEMPTS failed logins within LOGIN_LOCK_MINUTES
 *     (counted from the append-only audit log, keyed on the submitted email),
 *     further attempts are rejected until the window passes. An admin LOCKED
 *     status is a separate, permanent gate.
 *   - Refresh tokens are single-use and ROTATED: refreshing revokes the
 *     presented token and issues a new pair. Reuse of a revoked token revokes
 *     the whole session family (theft detection) — here, the user's sessions.
 *   - Only a token HASH is stored server-side, so a DB leak cannot mint tokens.
 *   - Changing/resetting a password revokes all existing sessions.
 *   - Account enumeration is avoided: password-reset requests always report
 *     success regardless of whether the email exists.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { prisma } from '../../database/prismaClient.js';
import { authRepository, SAFE_USER_SELECT } from './auth.repository.js';
import { rbacService } from '../rbac/rbac.service.js';
import { hashPassword, verifyPassword, describePasswordWeakness } from '../../lib/password.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../lib/jwt.js';
import { writeAudit } from '../../lib/audit.js';
import { config } from '../../config/index.js';
import {
  UnauthenticatedError,
  ValidationError,
  NotFoundError,
  ErrorCodes,
} from '../../lib/errors.js';

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

function ttlToMs(ttl) {
  const m = /^(\d+)(ms|s|m|h|d)?$/.exec(ttl);
  if (!m) return 0;
  const n = Number(m[1]);
  const unit = m[2] || 'ms';
  return n * { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[unit];
}

function sanitize(user) {
  const out = {};
  for (const k of Object.keys(SAFE_USER_SELECT)) out[k] = user[k];
  return out;
}

async function issueSession(user, { ip, userAgent }, client = prisma) {
  const sid = randomUUID();
  const jti = randomUUID();
  const accessToken = signAccessToken({ sub: user.id, sid, principalType: user.principalType });
  const refreshToken = signRefreshToken({ sub: user.id, sid, jti });

  await authRepository.createSession(
    {
      userId: user.id,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + ttlToMs(config.jwt.refreshTtl)),
      userAgent: userAgent?.slice(0, 256) ?? null,
      ip: ip ?? null,
    },
    client,
  );

  return { accessToken, refreshToken, sessionId: sid };
}

export const authService = {
  async login(email, password, ctx = {}) {
    const auditBase = {
      module: 'auth',
      entityType: 'User',
      ip: ctx.ip ?? null,
      userAgent: ctx.userAgent ?? null,
      requestId: ctx.requestId ?? null,
    };

    const since = new Date(Date.now() - config.password.lockMinutes * 60_000);
    const recentFailures = await authRepository.countRecentFailedLogins(email, since);
    if (recentFailures >= config.password.maxAttempts) {
      await writeAudit(prisma, {
        ...auditBase,
        action: 'auth.login.blocked',
        outcome: 'DENIED',
        afterData: { email, reason: 'rate_locked' },
      });
      throw new UnauthenticatedError(
        'Account temporarily locked due to repeated failed logins; try again later',
        ErrorCodes.ACCOUNT_LOCKED,
      );
    }

    const user = await authRepository.findByEmail(email);
    const ok = user ? await verifyPassword(password, user.passwordHash) : false;

    if (!user || !ok) {
      // Same response whether the user exists or not (no enumeration).
      await writeAudit(prisma, {
        ...auditBase,
        action: 'auth.login.failed',
        outcome: 'DENIED',
        entityId: user?.id ?? null,
        afterData: { email },
      });
      throw new UnauthenticatedError('Invalid email or password', ErrorCodes.INVALID_CREDENTIALS);
    }

    if (user.status === 'LOCKED') {
      await writeAudit(prisma, { ...auditBase, action: 'auth.login.failed', outcome: 'DENIED', entityId: user.id, afterData: { email, reason: 'status_locked' } });
      throw new UnauthenticatedError('Account is locked; contact an administrator', ErrorCodes.ACCOUNT_LOCKED);
    }
    if (user.status === 'INACTIVE') {
      throw new UnauthenticatedError('Account is inactive', ErrorCodes.ACCOUNT_INACTIVE);
    }
    if (user.status === 'PENDING') {
      throw new UnauthenticatedError('Account not activated; set your password first', ErrorCodes.ACCOUNT_INACTIVE);
    }

    const result = await prisma.$transaction(async (tx) => {
      await authRepository.touchLastLogin(user.id, tx);
      const session = await issueSession(user, ctx, tx);
      await writeAudit(tx, {
        ...auditBase,
        action: 'auth.login.success',
        actorUserId: user.id,
        entityId: user.id,
      });
      return session;
    });

    const context = await rbacService.getAuthContext(user.id);
    return {
      ...result,
      mustResetPwd: user.mustResetPwd,
      user: sanitize(user),
      roles: context.roleKeys,
      permissions: [...context.permissions],
    };
  },

  async refresh(refreshToken, ctx = {}) {
    const payload = verifyRefreshToken(refreshToken); // throws on invalid/expired
    const stored = await authRepository.findSessionByHash(sha256(refreshToken));

    if (!stored || stored.userId !== payload.sub) {
      throw new UnauthenticatedError('Invalid refresh token', ErrorCodes.TOKEN_INVALID);
    }
    if (stored.revokedAt) {
      // Presented token was already rotated/revoked => possible theft. Revoke all.
      await authRepository.revokeAllSessions(stored.userId);
      await writeAudit(prisma, {
        module: 'auth',
        entityType: 'User',
        entityId: stored.userId,
        action: 'auth.refresh.reuse_detected',
        outcome: 'DENIED',
        ip: ctx.ip ?? null,
      });
      throw new UnauthenticatedError('Refresh token already used', ErrorCodes.TOKEN_INVALID);
    }
    if (stored.expiresAt <= new Date()) {
      throw new UnauthenticatedError('Refresh token expired', ErrorCodes.TOKEN_EXPIRED);
    }

    const user = await authRepository.findById(stored.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthenticatedError('Account is not active', ErrorCodes.ACCOUNT_INACTIVE);
    }

    return prisma.$transaction(async (tx) => {
      await authRepository.revokeSessionByHash(stored.tokenHash, tx); // rotate
      const session = await issueSession(user, ctx, tx);
      await writeAudit(tx, {
        module: 'auth',
        entityType: 'User',
        entityId: user.id,
        actorUserId: user.id,
        action: 'auth.refresh',
        ip: ctx.ip ?? null,
      });
      return { ...session, user: sanitize(user) };
    });
  },

  async logout(refreshToken) {
    if (!refreshToken) return;
    await authRepository.revokeSessionByHash(sha256(refreshToken));
  },

  async logoutAll(userId, actor) {
    await prisma.$transaction(async (tx) => {
      await authRepository.revokeAllSessions(userId, tx);
      await writeAudit(tx, { ...actor, action: 'auth.logout.all', module: 'auth', entityType: 'User', entityId: userId });
    });
  },

  listSessions(userId) {
    return authRepository.listActiveSessions(userId);
  },

  async changePassword(userId, currentPassword, newPassword, actor) {
    const user = await authRepository.findById(userId);
    if (!user) throw new NotFoundError('User');

    const ok = await verifyPassword(currentPassword, user.passwordHash);
    if (!ok) throw new UnauthenticatedError('Current password is incorrect', ErrorCodes.INVALID_CREDENTIALS);

    this_assertStrong(newPassword);
    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      await authRepository.setPassword(userId, passwordHash, { mustResetPwd: false }, tx);
      await authRepository.revokeAllSessions(userId, tx); // force re-login everywhere
      await writeAudit(tx, { ...actor, action: 'auth.password.change', module: 'auth', entityType: 'User', entityId: userId });
    });
  },

  /**
   * Request a reset/activation token. Always resolves successfully (no
   * enumeration). Returns the raw token only outside production so automated
   * tests and local flows can complete; in production it is delivered out of
   * band (notification/outbox) and never returned to the caller.
   */
  async requestPasswordReset(email, ctx = {}) {
    const user = await authRepository.findByEmail(email);
    if (!user) return { delivered: false };

    const raw = randomBytes(32).toString('hex');
    await prisma.$transaction(async (tx) => {
      await authRepository.createResetToken(
        {
          userId: user.id,
          tokenHash: sha256(raw),
          expiresAt: new Date(Date.now() + 60 * 60_000), // 1h
        },
        tx,
      );
      await writeAudit(tx, {
        module: 'auth',
        entityType: 'User',
        entityId: user.id,
        action: 'auth.password.reset_requested',
        ip: ctx.ip ?? null,
      });
    });

    return { delivered: true, token: config.isProd ? undefined : raw };
  },

  async resetPassword(rawToken, newPassword, ctx = {}) {
    const record = await authRepository.findResetByHash(sha256(rawToken));
    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new UnauthenticatedError('Invalid or expired reset token', ErrorCodes.TOKEN_INVALID);
    }
    this_assertStrong(newPassword);
    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction(async (tx) => {
      // A PENDING user completing a reset is thereby activated.
      await authRepository.setPassword(record.userId, passwordHash, { mustResetPwd: false, status: 'ACTIVE' }, tx);
      await authRepository.markResetUsed(record.id, tx);
      await authRepository.revokeAllSessions(record.userId, tx);
      await writeAudit(tx, {
        module: 'auth',
        entityType: 'User',
        entityId: record.userId,
        action: 'auth.password.reset',
        ip: ctx.ip ?? null,
      });
    });
  },

  async me(userId) {
    const user = await authRepository.findById(userId);
    if (!user) throw new NotFoundError('User');
    const ctx = await rbacService.getAuthContext(userId);
    return {
      user: sanitize(user),
      roles: ctx.roleKeys,
      permissions: [...ctx.permissions],
      scopes: {
        global: ctx.scopes.global,
        self: ctx.scopes.self,
        branchIds: [...ctx.scopes.branchIds],
        dealerIds: [...ctx.scopes.dealerIds],
        refIds: [...ctx.scopes.refIds],
      },
    };
  },
};

function this_assertStrong(password) {
  const problems = describePasswordWeakness(password, config.password.minLength);
  if (problems.length) throw new ValidationError('Password does not meet the policy', { problems });
}

export default authService;
