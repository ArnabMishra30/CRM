import { z } from 'zod';

export const loginSchema = {
  body: z.object({
    email: z.string().email().toLowerCase(),
    password: z.string().min(1, 'password is required').max(200),
  }),
};

export const refreshSchema = {
  // refreshToken may also arrive via httpOnly cookie; the controller falls back.
  body: z.object({ refreshToken: z.string().min(10).optional() }).optional().default({}),
};

export const logoutSchema = refreshSchema;

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(1).max(200),
  }),
};

export const forgotPasswordSchema = {
  body: z.object({ email: z.string().email().toLowerCase() }),
};

export const resetPasswordSchema = {
  body: z.object({
    token: z.string().min(10),
    newPassword: z.string().min(1).max(200),
  }),
};
