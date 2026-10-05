require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Achievement = require('../models/Achievement');
const achievementsData = require('./achievements');

const seedAchievements = async () => {
  try {
    console.log('===========================================================');
    console.log('🌱 STARTING AI CLUB ACHIEVEMENTS DATABASE SEEDING');
    console.log('===========================================================');

    // 1. Connect to MongoDB
    await connectDB();

    // 2. Seed / Upsert Achievements
    console.log(`[Seed] Processing ${achievementsData.length} achievements from achievement.html...`);
    let createdCount = 0;
    let updatedCount = 0;

    for (const item of achievementsData) {
      // Find by string id or title
      const existing = await Achievement.findOne({
        $or: [{ id: item.id }, { title: item.title }],
      });

      if (existing) {
        // Update existing record to prevent duplicates (idempotent)
        await Achievement.updateOne({ _id: existing._id }, { $set: item });
        updatedCount++;
      } else {
        // Create new
        await Achievement.create(item);
        createdCount++;
      }
    }

    console.log(`✓ Achievements Seeding Complete: ${createdCount} created, ${updatedCount} verified/updated.`);
    console.log(`✓ Total Achievements in Database: ${await Achievement.countDocuments()}`);

    console.log('===========================================================');
    console.log('🎉 ACHIEVEMENTS SEEDING COMPLETED WITH ZERO DUPLICATES');
    console.log('===========================================================');

    if (require.main === module) {
      process.exit(0);
    }
    return { createdCount, updatedCount };
  } catch (error) {
    console.error('Fatal Error during achievements seeding:', error);
    if (require.main === module) {
      process.exit(1);
    }
    throw error;
  }
};

if (require.main === module) {
  seedAchievements();
}

module.exports = seedAchievements;
