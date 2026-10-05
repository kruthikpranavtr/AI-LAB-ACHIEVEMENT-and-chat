const mongoose = require('mongoose');
const Visitor = require('../models/Visitor');

/**
 * Escapes characters with special meaning in regular expressions
 */
const escapeRegex = (string) => {
  if (!string || typeof string !== 'string') return '';
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Helper to find visitor by either MongoDB _id or custom id (numeric or string)
 */
const findVisitorByIdentifier = async (idParam) => {
  if (idParam === undefined || idParam === null || idParam === '') return null;

  // 1. Try matching custom id (numeric or string)
  let visitor = await Visitor.findOne({ id: idParam });
  if (visitor) return visitor;

  const numId = parseInt(idParam, 10);
  if (!isNaN(numId)) {
    visitor = await Visitor.findOne({ id: numId });
    if (visitor) return visitor;
  }

  // 2. Try matching MongoDB _id if valid ObjectId
  if (mongoose.isValidObjectId(idParam)) {
    visitor = await Visitor.findById(idParam);
    if (visitor) return visitor;
  }

  return null;
};

/**
 * @desc    Get all visitors with filtering, search, sorting & pagination
 * @route   GET /api/v1/visitors
 * @access  Public
 */
const getVisitors = async (req, res) => {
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

    // 1. Category Filter (case-insensitive, ignore "All")
    if (category && category !== 'All' && category !== 'all') {
      const escapedCat = escapeRegex(category.trim());
      query.category = { $regex: new RegExp(`^${escapedCat}$`, 'i') };
    }

    // 2. Year Filter (ignore "All")
    if (year && year !== 'All' && year !== 'all') {
      const yearStr = String(year).trim();
      const yearNum = parseInt(yearStr, 10);
      if (!isNaN(yearNum)) {
        query.$or = [{ year: yearStr }, { year: yearNum }];
      } else {
        query.year = yearStr;
      }
    }

    // 3. Featured Filter
    if (featured !== undefined && featured !== '') {
      query.featured = featured === 'true' || featured === true;
    }

    // 4. Search Filter (searches: name, designation, role, organization, category, description, message, contribution, topics)
    if (search && search.trim()) {
      const s = escapeRegex(search.trim());
      const searchRegex = new RegExp(s, 'i');
      const searchOr = [
        { name: searchRegex },
        { designation: searchRegex },
        { role: searchRegex },
        { organization: searchRegex },
        { category: searchRegex },
        { description: searchRegex },
        { message: searchRegex },
        { contribution: searchRegex },
        { topics: { $elemMatch: { $regex: searchRegex } } },
      ];

      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchOr }];
        delete query.$or;
      } else {
        query.$or = searchOr;
      }
    }

    // 5. Sorting Options
    let sortOption = { date: -1, visitDate: -1, createdAt: -1, id: 1 };
    if (sort) {
      switch (sort.toLowerCase()) {
        case 'newest':
          sortOption = { date: -1, visitDate: -1, createdAt: -1 };
          break;
        case 'oldest':
          sortOption = { date: 1, visitDate: 1, createdAt: 1 };
          break;
        case 'name':
        case 'az':
          sortOption = { name: 1 };
          break;
        case 'za':
          sortOption = { name: -1 };
          break;
        case 'featured':
          sortOption = { featured: -1, date: -1, visitDate: -1 };
          break;
        default:
          sortOption = { date: -1, visitDate: -1, createdAt: -1 };
      }
    }

    // 6. Pagination Setup (Sensible maximum limit capped at 100)
    const MAX_LIMIT = 100;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum =
      limit === 'all' || parseInt(limit, 10) === 0
        ? 0
        : Math.min(MAX_LIMIT, Math.max(1, parseInt(limit, 10) || 12));

    const total = await Visitor.countDocuments(query);
    const pages = limitNum === 0 ? 1 : Math.ceil(total / limitNum) || 1;
    const hasNextPage = limitNum > 0 && pageNum < pages;

    let queryExec = Visitor.find(query).sort(sortOption);
    if (limitNum > 0) {
      queryExec = queryExec.skip((pageNum - 1) * limitNum).limit(limitNum);
    }

    const visitors = await queryExec;

    return res.status(200).json({
      success: true,
      data: {
        visitors,
        pagination: {
          page: pageNum,
          limit: limitNum === 0 ? total : limitNum,
          total,
          pages,
          hasNextPage,
        },
      },
    });
  } catch (error) {
    console.error('[Visitor Controller - getVisitors Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve visitors. Please try again later.',
    });
  }
};

/**
 * @desc    Get a single visitor by id or _id
 * @route   GET /api/v1/visitors/:id
 * @access  Public
 */
const getVisitorById = async (req, res) => {
  try {
    const { id } = req.params;
    const visitor = await findVisitorByIdentifier(id);

    if (!visitor) {
      return res.status(404).json({
        success: false,
        message: `Visitor not found with identifier: ${id}`,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        visitor,
      },
    });
  } catch (error) {
    console.error('[Visitor Controller - getVisitorById Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve visitor details.',
    });
  }
};

/**
 * @desc    Create a new visitor (Admin Only)
 * @route   POST /api/v1/visitors
 * @access  Private/Admin
 */
const createVisitor = async (req, res) => {
  try {
    const {
      id,
      name,
      role,
      designation,
      organization,
      category,
      date,
      visitDate,
      displayDate,
      year,
      location,
      image,
      images,
      description,
      contribution,
      message,
      event,
      topics,
      achievements,
      featured,
    } = req.body;

    // Validation
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Visitor name is required.' });
    }
    if (!organization || !organization.trim()) {
      return res.status(400).json({ success: false, message: 'Visitor organization is required.' });
    }
    if (!category || !category.trim()) {
      return res.status(400).json({ success: false, message: 'Visitor category is required.' });
    }
    if (year === undefined || year === null || String(year).trim() === '') {
      return res.status(400).json({ success: false, message: 'Visitor year is required.' });
    }

    // Determine or generate unique ID
    let finalId = id;
    if (finalId === undefined || finalId === null || finalId === '') {
      const highest = await Visitor.find().sort({ id: -1 }).limit(1);
      if (highest.length > 0 && typeof highest[0].id === 'number') {
        finalId = highest[0].id + 1;
      } else {
        const total = await Visitor.countDocuments();
        finalId = total + 1;
      }
    } else {
      const exists = await Visitor.findOne({ id: finalId });
      if (exists) {
        return res.status(400).json({
          success: false,
          message: `A visitor with ID '${finalId}' already exists.`,
        });
      }
    }

    const finalRole = (role || designation || 'Guest Speaker').trim();
    const finalDate = (date || visitDate || new Date().toISOString().split('T')[0]).trim();
    const finalContribution = (contribution || message || '').trim();

    const newVisitor = await Visitor.create({
      id: finalId,
      name: name.trim(),
      role: finalRole,
      designation: finalRole,
      organization: organization.trim(),
      category: category.trim(),
      date: finalDate,
      visitDate: finalDate,
      displayDate: displayDate ? displayDate.trim() : finalDate,
      year: year,
      location: location ? location.trim() : 'AI Lab, SIET Campus',
      image: image ? image.trim() : '',
      images: Array.isArray(images) ? images : image ? [image.trim()] : [],
      description: description ? description.trim() : '',
      contribution: finalContribution,
      message: finalContribution,
      event: event ? event.trim() : '',
      topics: Array.isArray(topics) ? topics : [],
      achievements: Array.isArray(achievements) ? achievements : [],
      featured: Boolean(featured),
    });

    return res.status(201).json({
      success: true,
      message: 'Visitor created successfully',
      data: {
        visitor: newVisitor,
      },
    });
  } catch (error) {
    console.error('[Visitor Controller - createVisitor Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create visitor.',
    });
  }
};

/**
 * @desc    Update an existing visitor (Admin Only)
 * @route   PUT /api/v1/visitors/:id
 * @access  Private/Admin
 */
const updateVisitor = async (req, res) => {
  try {
    const { id } = req.params;
    const visitor = await findVisitorByIdentifier(id);

    if (!visitor) {
      return res.status(404).json({
        success: false,
        message: `Visitor not found with identifier: ${id}`,
      });
    }

    // Whitelist updatable fields to prevent arbitrary injections
    const allowedFields = [
      'name',
      'role',
      'designation',
      'organization',
      'category',
      'date',
      'visitDate',
      'displayDate',
      'year',
      'location',
      'image',
      'images',
      'description',
      'contribution',
      'message',
      'event',
      'topics',
      'achievements',
      'featured',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === 'featured') {
          visitor[field] = Boolean(req.body[field]);
        } else if (field === 'topics' || field === 'images' || field === 'achievements') {
          visitor[field] = Array.isArray(req.body[field]) ? req.body[field] : visitor[field];
        } else {
          visitor[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
        }
      }
    });

    const updated = await visitor.save();

    return res.status(200).json({
      success: true,
      message: 'Visitor updated successfully',
      data: {
        visitor: updated,
      },
    });
  } catch (error) {
    console.error('[Visitor Controller - updateVisitor Error]:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update visitor.',
    });
  }
};

/**
 * @desc    Delete a visitor (Admin Only)
 * @route   DELETE /api/v1/visitors/:id
 * @access  Private/Admin
 */
const deleteVisitor = async (req, res) => {
  try {
    const { id } = req.params;
    const visitor = await findVisitorByIdentifier(id);

    if (!visitor) {
      return res.status(404).json({
        success: false,
        message: `Visitor not found with identifier: ${id}`,
      });
    }

    await Visitor.deleteOne({ _id: visitor._id });

    return res.status(200).json({
      success: true,
      message: 'Visitor deleted successfully',
    });
  } catch (error) {
    console.error('[Visitor Controller - deleteVisitor Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete visitor.',
    });
  }
};

module.exports = {
  getVisitors,
  getVisitorById,
  createVisitor,
  updateVisitor,
  deleteVisitor,
  findVisitorByIdentifier,
};
