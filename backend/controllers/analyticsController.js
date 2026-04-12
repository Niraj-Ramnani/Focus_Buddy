const Activity = require('../models/Activity');
const Session = require('../models/Session');
const { generateSuggestions } = require('../services/insightService');

const getUserIdOrReject = (req, res) => {
  if (!req.user || !req.user._id) {
    res.status(401).json({ message: 'Authentication required' });
    return null;
  }
  return req.user._id;
};

const getTodayDashboard = async (req, res) => {
  try {
    const userId = getUserIdOrReject(req, res);
    if (!userId) return;

    const startOfDay = new Date();
    startOfDay.setHours(0,0,0,0);
    const endOfDay = new Date();
    endOfDay.setHours(23,59,59,999);

    const activities = await Activity.find({
      userId,
      timestamp: { $gte: startOfDay, $lte: endOfDay }
    });

    let totalTime = 0;
    let focusedTime = 0;
    let distractedTime = 0;

    activities.forEach(act => {
      totalTime += act.timeSpent;
      if (act.classification === 'focused') focusedTime += act.timeSpent;
      if (act.classification === 'distracted') distractedTime += act.timeSpent;
    });

    const insights = generateSuggestions(totalTime, focusedTime, distractedTime);

    res.json({
      totalTime,
      focusedTime,
      distractedTime,
      insights
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getWeeklyDashboard = async (req, res) => {
  try {
     const userId = getUserIdOrReject(req, res);
     if (!userId) return;

     const sevenDaysAgo = new Date();
     sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
     
     const activities = await Activity.find({
       userId,
       timestamp: { $gte: sevenDaysAgo }
     });

     const daily = {};
     activities.forEach(act => {
        const dateStr = act.timestamp.toISOString().split('T')[0];
        if (!daily[dateStr]) {
            daily[dateStr] = { total: 0, focused: 0, distracted: 0 };
        }
        daily[dateStr].total += act.timeSpent;
        if (act.classification === 'focused') daily[dateStr].focused += act.timeSpent;
        if (act.classification === 'distracted') daily[dateStr].distracted += act.timeSpent;
     });

     res.json(daily);
  } catch (error) {
     res.status(500).json({ message: error.message });
  }
};

const getWebsites = async (req, res) => {
  try {
    const userId = getUserIdOrReject(req, res);
    if (!userId) return;

    const activities = await Activity.find({ userId });
    
    const websites = {};
    activities.forEach(act => {
      try {
        const url = new URL(act.url);
        const domain = url.hostname;
        if (!websites[domain]) {
           websites[domain] = { timeSpent: 0, classification: act.classification };
        }
        websites[domain].timeSpent += act.timeSpent;
      } catch (e) {}
    });

    // Convert to sorted array
    const sortedWebsites = Object.keys(websites).map(domain => ({
       domain,
       ...websites[domain]
    })).sort((a,b) => b.timeSpent - a.timeSpent);

    res.json(sortedWebsites);
  } catch(error) {
    res.status(500).json({ message: error.message });
  }
};

const getSessions = async (req, res) => {
  try {
     const userId = getUserIdOrReject(req, res);
     if (!userId) return;

     const sessions = await Session.find({ userId }).sort({ startTime: -1 }).limit(20);
     res.json(sessions);
  } catch(error) {
     res.status(500).json({ message: error.message });
  }
};

module.exports = { getTodayDashboard, getWeeklyDashboard, getWebsites, getSessions };
