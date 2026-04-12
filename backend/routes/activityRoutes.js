const express = require('express');
const router = express.Router();
const { trackActivity } = require('../controllers/activityController');
// const { protect } = require('../middleware/auth'); // Optional protect for extension
const { optionalProtect } = require('../middleware/auth');

router.post('/', optionalProtect, trackActivity);

module.exports = router;
