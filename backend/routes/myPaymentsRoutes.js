import express from 'express';
import { getMyPayments, getMyPaymentSlip, hideMyPayment, clearMyPayments } from '../controllers/myPaymentsController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();
router.use(protect);

router.get('/', getMyPayments);
router.delete('/', clearMyPayments);
router.get('/:type/:id/slip', getMyPaymentSlip);
router.delete('/:type/:id', hideMyPayment);

export default router;
