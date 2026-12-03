import { Router } from 'express';
import { z } from 'zod';
import { authController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.post(
  '/register',
  validateRequest({
    body: z.object({
      email: z.string().email(),
      phone: z.string().min(8).max(20).optional(),
      password: z.string().min(8, 'Password must be at least 8 characters'),
      fullName: z.string().min(2).max(100),
      homeStationCode: z.string().min(2).max(10).optional(),
    }),
  }),
  authController.register
);

router.post(
  '/login',
  validateRequest({
    body: z.object({
      email: z.string().email(),
      password: z.string().min(1),
    }),
  }),
  authController.login
);

router.post('/logout', authController.logout);

router.post(
  '/request-otp',
  validateRequest({
    body: z.object({
      target: z.string().min(3),
      purpose: z.enum(['REGISTER', 'LOGIN', 'PASSWORD_RESET']),
    }),
  }),
  authController.requestOtp
);

router.post(
  '/verify-otp',
  validateRequest({
    body: z.object({
      target: z.string().min(3),
      purpose: z.enum(['REGISTER', 'LOGIN', 'PASSWORD_RESET']),
      otp: z.string().length(6),
    }),
  }),
  authController.verifyOtp
);

router.post(
  '/forgot-password',
  validateRequest({
    body: z.object({
      email: z.string().email(),
      otp: z.string().length(6),
      newPassword: z.string().min(8),
    }),
  }),
  authController.forgotPassword
);

router.get('/me', authenticate, authController.me);

export default router;
