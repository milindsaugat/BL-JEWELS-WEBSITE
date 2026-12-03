import express from 'express';
import {
  getFeaturedReviews,
  getAllReviews,
  getProductReviews,
  addReview,
  createDirectReview,
  updateReview,
  deleteReview,
} from '../controllers/reviewController.js';
import { protect, adminOnly, optionalAuth } from '../middleware/auth.js';

const router = express.Router();

// Specific routes first before wildcard :id / :productId
router.get('/featured', getFeaturedReviews);
router.get('/all', protect, adminOnly, getAllReviews);
router.get('/', getFeaturedReviews);

router.post('/', protect, adminOnly, createDirectReview);
router.put('/:id', protect, adminOnly, updateReview);
router.delete('/:id', protect, adminOnly, deleteReview);

router.get('/product/:productId', getProductReviews);
router.get('/:productId', getProductReviews);
router.post('/:productId', optionalAuth, addReview);

export default router;
