const express = require('express');
const { getMDDashboard, getEmployeeDashboard, getShopLocations } = require('../controllers/dashboardController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(protect);

router.get('/md', requireRole(ROLES.MD, ROLES.ADMIN), getMDDashboard);
router.get('/shops', requireRole(ROLES.MD, ROLES.ADMIN), getShopLocations);
router.get('/employee', requireRole(ROLES.EMPLOYEE), getEmployeeDashboard);

module.exports = router;
