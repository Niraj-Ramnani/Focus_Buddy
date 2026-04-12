const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { sendReportMail, sendContactMail } = require('../controllers/mailController');

router.post('/report', protect, sendReportMail);
router.post('/contact', sendContactMail);

module.exports = router;
