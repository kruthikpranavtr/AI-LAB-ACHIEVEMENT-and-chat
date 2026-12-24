const mongoose = require('mongoose');

const text = (max, extra = {}) => ({ type: String, trim: true, default: '', maxlength: max, ...extra });
const link = {
  type: String, trim: true, default: '', maxlength: 500,
  validate: { validator: (v) => !v || /^https?:\/\//i.test(v), message: 'A link must start with https://' },
};
const id = { type: String, unique: true, index: true, required: true };

// The simple lists of the website: events, team and collaborations
const make = (name, fields) => {
  const schema = new mongoose.Schema({ id, ...fields }, { timestamps: true });
  schema.set('toJSON', { transform: (doc, obj) => { delete obj._id; delete obj.__v; return obj; } });
  return mongoose.model(name, schema);
};

module.exports = {
  events: make('Event', {
    title: text(200, { required: [true, 'The title is missing.'] }),
    type: { type: String, enum: { values: ['Event', 'Talk', 'Workshop', 'Hackathon', 'Contest'], message: 'Choose one of the listed types.' }, default: 'Event' },
    date: { type: String, required: [true, 'The date is missing.'], match: [/^\d{4}-\d{2}-\d{2}$/, 'The date must look like 2026-12-31.'] },
    endDate: { type: String, default: '', match: [/^(\d{4}-\d{2}-\d{2})?$/, 'The last day must look like 2026-12-31.'] },
    time: text(60), place: text(200), details: text(2000), link,
  }),
  team: make('TeamMember', {
    name: text(100, { required: [true, 'The name is missing.'] }),
    role: text(100, { required: [true, 'The role is missing.'] }),
    department: text(100), year: text(30), link, order: { type: Number, default: 100 },
  }),
  collaborations: make('Collaboration', {
    name: text(200, { required: [true, 'The name is missing.'] }),
    details: text(2000), since: text(30), link,
  }),
};
