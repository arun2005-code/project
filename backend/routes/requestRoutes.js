const express = require('express');
const { body } = require('express-validator');
const {
  createRequest,
  getMyRequests,
  getAllRequests,
  respondToRequest,
} = require('../controllers/requestController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const handleValidation = require('../middleware/validate');

const router = express.Router();

router.use(protect);

// Employee routes
router.get('/my', requireRole(ROLES.EMPLOYEE), getMyRequests);
router.post(
  '/',
  requireRole(ROLES.EMPLOYEE),
  [
    body('subject').trim().notEmpty().withMessage('Subject is required'),
    body('message').trim().notEmpty().withMessage('Message is required'),
  ],
  handleValidation,
  createRequest
);

// Admin & MD routes (scoped in controller)
router.get('/', requireRole(ROLES.MD, ROLES.ADMIN), getAllRequests);
router.patch(
  '/:id/respond',
  requireRole(ROLES.MD, ROLES.ADMIN),
  [
    body('status').notEmpty().withMessage('Status is required'),
    body('adminResponse').trim().notEmpty().withMessage('Response message is required'),
  ],
  handleValidation,
  respondToRequest
);

module.exports = router;
