import { Router } from 'express';
import { z } from 'zod';
import { passengerController } from '../controllers/passenger.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validateRequest } from '../middleware/validate.middleware';

const router = Router();

router.use(authenticate);

router.get('/dashboard', passengerController.overview);
router.put(
  '/profile',
  validateRequest({
    body: z.object({
      fullName: z.string().min(2).max(100).optional(),
      phone: z.string().min(8).max(20).optional(),
      gender: z.string().optional(),
      preferredLanguage: z.string().optional(),
      accessibilityNeeds: z.string().optional(),
      homeStationCode: z.string().optional(),
      emergencyContact: z.string().optional(),
    }),
  }),
  passengerController.updateProfile
);

router.post(
  '/journeys',
  validateRequest({
    body: z.object({
      trainNumber: z.string().min(3),
      boardingStationCode: z.string().min(2),
      journeyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      coachNumber: z.string().optional(),
      seatNumber: z.string().optional(),
    }),
  }),
  passengerController.addJourney
);

router.post(
  '/journeys/:id/evaluate-reminder',
  validateRequest({
    body: z.object({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    }),
  }),
  passengerController.evaluateReminder
);

router.get('/notifications', passengerController.listNotifications);
router.get('/notifications/stream', passengerController.streamNotifications);
router.patch('/notifications/:id/read', passengerController.markNotificationRead);
router.post(
  '/notifications/preferences',
  validateRequest({
    body: z.object({
      enableInApp: z.boolean().optional(),
      enableWebPush: z.boolean().optional(),
      enableEmail: z.boolean().optional(),
      enableSms: z.boolean().optional(),
      platformChangeAlert: z.boolean().optional(),
      delayAlert: z.boolean().optional(),
      boardingReminder: z.boolean().optional(),
      reminderIntervals: z.array(z.number().int().positive()).optional(),
      quietHoursStart: z.string().nullable().optional(),
      quietHoursEnd: z.string().nullable().optional(),
    }),
  }),
  passengerController.updateNotificationPreferences
);

router.post(
  '/location-permission',
  validateRequest({
    body: z.object({
      permissionState: z.enum(['NOT_ASKED', 'GRANTED', 'DENIED', 'MANUAL_ONLY']),
      purposeAccepted: z.boolean(),
      manualCity: z.string().optional(),
      manualLatitude: z.number().optional(),
      manualLongitude: z.number().optional(),
      retentionDays: z.number().int().min(1).max(30).optional(),
    }),
  }),
  passengerController.updateLocationPermission
);

router.post(
  '/saved-stations',
  validateRequest({
    body: z.object({
      stationCode: z.string().min(2).max(10),
      label: z.string().max(40).optional(),
    }),
  }),
  passengerController.saveStation
);
router.delete('/saved-stations/:id', passengerController.deleteSavedStation);

router.post(
  '/saved-passengers',
  validateRequest({
    body: z.object({
      fullName: z.string().min(2).max(80),
      age: z.number().int().min(1).max(120),
      gender: z.enum(['M', 'F', 'O']),
      berthPreference: z.string().optional(),
    }),
  }),
  passengerController.addSavedPassenger
);
router.delete('/saved-passengers/:id', passengerController.deleteSavedPassenger);

export default router;
