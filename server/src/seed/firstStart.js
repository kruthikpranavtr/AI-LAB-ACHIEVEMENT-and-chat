const Achievement = require('../models/Achievement');
const User = require('../models/User');
const lists = {
  achievements: Achievement,
  projects: require('../models/Project'),
  visitors: require('../models/Visitor'),
  ...require('../models/Entry'),
};

/**
 * Fills an empty production database once: the published lists from assets/ and the first admin.
 */
module.exports = async function firstStart() {
  if ((await Achievement.countDocuments()) === 0) {
    for (const [kind, Model] of Object.entries(lists)) {
      const items = require(`../../../assets/${kind}.json`);
      if (await Model.countDocuments()) continue;
      for (const item of items) await Model.create(item);
      if (items.length) console.log(`[First start] ${items.length} ${kind} added.`);
    }
  }
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_DEFAULT_PASSWORD || '';
  if (email && password.length >= 8 && !(await User.findOne({ email }))) {
    await User.create({ name: 'AI Lab Admin', email, passwordHash: await User.hashPassword(password), role: 'admin', isActive: true });
    console.log('[First start] Admin account created.');
  }
};
