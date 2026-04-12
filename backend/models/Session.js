const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  startTime: { type: Date, required: true },
  endTime: { type: Date },
  totalTime: { type: Number, default: 0 },
  focusedTime: { type: Number, default: 0 },
  distractedTime: { type: Number, default: 0 },
  // Pause tracking
  isPaused: { type: Boolean, default: false },
  pausedAt: { type: Date, default: null },
  pausedSeconds: { type: Number, default: 0 }  // cumulative paused time
});

module.exports = mongoose.model('Session', sessionSchema);
