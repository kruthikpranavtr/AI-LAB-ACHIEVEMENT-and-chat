const escapeRegex = require('../utils/escapeRegex');
const mongoose = require('mongoose');
const Achievement = require('../models/Achievement');

/**
 * Helper to find an achievement by either custom string id (e.g. 'ach-2026-01', 'a3')
 * or MongoDB _id
 */
const findAchievementByIdentifier = async (idParam) => {
  if (!idParam) return null;

  // 1. Try finding by custom string ID
  const achievement = await Achievement.findOne({ id: idParam });
  if (achievement) return achievement;

  // 2. Try finding by MongoDB _id if valid ObjectId
  if (mongoose.isValidObjectId(idParam)) {
    return await Achievement.findById(idParam);
  }

  return null;
};

/**
 * @desc    Get all achievements with filtering, search, sorting & pagination
 * @route   GET /api/v1/achievements
 * @access  Public
 */
const getAchievements = async (req, res) => {
  try {
    const {
      search,
      category,
      year,
      featured,
      sort,
      page = 1,
      limit = 12,
    } = req.query;

    const query = {};

    // 1. Category Filter (case-insensitive, ignore "all")
    if (category && category.toLowerCase() !== 'all') {
      query.category = { $regex: new RegExp(`^${escapeRegex(category).trim()}$`, 'i') };
    }

    // 2. Year Filter (ignore "all")
    if (year && year.toLowerCase() !== 'all') {
      const yearNum = parseInt(year, 10);
      if (!isNaN(yearNum)) {
        query.year = yearNum;
      }
    }

    // 3. Featured Filter
    if (featured !== undefined && featured !== '') {
      query.featured = featured === 'true' || featured === true;
    }

    // 4. Search Filter (searches: title, category, summary, description, recipient, metric)
    if (search && search.trim()) {
      const s = search.trim();
      const searchRegex = new RegExp(escapeRegex(s), 'i');
      query.$or = [
        { title: searchRegex },
        { category: searchRegex },
        { summary: searchRegex },
        { description: searchRegex },
        { recipient: searchRegex },
        { metric: searchRegex },
      ];
    }

    // 5. Sorting Options
    let sortOption = { year: -1, date: -1, createdAt: -1, id: 1 };
    if (sort) {
      switch (sort.toLowerCase()) {
        case 'newest':
          sortOption = { year: -1, date: -1, createdAt: -1 };
          break;
        case 'oldest':
          sortOption = { year: 1, date: 1, createdAt: 1 };
          break;
        case 'title':
        case 'alpha-asc':
          sortOption = { title: 1 };
          break;
        case 'title-desc':
        case 'alpha-desc':
          sortOption = { title: -1 };
          break;
        case 'featured':
          sortOption = { featured: -1, year: -1, date: -1 };
          break;
        default:
          sortOption = { year: -1, date: -1, createdAt: -1 };
      }
    }

    // 6. Pagination Setup (Sensible maximum limit capped at 100)
    const MAX_LIMIT = 100;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum =
      limit === 'all' || parseInt(limit, 10) === 0
        ? 0
        : Math.min(MAX_LIMIT, Math.max(1, parseInt(limit, 10) || 12));

    const total = await Achievement.countDocuments(query);
    const pages = limitNum === 0 ? 1 : Math.ceil(total / limitNum) || 1;

    let queryExec = Achievement.find(query).sort(sortOption);
    if (limitNum > 0) {
      queryExec = queryExec.skip((pageNum - 1) * limitNum).limit(limitNum);
    }

    const achievements = await queryExec;

    return res.status(200).json({
      success: true,
      data: {
        achievements,
        pagination: {
          page: pageNum,
          limit: limitNum === 0 ? total : limitNum,
          total,
          pages,
        },
      },
    });
  } catch (error) {
    console.error('[Achievement Controller - getAchievements Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve achievements. Please try again later.',
    });
  }
};

/**
 * @desc    Get a single achievement by id or _id
 * @route   GET /api/v1/achievements/:id
 * @access  Public
 */
const getAchievementById = async (req, res) => {
  try {
    const { id } = req.params;
    const achievement = await findAchievementByIdentifier(id);

    if (!achievement) {
      return res.status(404).json({
        success: false,
        message: `Achievement not found with identifier: ${id}`,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        achievement,
      },
    });
  } catch (error) {
    console.error('[Achievement Controller - getAchievementById Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve achievement details.',
    });
  }
};

/**
 * @desc    Create a new achievement (Admin Only)
 * @route   POST /api/v1/achievements
 * @access  Private/Admin
 */
const createAchievement = async (req, res) => {
  try {
    const {
      id,
      title,
      category,
      date,
      year,
      image,
      summary,
      description,
      recipient,
      metric,
      proofUrl,
      featured,
    } = req.body;

    // Validation of required fields
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Achievement title is required.' });
    }
    if (!category || !category.trim()) {
      return res.status(400).json({ success: false, message: 'Achievement category is required.' });
    }
    if (year === undefined || year === null || isNaN(parseInt(year, 10))) {
      return res.status(400).json({ success: false, message: 'Valid achievement year is required.' });
    }
    if (!summary || !summary.trim()) {
      return res.status(400).json({ success: false, message: 'Achievement summary is required.' });
    }

    // Determine or generate unique ID
    let finalId = id ? String(id).trim() : '';
    if (!finalId) {
      const yearVal = parseInt(year, 10);
      const count = await Achievement.countDocuments({ year: yearVal });
      finalId = `ach-${yearVal}-${String(count + 1).padStart(2, '0')}`;
      // Ensure generated ID is strictly unique
      const exists = await Achievement.findOne({ id: finalId });
      if (exists) {
        finalId = `ach-${yearVal}-${Date.now().toString().slice(-4)}`;
      }
    } else {
      const exists = await Achievement.findOne({ id: finalId });
      if (exists) {
        return res.status(400).json({
          success: false,
          message: `An achievement with ID '${finalId}' already exists.`,
        });
      }
    }

    const newAchievement = await Achievement.create({
      id: finalId,
      title: title.trim(),
      category: category.trim(),
      date: date ? String(date).trim() : new Date().toISOString().split('T')[0],
      year: parseInt(year, 10),
      image: image ? String(image).trim() : '',
      summary: summary.trim(),
      description: description ? String(description).trim() : '',
      recipient: recipient ? String(recipient).trim() : '',
      metric: metric ? String(metric).trim() : '',
      proofUrl: proofUrl ? String(proofUrl).trim() : '',
      featured: Boolean(featured),
    });

    return res.status(201).json({
      success: true,
      message: 'Achievement created successfully',
      data: {
        achievement: newAchievement,
      },
    });
  } catch (error) {
    console.error('[Achievement Controller - createAchievement Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create achievement.',
    });
  }
};

/**
 * @desc    Update an existing achievement (Admin Only)
 * @route   PUT /api/v1/achievements/:id
 * @access  Private/Admin
 */
const updateAchievement = async (req, res) => {
  try {
    const { id } = req.params;
    const achievement = await findAchievementByIdentifier(id);

    if (!achievement) {
      return res.status(404).json({
        success: false,
        message: `Achievement not found with identifier: ${id}`,
      });
    }

    // Whitelist updatable fields to prevent arbitrary injections
    const allowedFields = [
      'title',
      'category',
      'date',
      'year',
      'image',
      'summary',
      'description',
      'recipient',
      'metric',
      'proofUrl',
      'featured',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === 'year') {
          achievement[field] = parseInt(req.body[field], 10);
        } else if (field === 'featured') {
          achievement[field] = Boolean(req.body[field]);
        } else {
          achievement[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
        }
      }
    });

    const updated = await achievement.save();

    return res.status(200).json({
      success: true,
      message: 'Achievement updated successfully',
      data: {
        achievement: updated,
      },
    });
  } catch (error) {
    console.error('[Achievement Controller - updateAchievement Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update achievement.',
    });
  }
};

/**
 * @desc    Delete an achievement (Admin Only)
 * @route   DELETE /api/v1/achievements/:id
 * @access  Private/Admin
 */
const deleteAchievement = async (req, res) => {
  try {
    const { id } = req.params;
    const achievement = await findAchievementByIdentifier(id);

    if (!achievement) {
      return res.status(404).json({
        success: false,
        message: `Achievement not found with identifier: ${id}`,
      });
    }

    await Achievement.deleteOne({ _id: achievement._id });

    return res.status(200).json({
      success: true,
      message: 'Achievement deleted successfully',
    });
  } catch (error) {
    console.error('[Achievement Controller - deleteAchievement Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete achievement.',
    });
  }
};

module.exports = {
  getAchievements,
  getAchievementById,
  createAchievement,
  updateAchievement,
  deleteAchievement,
  findAchievementByIdentifier,
};
