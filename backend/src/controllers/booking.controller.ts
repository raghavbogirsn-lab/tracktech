import { NextFunction, Request, Response } from 'express';
import { bookingService } from '../services/booking.service';

export const bookingController = {
  async lookupPnr(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await bookingService.lookupPnr(String(req.params.pnr));
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async initiate(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await bookingService.initiateBooking(req.user!.id, req.body);
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async confirmDemo(req: Request, res: Response, next: NextFunction) {
    try {
      const outcome = req.body.outcome === 'FAILED' ? 'FAILED' : 'CONFIRMED';
      const result = await bookingService.confirmDemoBooking(req.user!.id, String(req.params.id), outcome);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async listMine(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await bookingService.listUserBookings(req.user!.id);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await bookingService.getBookingById(req.user!.id, String(req.params.id));
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },

  async cancel(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await bookingService.cancelBooking(req.user!.id, String(req.params.id));
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
};
