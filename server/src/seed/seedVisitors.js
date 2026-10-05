require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Visitor = require('../models/Visitor');
const visitorsData = require('./visitors');

const seedVisitors = async () => {
  try {
    console.log('===========================================================');
    console.log('🌱 STARTING AI CLUB VISITORS DATABASE SEEDING');
    console.log('===========================================================');

    // 1. Connect to MongoDB
    await connectDB();

    // 2. Seed / Upsert Visitors (Idempotent)
    console.log(`[Seed] Processing ${visitorsData.length} visitors from visitors.html...`);
    let createdCount = 0;
    let updatedCount = 0;

    for (const item of visitorsData) {
      // Find by id or name
      const existing = await Visitor.findOne({
        $or: [{ id: item.id }, { name: item.name }],
      });

      if (existing) {
        // Update existing record to prevent duplicates
        await Visitor.updateOne({ _id: existing._id }, { $set: item });
        updatedCount++;
      } else {
        // Create new record
        await Visitor.create(item);
        createdCount++;
      }
    }

    console.log(`✓ Visitors Seeding Complete: ${createdCount} created, ${updatedCount} verified/updated.`);
    console.log(`✓ Total Visitors in Database: ${await Visitor.countDocuments()}`);

    console.log('===========================================================');
    console.log('🎉 VISITORS SEEDING COMPLETED WITH ZERO DUPLICATES');
    console.log('===========================================================');

    if (require.main === module) {
      process.exit(0);
    }
    return { createdCount, updatedCount };
  } catch (error) {
    console.error('Fatal Error during visitors seeding:', error);
    if (require.main === module) {
      process.exit(1);
    }
    throw error;
  }
};

if (require.main === module) {
  seedVisitors();
}

module.exports = seedVisitors;
