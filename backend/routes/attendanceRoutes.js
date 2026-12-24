const express = require('express');
const { body } = require('express-validator');
const {
  checkIn,
  checkOut,
  getTodayStatus,
  getMyAttendance,
  getAllAttendance,
  markAttendanceByMD,
} = require('../controllers/attendanceController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES, ATTENDANCE_STATUS } = require('../config/constants');
const handleValidation = require('../middleware/validate');

const router = express.Router();

router.use(protect);

// Employee self-service routes
router.get('/today', requireRole(ROLES.EMPLOYEE), getTodayStatus);
router.get('/my', requireRole(ROLES.EMPLOYEE), getMyAttendance);
router.post('/check-in', requireRole(ROLES.EMPLOYEE), checkIn);
router.post('/check-out', requireRole(ROLES.EMPLOYEE), checkOut);

// MD & Shop Admin monitoring & override routes (scoped in controller)
router.get('/', requireRole(ROLES.MD, ROLES.ADMIN), getAllAttendance);
router.post(
  '/mark',
  requireRole(ROLES.MD, ROLES.ADMIN),
  [
    body('employeeId').notEmpty().withMessage('Employee ID is required'),
    body('status').isIn(Object.values(ATTENDANCE_STATUS)).withMessage('Invalid attendance status'),
  ],
  handleValidation,
  markAttendanceByMD
);

module.exports = router;
