const express = require('express');
const router = express.Router();
const { getInsights, chatWithCoach } = require('../controllers/aiInsightsController');
const { protect } = require('../middleware/auth');

router.get('/insights', protect, getInsights);
router.post('/chat', protect, chatWithCoach);

module.exports = router;
