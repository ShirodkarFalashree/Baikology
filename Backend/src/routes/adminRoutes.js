
const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');
const adminMiddleware = require('../middleware/adminMiddleware');
const { getOverview } = require('../controllers/adminController');

// All admin routes require authentication and admin privileges
router.use(authMiddleware);
router.use(adminMiddleware);

router.get('/overview', getOverview);

module.exports = router;
