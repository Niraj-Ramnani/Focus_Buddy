const Activity = require('../models/Activity');
const { advancedClassification } = require('../services/classificationService');

const trackActivity = async (req, res) => {
  const { 
    url, 
    title, 
    timeSpent, 
    timestamp, 
    platform, 
    videoTitle, 
    channelName 
  } = req.body;

  if (!url || !title || !timeSpent) {
    return res.status(400).json({ message: 'Missing required tracking fields' });
  }

  try {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required for tracking data' });
    }

    const userId = req.user._id;

    // Call advanced classification with optional fields
    const classResult = await advancedClassification(title, url, {
      platform,
      videoTitle,
      channelName
    });

    const activity = await Activity.create({
      userId,
      url,
      title,
      timeSpent,
      platform: platform || 'web',
      videoTitle: videoTitle || null,
      channelName: channelName || null,
      classification: classResult.classification,
      category: classResult.category,
      confidence: classResult.confidence,
      classificationSource: classResult.source,
      timestamp: timestamp || new Date()
    });

    res.status(201).json(activity);
  } catch (error) {
    console.error('[ActivityController] Tracking error:', error.message);
    res.status(500).json({ message: error.message });
  }
};

module.exports = { trackActivity };
