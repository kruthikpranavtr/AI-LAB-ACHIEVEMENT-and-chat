const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const {
  getVisitors,
  getVisitorById,
  createVisitor,
  updateVisitor,
  deleteVisitor,
} = require('../controllers/visitorController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');

// General rate limiter for visitor queries (150 requests per 15 minutes)
const visitorQueryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many visitor requests from this IP. Please try again after 15 minutes.',
  },
});

// Admin write limiter (60 actions per 15 minutes)
const adminActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

// Public Endpoints
router.get('/', visitorQueryLimiter, getVisitors);
router.get('/:id', visitorQueryLimiter, getVisitorById);

// Admin-Only Endpoints (Protected via JWT & Admin role verification)
router.post('/', adminActionLimiter, protect, requireAdmin, createVisitor);
router.put('/:id', adminActionLimiter, protect, requireAdmin, updateVisitor);
router.delete('/:id', adminActionLimiter, protect, requireAdmin, deleteVisitor);

module.exports = router;
