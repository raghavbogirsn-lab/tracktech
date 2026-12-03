import { NextFunction, Request, Response } from 'express';
import { stationService } from '../services/station.service';

export const stationController = {
  async search(req: Request, res: Response, next: NextFunction) {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const stations = await stationService.searchStations(q);
      res.json({ success: true, data: stations });
    } catch (err) {
      next(err);
    }
  },

  async getDetails(req: Request, res: Response, next: NextFunction) {
    try {
      const station = await stationService.getStationDetails(String(req.params.id));
      res.json({ success: true, data: station });
    } catch (err) {
      next(err);
    }
  },

  async getPlatforms(req: Request, res: Response, next: NextFunction) {
    try {
      const station = await stationService.getStationDetails(String(req.params.id));
      res.json({ success: true, data: station.platforms });
    } catch (err) {
      next(err);
    }
  },

  async getMap(req: Request, res: Response, next: NextFunction) {
    try {
      const from = typeof req.query.from === 'string' ? req.query.from : undefined;
      const to = typeof req.query.to === 'string' ? req.query.to : undefined;
      const accessible = req.query.accessible === 'true';
      const nav = await stationService.getStationNavigation(String(req.params.id), from, to, accessible);
      res.json({ success: true, data: nav });
    } catch (err) {
      next(err);
    }
  },
};
