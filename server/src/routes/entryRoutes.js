const express = require('express');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const models = require('../models/Entry');

const limiter = (max) => rateLimit({
  windowMs: 15 * 60 * 1000, max, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again after 15 minutes.' },
});

const ORDER = { events: { date: -1 }, team: { order: 1, name: 1 }, collaborations: { name: 1 } };

const handle = (work) => async (req, res) => {
  try {
    await work(req, res);
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: Object.values(error.errors)[0].message });
    }
    if (error.name === 'CastError') return res.status(400).json({ success: false, message: 'A field has the wrong kind of value.' });
    console.error('[Entries]', error);
    return res.status(500).json({ success: false, message: 'Something went wrong. Please try again later.' });
  }
};

/** GET list for everybody; POST, PUT and DELETE only for an admin */
module.exports = function entryRoutes(kind) {
  const Model = models[kind];
  const fields = Object.keys(Model.schema.paths).filter((f) => !['_id', '__v', 'id', 'createdAt', 'updatedAt'].includes(f));
  const pick = (body) => Object.fromEntries(fields.filter((f) => body && body[f] !== undefined).map((f) => [f, body[f]]));
  const admin = [limiter(120), protect, requireAdmin];
  const router = express.Router();

  router.get('/', limiter(300), handle(async (req, res) => {
    const items = await Model.find().sort(ORDER[kind]).limit(500);
    res.json({ success: true, data: { [kind]: items } });
  }));
  router.post('/', admin, handle(async (req, res) => {
    const item = await Model.create({ ...pick(req.body), id: crypto.randomUUID() });
    res.status(201).json({ success: true, message: 'Saved.', data: { item } });
  }));
  router.put('/:id', admin, handle(async (req, res) => {
    const item = await Model.findOne({ id: String(req.params.id) });
    if (!item) return res.status(404).json({ success: false, message: 'This entry does not exist any more.' });
    item.set(pick(req.body));
    await item.save();
    return res.json({ success: true, message: 'Saved.', data: { item } });
  }));
  router.delete('/:id', admin, handle(async (req, res) => {
    const { deletedCount } = await Model.deleteOne({ id: String(req.params.id) });
    res.status(deletedCount ? 200 : 404).json({ success: Boolean(deletedCount), message: deletedCount ? 'Deleted.' : 'This entry does not exist any more.' });
  }));
  return router;
};
