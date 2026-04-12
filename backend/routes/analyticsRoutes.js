const express = require('express');
const router = express.Router();
const { getTodayDashboard, getWeeklyDashboard, getWebsites, getSessions } = require('../controllers/analyticsController');
const { optionalProtect } = require('../middleware/auth');

router.get('/today', optionalProtect, getTodayDashboard);
router.get('/weekly', optionalProtect, getWeeklyDashboard);
router.get('/websites', optionalProtect, getWebsites);
// /api/dashboard/sessions was requested as /api/sessions in prompt, but let's expose it here to keep analytics together 
// Or I can also mount it in the session layer, wait, let's just make it match the prompt
// User requested: "4. GET /api/sessions"
router.get('/sessions', optionalProtect, getSessions);

module.exports = router;
