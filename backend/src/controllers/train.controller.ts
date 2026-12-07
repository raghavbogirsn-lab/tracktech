import { NextFunction, Request, Response } from 'express';
import { trainService } from '../services/train.service';
import { realtimeHub } from '../services/realtime.hub';

export const trainController = {
  async search(req: Request, res: Response, next: NextFunction) {
    try {
      const results = await trainService.searchTrains(req.query as Record<string, string>);
      res.json({ success: true, data: results });
    } catch (err) {
      next(err);
    }
  },

  async getDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const train = await trainService.findTrainByIdOrNumber(String(req.params.id));
      res.json({ success: true, data: train });
    } catch (err) {
      next(err);
    }
  },

  async getSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const train = await trainService.findTrainByIdOrNumber(String(req.params.id));
      res.json({
        success: true,
        data: {
          trainNumber: train.trainNumber,
          name: train.name,
          runningDays: train.runningDays,
          schedules: train.schedules,
          route: train.routes,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async getLive(req: Request, res: Response, next: NextFunction) {
    try {
      const date = typeof req.query.date === 'string' ? req.query.date : undefined;
      const liveData = await trainService.getLiveTracking(String(req.params.id), date);
      res.json({ success: true, data: liveData });
    } catch (err) {
      next(err);
    }
  },

  async streamLive(req: Request, res: Response, next: NextFunction) {
    try {
      const id = String(req.params.id);
      const initial = await trainService.getLiveTracking(id);
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      if (!process.env.VERCEL) {
        res.setHeader('Connection', 'keep-alive');
      }
      res.flushHeaders?.();

      const payload = JSON.stringify({
        event: 'TRAIN_LIVE_UPDATE',
        trainNumber: initial.train.trainNumber,
        data: initial,
      });

      if (process.env.VERCEL) {
        // Serverless functions cannot hold open infinite sockets; guide EventSource to cleanly re-poll every 10s.
        res.write(`retry: 10000\nevent: TRAIN_LIVE_UPDATE\ndata: ${payload}\n\n`);
        res.end();
        return;
      }

      const clientId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      realtimeHub.registerSseClient(clientId, res, { trainNumber: initial.train.trainNumber });
      res.write(`event: TRAIN_LIVE_UPDATE\ndata: ${payload}\n\n`);
    } catch (err) {
      next(err);
    }
  },

  async getCoachPosition(req: Request, res: Response, next: NextFunction) {
    try {
      const stationCode = typeof req.query.station === 'string' ? req.query.station : undefined;
      const coach = typeof req.query.coach === 'string' ? req.query.coach : undefined;
      const result = await trainService.getCoachPosition(String(req.params.id), stationCode, coach);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  },
};
