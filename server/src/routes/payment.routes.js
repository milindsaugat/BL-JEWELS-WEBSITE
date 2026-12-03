import express from 'express';
import { createRazorpayOrder, verifyPayment, validateCoupon } from '../controllers/paymentController.js';
import { protect, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

router.post('/create-order', protect, createRazorpayOrder);
router.post('/verify', protect, verifyPayment);
router.post('/validate-coupon', optionalAuth, validateCoupon);

export default router;

