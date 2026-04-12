const Activity = require('../models/Activity');
const groqService = require('../services/groqService');

const toDomain = (value) => {
  if (!value) return null;
  try {
    const candidate = value.startsWith('http') ? value : `https://${value}`;
    return new URL(candidate).hostname.toLowerCase();
  } catch {
    return String(value).toLowerCase();
  }
};

const isIgnoredDomain = (domain) => {
  if (!domain) return true;
  return (
    domain === 'localhost' ||
    domain === '127.0.0.1' ||
    domain === '0.0.0.0' ||
    domain.endsWith('.local') ||
    domain.startsWith('chrome') ||
    domain.startsWith('about:')
  );
};

const sanitizeChatContext = (raw = {}) => {
  const totalTime = Number(raw.totalTime || 0);
  const focusedTime = Number(raw.focusedTime || 0);
  const distractedTime = Number(raw.distractedTime || 0);
  const focusScore = Number.isFinite(raw.focusScore) ? Number(raw.focusScore) : (totalTime > 0 ? Math.round((focusedTime / totalTime) * 100) : 0);

  const topSites = Array.isArray(raw.topSites)
    ? raw.topSites
        .map((site) => {
          const domain = toDomain(site?.url || site?.domain || '');
          const time = Number(site?.time || site?.timeSpent || 0);
          return { domain, time };
        })
        .filter((site) => site.time > 0 && !isIgnoredDomain(site.domain))
        .sort((a, b) => b.time - a.time)
        .slice(0, 5)
    : [];

  return {
    focusScore,
    totalTime,
    focusedTime,
    distractedTime,
    topSites,
    categoryBreakdown: raw.categoryBreakdown || [],
    heatmapData: raw.heatmapData || {}
  };
};

const getInsights = async (req, res) => {
  try {
    const userId = req.user._id;
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    // 1. Get activities from last 7 days
    const activities = await Activity.find({
      userId,
      timestamp: { $gte: sevenDaysAgo }
    });

    if (activities.length === 0) {
      return res.json({ 
        message: "No activity data found for the last 7 days.",
        metrics: null,
        aiInsights: null 
      });
    }

    // 2. Calculate Aggregations
    let totalTime = 0;
    let focusedTime = 0;
    let distractedTime = 0;
    const siteMap = {};
    const categoryMap = {};
    const youtubeStats = { categories: {}, channels: {} };
    
    // Heatmap buckets (By Date)
    const heatmapDaily = {};

    activities.forEach(act => {
      const time = act.timeSpent || 0;
      totalTime += time;
      
      if (act.classification === 'focused') focusedTime += time;
      if (act.classification === 'distracted') distractedTime += time;

      // Top Sites
      try {
        const domain = new URL(act.url).hostname;
        siteMap[domain] = (siteMap[domain] || 0) + time;
      } catch (e) {
        siteMap[act.url] = (siteMap[act.url] || 0) + time;
      }

      // Categories
      const cat = act.category || 'neutral';
      categoryMap[cat] = (categoryMap[cat] || 0) + time;

      // Heatmap Logic (Daily)
      const actDate = new Date(act.timestamp);
      const dateKey = actDate.toISOString().split('T')[0];
      const hour = actDate.getHours();

      if (!heatmapDaily[dateKey]) {
        heatmapDaily[dateKey] = {
          morning: { total: 0, focused: 0 },
          afternoon: { total: 0, focused: 0 },
          evening: { total: 0, focused: 0 },
          night: { total: 0, focused: 0 }
        };
      }

      let slot = 'night';
      if (hour >= 6 && hour < 12) slot = 'morning';
      else if (hour >= 12 && hour < 17) slot = 'afternoon';
      else if (hour >= 17 && hour < 21) slot = 'evening';
      
      const targetSlot = heatmapDaily[dateKey][slot];
      targetSlot.total += time;
      if (act.classification === 'focused') targetSlot.focused += time;

      // YouTube Logic
      if (act.platform === 'youtube') {
        youtubeStats.categories[cat] = (youtubeStats.categories[cat] || 0) + time;
        if (act.channelName) {
           youtubeStats.channels[act.channelName] = (youtubeStats.channels[act.channelName] || 0) + time;
        }
      }
    });

    // Formatting Metrics for response and AI
    const topSites = Object.entries(siteMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([url, time]) => ({ url, time }));

    const categoryBreakdown = Object.entries(categoryMap).map(([name, time]) => ({
      name,
      time,
      percentage: Math.round((time / totalTime) * 100)
    }));

    // Format daily heatmap scores
    const heatmapData = {};
    Object.keys(heatmapDaily).forEach(date => {
      heatmapData[date] = {};
      Object.keys(heatmapDaily[date]).forEach(slot => {
        const { total, focused } = heatmapDaily[date][slot];
        heatmapData[date][slot] = total > 0 ? Math.round((focused / total) * 100) : 0;
      });
    });

    // Clean up YouTube channels (top 5)
    const topChannels = Object.entries(youtubeStats.channels)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([channel, time]) => ({ channel, time }));

    const userData = {
      totalTime,
      focusedTime,
      distractedTime,
      focusScore: totalTime > 0 ? Math.round((focusedTime / totalTime) * 100) : 0,
      topSites,
      categoryBreakdown,
      heatmapData,
      youtubeStats: {
        categories: youtubeStats.categories,
        topChannels
      }
    };

    // 3. Call Groq AI for qualitative insights
    const aiInsights = await groqService.generateInsights(userData);

    // 4. Return combined response
    res.json({
      metrics: userData,
      aiInsights
    });

  } catch (error) {
    console.error('[aiInsightsController] getInsights error:', error);
    res.status(500).json({ message: error.message });
  }
};

const chatWithCoach = async (req, res) => {
  const { message, context } = req.body;
  
  if (!message) {
    return res.status(400).json({ message: 'No message provided' });
  }

  try {
    const safeContext = sanitizeChatContext(context);
    const reply = await groqService.chatWithCoach(message, safeContext);
    res.json({ reply });
  } catch (error) {
    console.error('[aiInsightsController] chatWithCoach error:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getInsights,
  chatWithCoach
};
