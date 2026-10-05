const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const {
  getAchievements,
  getAchievementById,
  createAchievement,
  updateAchievement,
  deleteAchievement,
} = require('../controllers/achievementController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');

// General rate limiter for achievement queries (150 requests per 15 minutes)
const achievementQueryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests for achievements from this IP. Please try again after 15 minutes.',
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
router.get('/', achievementQueryLimiter, getAchievements);
router.get('/:id', achievementQueryLimiter, getAchievementById);

// Admin-Only Endpoints (Protected via JWT & Admin role verification)
router.post('/', adminActionLimiter, protect, requireAdmin, createAchievement);
router.put('/:id', adminActionLimiter, protect, requireAdmin, updateAchievement);
router.delete('/:id', adminActionLimiter, protect, requireAdmin, deleteAchievement);

module.exports = router;
