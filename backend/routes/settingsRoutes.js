const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');

router.get('/', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });

    return res.json({
      settings: user.settings,
      plan: user.plan,
      name: user.name,
      email: user.email,
      profilePic: user.profilePic
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.put('/', protect, async (req, res) => {
  try {
    const { settings } = req.body;
    if (!settings) {
      return res.status(400).json({ message: 'settings is required' });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    user.settings = {
      ...user.settings?.toObject?.(),
      ...settings
    };

    const updatedUser = await user.save();
    return res.json({ success: true, settings: updatedUser.settings });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.put('/profile', protect, async (req, res) => {
  try {
    const { name, profilePic } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (name !== undefined) user.name = name;
    if (profilePic !== undefined) user.profilePic = profilePic;

    const updatedUser = await user.save();
    return res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      plan: updatedUser.plan,
      profilePic: updatedUser.profilePic
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

module.exports = router;
