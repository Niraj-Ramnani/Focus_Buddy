const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const Session = require('../models/Session');
const Activity = require('../models/Activity');

async function repair() {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected successfully.');

    // Find sessions that have duration but no focused/distracted stats
    const sessions = await Session.find({
      endTime: { $ne: null },
      focusedTime: 0,
      distractedTime: 0,
      totalTime: { $gt: 0 }
    });

    console.log(`Found ${sessions.length} sessions to repair.`);

    for (const session of sessions) {
      console.log(`Processing session ${session._id} (started at ${session.startTime})...`);
      
      const activities = await Activity.find({
        userId: session.userId,
        timestamp: { $gte: session.startTime, $lte: session.endTime }
      });

      let fTime = 0;
      let dTime = 0;
      activities.forEach(a => {
        if (a.classification === 'focused') fTime += a.timeSpent;
        else if (a.classification === 'distracted') dTime += a.timeSpent;
      });

      session.focusedTime = fTime;
      session.distractedTime = dTime;
      await session.save();
      
      console.log(`  - Updated: Focused: ${fTime}s, Distracted: ${dTime}s`);
    }

    console.log('Repair complete.');
    process.exit(0);
  } catch (err) {
    console.error('Repair failed:', err);
    process.exit(1);
  }
}

repair();
