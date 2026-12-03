import { Router } from 'express';
import { stationController } from '../controllers/station.controller';

const router = Router();

router.get('/search', stationController.search);
router.get('/:id', stationController.getDetails);
router.get('/:id/platforms', stationController.getPlatforms);
router.get('/:id/map', stationController.getMap);

export default router;
