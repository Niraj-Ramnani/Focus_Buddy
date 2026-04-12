const express = require('express');
const router = express.Router();
const { startSession, pauseSession, resumeSession, stopSession, getActiveSession } = require('../controllers/sessionController');
const { optionalProtect } = require('../middleware/auth');

router.get('/active', optionalProtect, getActiveSession);
router.post('/start', optionalProtect, startSession);
router.post('/pause', optionalProtect, pauseSession);
router.post('/resume', optionalProtect, resumeSession);
router.post('/stop', optionalProtect, stopSession);

module.exports = router;

