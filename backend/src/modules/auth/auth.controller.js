/**
 * Auth HTTP controllers. Thin: parse the (already-validated) request, call the
 * service, shape the response. No business logic, no direct Prisma access.
 *
 * The refresh token is returned in the JSON body (for non-browser clients) and
 * also set as an httpOnly, SameSite=strict cookie (for browsers). Either source
 * is accepted on refresh/logout.
 */
import { authService } from './auth.service.js';
import { sendSuccess, sendNoContent } from '../../lib/apiResponse.js';
import { auditContextFromRequest } from '../../lib/audit.js';
import { config } from '../../config/index.js';

const REFRESH_COOKIE = 'soms_rt';

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
}

function reqCtx(req) {
  return { ip: req.ip, userAgent: req.headers['user-agent'], requestId: req.res.locals.requestId };
}

function readRefreshToken(req) {
  return req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE] || null;
}

export const authController = {
  async login(req, res) {
    const { email, password } = req.body;
    const result = await authService.login(email, password, reqCtx(req));
    setRefreshCookie(res, result.refreshToken);
    sendSuccess(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      mustResetPwd: result.mustResetPwd,
      user: result.user,
      roles: result.roles,
      permissions: result.permissions,
    });
  },

  async refresh(req, res) {
    const token = readRefreshToken(req);
    const result = await authService.refresh(token, reqCtx(req));
    setRefreshCookie(res, result.refreshToken);
    sendSuccess(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      user: result.user,
    });
  },

  async logout(req, res) {
    const token = readRefreshToken(req);
    await authService.logout(token);
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
    sendNoContent(res);
  },

  async logoutAll(req, res) {
    await authService.logoutAll(req.user.id, auditContextFromRequest(req));
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
    sendNoContent(res);
  },

  async changePassword(req, res) {
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(req.user.id, currentPassword, newPassword, auditContextFromRequest(req));
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
    sendSuccess(res, { changed: true });
  },

  async forgotPassword(req, res) {
    const result = await authService.requestPasswordReset(req.body.email, reqCtx(req));
    // Always generic; include token only in non-prod (service decides).
    sendSuccess(res, {
      message: 'If the account exists, a reset link has been sent',
      ...(result.token ? { token: result.token } : {}),
    });
  },

  async resetPassword(req, res) {
    await authService.resetPassword(req.body.token, req.body.newPassword, reqCtx(req));
    sendSuccess(res, { reset: true });
  },

  async me(req, res) {
    const profile = await authService.me(req.user.id);
    sendSuccess(res, profile);
  },

  async sessions(req, res) {
    const sessions = await authService.listSessions(req.user.id);
    sendSuccess(res, { sessions });
  },
};

export default authController;
