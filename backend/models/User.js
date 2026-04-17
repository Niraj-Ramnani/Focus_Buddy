const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: false },
  googleId: { type: String, required: false },
  plan: { type: String, enum: ['free', 'premium'], default: 'free' },
  planActivatedAt: { type: Date, required: false },
  planExpiresAt: { type: Date, required: false },
  role: { type: String, required: false },
  goal: { type: String, required: false },
  dailyTarget: { type: Number, default: 6 },
  profilePic: { type: String, required: false },
  resetPasswordToken: { type: String, required: false },
  resetPasswordExpires: { type: Date, required: false },
  settings: {
    notifications: {
      enabled: { type: Boolean, default: false },
      frequency: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: 'medium'
      },
      triggerAfterMinutes: {
        type: Number,
        default: 15
      }
    },
    screenFreeze: {
      enabled: { type: Boolean, default: false },
      triggerAfterMinutes: { // Kept for backward compatibility
        type: Number,
        default: 10
      },
      triggerValue: {
        type: Number,
        default: 10
      },
      triggerUnit: {
        type: String,
        enum: ['minutes', 'seconds'],
        default: 'minutes'
      },
      duration: {
        type: String,
        enum: ['10s', '30s', '1m'],
        default: '30s'
      },
      allowSkip: { type: Boolean, default: false }
    },
    focusSession: {
      duration: { type: Number, default: 25 },
      autoAlert: { type: Boolean, default: true }
    }
  },
  createdAt: { type: Date, default: Date.now }
});

userSchema.pre('save', async function() {
  if (!this.isModified('password') || !this.password) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function(enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
