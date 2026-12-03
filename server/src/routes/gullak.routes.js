import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  getGullakConfig,
  lookupGullakById,
  initInstallmentPayment,
  verifyInstallmentPayment,
  sendGullakEmailOtp,
  verifyGullakEmailOtp,
  initEnrollmentPayment,
  enrollGullakPlan,
  getMyGullakPlans,
  submitGullakKyc,
  redeemEarlyGullak,
  cancelMyGullakPlan,
  getAdminGullakOverview,
  getAdminGullakPlans,
  getAdminGullakPlanById,
  markAllGullakViewed,
  verifyAdminGullakKyc,
  updateAdminGullakDueDay,
  recordAdminGullakPayment,
  sendAdminGullakReminder,
  cancelAdminGullakPlan,
  deleteAdminGullakPlan,
  getAdminDeletedTraces,
  permanentDeleteTrace,
  updateAdminGullakConfig,
  triggerGullakCronSweep,
} from '../controllers/gullakController.js';
import { protect, adminOnly, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { success: false, message: 'Too many lookup requests. Please wait shortly.' },
});

const cronOrAdminAuth = (req, res, next) => {
  const cronSecret = process.env.CRON_SECRET;
  const headerSecret = req.headers['x-cron-secret'] || req.query.secret;
  if (cronSecret && headerSecret && headerSecret === cronSecret) {
    return next();
  }
  return protect(req, res, (err) => {
    if (err) return next(err);
    return adminOnly(req, res, next);
  });
};

// Public / Guest endpoints (Page CMS, Click to Pay lookup & payment)
router.get('/config', getGullakConfig);
router.get('/lookup/:gullakId', lookupLimiter, lookupGullakById);
router.post('/pay/init', optionalAuth, initInstallmentPayment);
router.post('/pay/verify', optionalAuth, verifyInstallmentPayment);
router.get('/cron/tick', cronOrAdminAuth, triggerGullakCronSweep);

// Customer & Guest Email-OTP Enrollment endpoints (No mobile OTP required)
router.post('/enroll/send-email-otp', lookupLimiter, sendGullakEmailOtp);
router.post('/enroll/verify-email-otp', lookupLimiter, verifyGullakEmailOtp);
router.post('/enroll/init-payment', optionalAuth, initEnrollmentPayment);
router.post('/enroll', optionalAuth, enrollGullakPlan);
router.get('/my', protect, getMyGullakPlans);
router.post('/my/:id/kyc', protect, submitGullakKyc);
router.post('/my/:id/redeem-early', protect, redeemEarlyGullak);
router.post('/my/:id/cancel', protect, cancelMyGullakPlan);

// Admin Shagun Gullak Management endpoints
router.get('/admin/overview', protect, adminOnly, getAdminGullakOverview);
router.get('/admin/plans', protect, adminOnly, getAdminGullakPlans);
router.post('/admin/plans/mark-all-viewed', protect, adminOnly, markAllGullakViewed);
router.get('/admin/plans/:id', protect, adminOnly, getAdminGullakPlanById);
router.patch('/admin/plans/:id/kyc', protect, adminOnly, verifyAdminGullakKyc);
router.patch('/admin/plans/:id/due-date', protect, adminOnly, updateAdminGullakDueDay);
router.post('/admin/plans/:id/record-payment', protect, adminOnly, recordAdminGullakPayment);
router.post('/admin/plans/:id/remind', protect, adminOnly, sendAdminGullakReminder);
router.post('/admin/plans/:id/cancel', protect, adminOnly, cancelAdminGullakPlan);
router.delete('/admin/plans/:id', protect, adminOnly, deleteAdminGullakPlan);
router.get('/admin/traces', protect, adminOnly, getAdminDeletedTraces);
router.delete('/admin/traces/:id', protect, adminOnly, permanentDeleteTrace);
router.put('/admin/config', protect, adminOnly, updateAdminGullakConfig);

export default router;
