const Achievement = require('../models/Achievement');
const User = require('../models/User');
const achievementsData = require('./achievements');

/**
 * Fills an empty production database once: the achievement list and the first admin.
 * Example projects and visitors are not added, because they are not real entries.
 */
module.exports = async function firstStart() {
  if ((await Achievement.countDocuments()) === 0) {
    for (const item of achievementsData) await Achievement.create(item);
    console.log(`[First start] ${achievementsData.length} achievements added.`);
  }
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_DEFAULT_PASSWORD || '';
  if (email && password.length >= 8 && !(await User.findOne({ email }))) {
    await User.create({ name: 'AI Lab Admin', email, passwordHash: await User.hashPassword(password), role: 'admin', isActive: true });
    console.log('[First start] Admin account created.');
  }
};
