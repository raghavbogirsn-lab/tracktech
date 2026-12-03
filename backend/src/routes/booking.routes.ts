import { Router } from 'express';
import { z } from 'zod';
import { bookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.get('/pnr/:pnr', bookingController.lookupPnr);

router.use(authenticate);

router.get('/', bookingController.listMine);
router.post(
  '/initiate',
  validateRequest({
    body: z.object({
      trainIdOrNumber: z.string().min(1),
      sourceCode: z.string().min(2).max(10),
      destinationCode: z.string().min(2).max(10),
      journeyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      travelClass: z.string().min(1).max(10),
      quota: z.string().optional(),
      idempotencyKey: z.string().optional(),
      passengers: z
        .array(
          z.object({
            name: z.string().min(2).max(80),
            age: z.number().int().min(1).max(120),
            gender: z.enum(['M', 'F', 'O']),
            berthPreference: z.string().optional(),
          })
        )
        .min(1)
        .max(6),
    }),
  }),
  bookingController.initiate
);
router.post('/:id/confirm-demo', bookingController.confirmDemo);
router.post('/:id/cancel', bookingController.cancel);
router.get('/:id', bookingController.getById);
router.get('/:id/status', bookingController.getById);

export default router;
