import express from 'express';
import {
  getActiveOffers,
  getOffers,
  createOffer,
  updateOffer,
  deleteOffer,
} from '../controllers/offerController.js';

import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

// Storefront public active offers
router.get('/active', getActiveOffers);

// Executive Admin CMS routes
router.get('/', protect, adminOnly, getOffers);
router.post('/', protect, adminOnly, createOffer);
router.put('/:id', protect, adminOnly, updateOffer);
router.delete('/:id', protect, adminOnly, deleteOffer);

export default router;

