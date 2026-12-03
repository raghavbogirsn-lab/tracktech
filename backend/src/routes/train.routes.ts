import { Router } from 'express';
import { trainController } from '../controllers/train.controller';

const router = Router();

router.get('/search', trainController.search);
router.get('/:id', trainController.getDetails);
router.get('/:id/schedule', trainController.getSchedule);
router.get('/:id/route', trainController.getSchedule);
router.get('/:id/live', trainController.getLive);
router.get('/:id/location', trainController.getLive);
router.get('/:id/delay', trainController.getLive);
router.get('/:id/stream', trainController.streamLive);
router.get('/:id/coaches', trainController.getCoachPosition);
router.get('/:id/coach-position', trainController.getCoachPosition);

export default router;
