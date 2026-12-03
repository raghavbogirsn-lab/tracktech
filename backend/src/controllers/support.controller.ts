import { NextFunction, Request, Response } from 'express';
import { supportService } from '../services/support.service';

export const supportController = {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const ticket = await supportService.createTicket({
        userId: req.user?.id,
        ...req.body,
      });
      res.status(201).json({ success: true, data: ticket });
    } catch (err) {
      next(err);
    }
  },

  async listMine(req: Request, res: Response, next: NextFunction) {
    try {
      const tickets = await supportService.listMyTickets(req.user!.id);
      res.json({ success: true, data: tickets });
    } catch (err) {
      next(err);
    }
  },
};
