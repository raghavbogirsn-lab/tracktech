import { Router } from 'express';
import { z } from 'zod';
import { supportController } from '../controllers/support.controller';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.post(
  '/tickets',
  optionalAuthenticate,
  validateRequest({
    body: z.object({
      email: z.string().email(),
      category: z.enum(['BOOKING', 'LIVE_TRACKING', 'COACH_POSITION', 'STATION_NAV', 'ACCOUNT', 'OTHER']),
      subject: z.string().min(4).max(140),
      description: z.string().min(10).max(2000),
    }),
  }),
  supportController.create
);

router.get('/tickets', authenticate, supportController.listMine);

export default router;
