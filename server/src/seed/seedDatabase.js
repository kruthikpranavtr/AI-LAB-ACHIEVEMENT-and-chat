require('dotenv').config();
const connectDB = require('../config/db');
const Project = require('../models/Project');
const Achievement = require('../models/Achievement');
const Visitor = require('../models/Visitor');
const User = require('../models/User');
const projectsData = require('./projects');
const achievementsData = require('./achievements');
const visitorsData = require('./visitors');

const seedAll = async () => {
  try {
    console.log('===========================================================');
    console.log('🌱 STARTING AI CLUB COMPLETE UNIFIED DATABASE SEEDING');
    console.log('===========================================================');

    // 1. Connect to MongoDB
    await connectDB();

    // 2. Seed Projects (Idempotent)
    console.log(`\n[1/4] Processing ${projectsData.length} projects...`);
    let pCreated = 0;
    let pUpdated = 0;
    for (const item of projectsData) {
      const existing = await Project.findOne({
        $or: [{ id: item.id }, { title: item.title }],
      });
      if (existing) {
        await Project.updateOne({ _id: existing._id }, { $set: item });
        pUpdated++;
      } else {
        await Project.create(item);
        pCreated++;
      }
    }
    console.log(`✓ Projects Seeded: ${pCreated} created, ${pUpdated} updated.`);

    // 3. Seed Achievements (Idempotent)
    console.log(`\n[2/4] Processing ${achievementsData.length} achievements...`);
    let aCreated = 0;
    let aUpdated = 0;
    for (const item of achievementsData) {
      const existing = await Achievement.findOne({
        $or: [{ id: item.id }, { title: item.title }],
      });
      if (existing) {
        await Achievement.updateOne({ _id: existing._id }, { $set: item });
        aUpdated++;
      } else {
        await Achievement.create(item);
        aCreated++;
      }
    }
    console.log(`✓ Achievements Seeded: ${aCreated} created, ${aUpdated} updated.`);

    // 4. Seed Visitors (Idempotent)
    console.log(`\n[3/4] Processing ${visitorsData.length} visitors...`);
    let vCreated = 0;
    let vUpdated = 0;
    for (const item of visitorsData) {
      const existing = await Visitor.findOne({
        $or: [{ id: item.id }, { name: item.name }],
      });
      if (existing) {
        await Visitor.updateOne({ _id: existing._id }, { $set: item });
        vUpdated++;
      } else {
        await Visitor.create(item);
        vCreated++;
      }
    }
    console.log(`✓ Visitors Seeded: ${vCreated} created, ${vUpdated} updated.`);

    // 5. Verify / Seed Default Admin User
    console.log(`\n[4/4] Verifying Admin User...`);
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@ai-lab.siet.ac.in';
    const existingAdmin = await User.findOne({ email: adminEmail });

    const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD;
    if (!existingAdmin && (!adminPassword || adminPassword.length < 8)) {
      console.log('! Admin not created: set ADMIN_DEFAULT_PASSWORD (8+ characters) in server/.env and run again.');
    } else if (!existingAdmin) {
      await User.create({
        name: 'AI Lab Lead Administrator',
        email: adminEmail,
        passwordHash: await User.hashPassword(adminPassword),
        role: 'admin',
        isActive: true,
      });
      console.log(`✓ Default Admin Created: ${adminEmail}`);
    } else {
      if (existingAdmin.role !== 'admin') {
        existingAdmin.role = 'admin';
        await existingAdmin.save();
      }
      console.log(`✓ Admin user verified: ${adminEmail} (role: admin)`);
    }

    console.log('===========================================================');
    console.log('🎉 UNIFIED SEEDING COMPLETED SUCCESSFULLY WITH ZERO DUPLICATES');
    console.log(`📊 Total Projects:     ${await Project.countDocuments()}`);
    console.log(`📊 Total Achievements: ${await Achievement.countDocuments()}`);
    console.log(`📊 Total Visitors:     ${await Visitor.countDocuments()}`);
    console.log('===========================================================');

    process.exit(0);
  } catch (error) {
    console.error('Fatal Error during database seeding:', error);
    process.exit(1);
  }
};

seedAll();
