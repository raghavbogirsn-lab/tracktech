import { Router } from 'express';
import { z } from 'zod';
import { foodController } from '../controllers/food.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.get('/partners', foodController.listPartners);

router.use(authenticate);
router.get('/orders', foodController.myOrders);
router.post(
  '/orders',
  validateRequest({
    body: z.object({
      partnerId: z.string().min(1),
      trainNumber: z.string().min(3),
      coachNumber: z.string().min(1),
      seatNumber: z.string().min(1),
      deliveryStationCode: z.string().min(2).max(10),
      notes: z.string().max(250).optional(),
      items: z
        .array(
          z.object({
            menuItemId: z.string().min(1),
            quantity: z.number().int().min(1).max(20),
          })
        )
        .min(1),
    }),
  }),
  foodController.placeOrder
);
router.patch('/orders/:id/status', foodController.updateStatus);

export default router;
