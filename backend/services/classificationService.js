const axios = require('axios');
const { classifyYouTubeContent } = require('./groqService');
const ML_BASE = process.env.ML_API_URL || 'http://localhost:8000';

const mlHealth = {
  healthy: false,
  checkedAt: 0
};

const isMlHealthy = async () => {
  const now = Date.now();
  if (now - mlHealth.checkedAt < 60000) {
    return mlHealth.healthy;
  }

  try {
    const health = await axios.get(`${ML_BASE}/health`, { timeout: 800 });
    mlHealth.healthy = !!health?.data?.model_loaded;
  } catch {
    mlHealth.healthy = false;
  }
  mlHealth.checkedAt = now;
  return mlHealth.healthy;
};

const focusedDomains = [
  'github', 'stackoverflow', 'mdn', 'notion', 'figma', 'leetcode', 
  'coursera', 'postman', 'mongodb', 'freecodecamp', 'dev.to', 
  'vercel', 'netlify', 'claude.ai', 'chatgpt', 'kaggle', 
  'hackerrank', 'codeforces', 'codewars', 'exercism',
  'neetcode', 'geeksforgeeks', 'w3schools', 'replit',
  'datacamp', 'educative', 'pluralsight', 'udemy', 'edx'
];

const distractedDomains = [
  'instagram', 'twitter', 'x.com', 'reddit', 'netflix', 'tiktok',
  'facebook', 'snapchat', 'twitch', 'buzzfeed', 'pinterest',
  'amazon', 'espn', 'hulu', 'disney', 'primevideo', 'hotstar',
  'jioCinema', 'moj', 'sharechat', 'meesho', 'flipkart',
  'myntra', 'zomato', 'swiggy', '9gag', 'imgur'
];

const youtubeDistractedKeywords = [
  'song', 'songs', 'music', 'official music video', 'lyrics', 'lyric',
  'audio', 'playlist', 'remix', 'mashup', 'live concert', 'dance',
  'trailer', 'teaser', 'shorts', 'reel', 'status', 'edit', 'amv',
  'scene', 'movie clip', 'clip', 'ost', 'bgm', 'theme', 'fan edit'
];

const looksLikeDistractingYouTube = (text = '') => {
  const t = String(text || '').toLowerCase();
  return youtubeDistractedKeywords.some((k) => t.includes(k));
};

const youtubeFocusedKeywords = [
  'tutorial', 'course', 'lecture', 'learn', 'how to', 'explained',
  'coding', 'programming', 'development', 'system design', 'interview',
  'math', 'physics', 'chemistry', 'biology', 'ai', 'machine learning',
  'data structure', 'algorithm', 'education', 'study', 'class'
];

const looksLikeFocusedYouTube = (text = '') => {
  const t = String(text || '').toLowerCase();
  return youtubeFocusedKeywords.some((k) => t.includes(k));
};

/**
 * LAYER 1 — Rule-based (instant/sync)
 */
const classifyActivity = (title, url) => {
  const lowerUrl = (url || "").toLowerCase();

  const isFocused = focusedDomains.some(domain => lowerUrl.includes(domain));
  if (isFocused) {
    return {
      classification: 'focused',
      category: 'deep_focus',
      confidence: 0.95,
      source: 'rule_based'
    };
  }

  const isDistracted = distractedDomains.some(domain => lowerUrl.includes(domain));
  if (isDistracted) {
    return {
      classification: 'distracted',
      category: 'distracted',
      confidence: 0.95,
      source: 'rule_based'
    };
  }

  return {
    classification: 'neutral',
    category: 'neutral',
    confidence: 0.5,
    source: 'rule_based'
  };
};

/**
 * Advanced Classification (Async, Layered)
 * Priorities: 
 * 1. Groq AI (YouTube specific) 
 * 2. Rule-based Domains
 * 3. General ML Model
 * 4. Fallback
 */
const advancedClassification = async (title, url, options = {}) => {
  // YouTube hard rule: music/entertainment keywords should be instant distracted
  if (options.platform === 'youtube') {
    const sourceText = `${options.videoTitle || ''} ${title || ''}`.trim();
    if (looksLikeFocusedYouTube(sourceText)) {
      return {
        classification: 'focused',
        category: 'deep_focus',
        confidence: 0.9,
        source: 'rule_based'
      };
    }
    if (looksLikeDistractingYouTube(sourceText)) {
      return {
        classification: 'distracted',
        category: 'distracted',
        confidence: 0.97,
        source: 'rule_based'
      };
    }
    // Conservative default for YouTube when intent is unclear.
    return {
      classification: 'distracted',
      category: 'distracted',
      confidence: 0.85,
      source: 'rule_based'
    };
  }

  // LAYER 1: Rule-based (always first for lowest latency)
  const ruleResult = classifyActivity(title, url);
  if (ruleResult.classification !== 'neutral') {
    return ruleResult;
  }

  // LAYER 2: Groq AI (YouTube specific, only when rules are neutral)
  if (options.platform === 'youtube' && options.videoTitle) {
    const groqResult = await classifyYouTubeContent(options.videoTitle, options.channelName);
    if (groqResult) {
      return groqResult;
    }
  }

  // LAYER 3: ML Model (General fallback)
  try {
    const healthy = await isMlHealthy();
    if (!healthy) {
      return {
        classification: 'neutral',
        category: 'neutral',
        confidence: 0.5,
        source: 'rule_based'
      };
    }

    const mlResponse = await axios.post(`${ML_BASE}/predict`, {
      title,
      url,
      platform: options.platform || 'web',
      videoTitle: options.videoTitle || null,
      channelName: options.channelName || null
    }, {
      timeout: 1200
    });

    if (mlResponse.data && mlResponse.data.label) {
      return {
        classification: mlResponse.data.label,
        category: mlResponse.data.category || mlResponse.data.label,
        confidence: mlResponse.data.confidence || 0.8,
        source: 'ml_model'
      };
    }
  } catch (error) {
    console.error('[ClassificationService] ML Model Layer failed:', error.message);
  }

  // LAYER 4: Default fallback
  return {
    classification: 'neutral',
    category: 'neutral',
    confidence: 0.5,
    source: 'rule_based'
  };
};

module.exports = { classifyActivity, advancedClassification };
