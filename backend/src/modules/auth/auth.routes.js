/**
 * Auth routes. Login / refresh / reset are rate-limited (authLimiter) to blunt
 * brute force. Authenticated endpoints sit behind `authenticate`.
 */
import { Router } from 'express';
import { authController } from './auth.controller.js';
import {
  loginSchema,
  refreshSchema,
  logoutSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from './auth.validators.js';
import { validate } from '../../middlewares/validate.js';
import { authenticate } from '../../middlewares/authenticate.js';
import { authLimiter } from '../../middlewares/rateLimit.js';
import { asyncHandler } from '../../lib/asyncHandler.js';

export const authRouter = Router();

authRouter.post('/login', authLimiter, validate(loginSchema), asyncHandler(authController.login));
authRouter.post('/refresh', authLimiter, validate(refreshSchema), asyncHandler(authController.refresh));
authRouter.post('/logout', validate(logoutSchema), asyncHandler(authController.logout));
authRouter.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), asyncHandler(authController.forgotPassword));
authRouter.post('/reset-password', authLimiter, validate(resetPasswordSchema), asyncHandler(authController.resetPassword));

// Authenticated
authRouter.get('/me', authenticate, asyncHandler(authController.me));
authRouter.get('/sessions', authenticate, asyncHandler(authController.sessions));
authRouter.post('/logout-all', authenticate, asyncHandler(authController.logoutAll));
authRouter.post('/change-password', authenticate, validate(changePasswordSchema), asyncHandler(authController.changePassword));

export default authRouter;
