import { NextFunction, Request, Response } from 'express';
import { passengerService } from '../services/passenger.service';
import { realtimeHub } from '../services/realtime.hub';

export const passengerController = {
  async overview(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.getDashboardOverview(req.user!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateProfile(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.updateProfile(req.user!.id, req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async addJourney(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.addJourney(req.user!.id, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async evaluateReminder(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.evaluateSmartReminder(req.user!.id, String(req.params.id), req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateNotificationPreferences(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.updateReminderPreferences(req.user!.id, req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateLocationPermission(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.updateLocationPermission(req.user!.id, req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.listNotifications(req.user!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async markNotificationRead(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.markNotificationRead(req.user!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async streamNotifications(req: Request, res: Response) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    const clientId = `user-${req.user!.id}-${Date.now()}`;
    realtimeHub.registerSseClient(clientId, res, { userId: req.user!.id });
    res.write(`event: CONNECTED\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  },

  async saveStation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.saveStation(req.user!.id, req.body.stationCode, req.body.label);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async deleteSavedStation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.deleteSavedStation(req.user!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async addSavedPassenger(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.addSavedPassenger(req.user!.id, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async deleteSavedPassenger(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await passengerService.deleteSavedPassenger(req.user!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
