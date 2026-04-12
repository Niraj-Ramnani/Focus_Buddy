const mongoose = require('mongoose');

const activitySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  url: { type: String, required: true },
  title: { type: String, required: true },
  timeSpent: { type: Number, required: true }, // in seconds
  classification: { type: String, enum: ['focused', 'distracted', 'neutral'], default: 'neutral' },
  platform: { type: String, enum: ['web', 'youtube'], default: 'web' },
  videoTitle: { type: String, default: null },
  channelName: { type: String, default: null },
  category: { 
    type: String, 
    enum: ['deep_focus', 'focused', 'neutral', 'entertainment', 'distracted'],
    default: 'neutral' 
  },
  confidence: { type: Number, default: 0.5 },
  classificationSource: { 
    type: String, 
    enum: ['rule_based', 'ml_model', 'groq'],
    default: 'rule_based' 
  },
  timestamp: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Activity', activitySchema);
