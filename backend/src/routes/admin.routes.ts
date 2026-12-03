import { Router } from 'express';
import { z } from 'zod';
import { adminController } from '../controllers/admin.controller';
import { authenticate, requireRole } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.use(authenticate, requireRole('ADMIN', 'SUPER_ADMIN'));

router.get('/dashboard', adminController.dashboard);
router.get('/analytics', adminController.dashboard);

router.get('/trains', adminController.listTrains);
router.post(
  '/trains',
  validateRequest({
    body: z.object({
      trainNumber: z.string().min(4).max(10),
      name: z.string().min(3).max(120),
      category: z.string().min(2),
      sourceStationCode: z.string().min(2).max(10),
      destinationStationCode: z.string().min(2).max(10),
      totalDistanceKm: z.number().int().positive(),
      durationMinutes: z.number().int().positive(),
      availableClasses: z.string().min(2),
      departureTime: z.string().regex(/^\d{2}:\d{2}$/),
      arrivalTime: z.string().regex(/^\d{2}:\d{2}$/),
    }),
  }),
  adminController.createTrain
);
router.put('/trains/:id', adminController.updateTrain);
router.post('/trains/:id/routes', adminController.upsertRoute);
router.put('/trains/:id/coach-formation', adminController.updateCoachFormation);

router.get('/stations', adminController.listStations);
router.post(
  '/stations',
  validateRequest({
    body: z.object({
      code: z.string().min(2).max(10),
      name: z.string().min(2).max(120),
      city: z.string().min(2).max(80),
      state: z.string().min(2).max(80),
      zone: z.string().optional(),
      latitude: z.number(),
      longitude: z.number(),
      totalPlatforms: z.number().int().positive(),
      isJunction: z.boolean().optional(),
    }),
  }),
  adminController.createStation
);
router.put('/stations/:id', adminController.updateStation);
router.post('/stations/:id/platforms', adminController.upsertPlatform);
router.put('/stations/:id/platforms', adminController.upsertPlatform);

router.post(
  '/platform-changes',
  validateRequest({
    body: z.object({
      trainNumber: z.string().min(3),
      stationCode: z.string().min(2),
      newPlatform: z.string().min(1),
      reason: z.string().optional(),
    }),
  }),
  adminController.publishPlatformChange
);

router.post(
  '/notifications',
  validateRequest({
    body: z.object({
      title: z.string().min(3).max(140),
      message: z.string().min(5).max(1000),
      type: z.enum(['ANNOUNCEMENT', 'DELAY_ALERT', 'CANCELLATION', 'PLATFORM_CHANGE']),
      userId: z.string().optional(),
    }),
  }),
  adminController.publishNotification
);

router.get('/users', adminController.listUsers);
router.patch('/users/:id/status', adminController.updateUserStatus);
router.get('/support-tickets', adminController.listTickets);
router.patch('/support-tickets/:id', adminController.updateTicket);

router.get('/integrations', adminController.integrationsAndLogs);
router.get('/logs', adminController.integrationsAndLogs);

router.get('/food-partners', adminController.foodPartners);
router.patch('/food-partners/:id', adminController.toggleFoodPartner);

export default router;
