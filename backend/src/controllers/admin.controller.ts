import { NextFunction, Request, Response } from 'express';
import { adminService } from '../services/admin.service';

export const adminController = {
  async dashboard(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.getDashboardOverview();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listTrains(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.listTrains();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createTrain(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.createTrain(req.user!.id, req.body, req.ip);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateTrain(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.updateTrain(req.user!.id, String(req.params.id), req.body, req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async upsertRoute(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.upsertRouteStop(req.user!.id, String(req.params.id), req.body, req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listStations(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.listStations();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async createStation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.createStation(req.user!.id, req.body, req.ip);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateStation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.updateStation(req.user!.id, String(req.params.id), req.body, req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async upsertPlatform(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.upsertPlatform(req.user!.id, String(req.params.id), req.body, req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async publishPlatformChange(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.publishPlatformChange(req.user!.id, req.body, req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateCoachFormation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.updateCoachFormation(req.user!.id, String(req.params.id), req.body, req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async publishNotification(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.publishNotification(req.user!.id, req.body, req.ip);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listUsers(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.listUsers();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateUserStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.updateUserStatus(req.user!.id, String(req.params.id), req.body.status, req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async listTickets(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.listSupportTickets();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateTicket(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.updateSupportTicket(req.user!.id, String(req.params.id), req.body, req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async integrationsAndLogs(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.listIntegrationsAndLogs();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async foodPartners(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.listFoodPartnersAdmin();
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async toggleFoodPartner(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await adminService.toggleFoodPartner(req.user!.id, String(req.params.id), Boolean(req.body.isActive), req.ip);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
