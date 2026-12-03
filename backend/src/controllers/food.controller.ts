import { NextFunction, Request, Response } from 'express';
import { foodService } from '../services/food.service';

export const foodController = {
  async listPartners(req: Request, res: Response, next: NextFunction) {
    try {
      const station = typeof req.query.station === 'string' ? req.query.station : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const data = await foodService.listPartners(station, search);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async placeOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await foodService.placeOrder(req.user!.id, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async myOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await foodService.listMyOrders(req.user!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await foodService.advanceDemoOrderStatus(req.user!.id, String(req.params.id), req.body.status);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
};
