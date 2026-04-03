const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const auth = require('../middlewares/auth');
const roleGuard = require('../middlewares/roleGuard');

const router = express.Router();

router.use(auth, roleGuard(['analyst', 'admin']));

router.get('/summary', dashboardController.getSummary);
router.get('/category-breakdown', dashboardController.getCategoryBreakdown);
router.get('/monthly-trends', dashboardController.getMonthlyTrends);
router.get('/recent-activity', dashboardController.getRecentActivity);

module.exports = router;
