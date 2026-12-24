const express = require('express');
const { body } = require('express-validator');
const {
  getAllEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  toggleEmployeeStatus,
  resetEmployeePassword,
  deleteEmployee,
} = require('../controllers/employeeController');
const { protect, requireRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');
const handleValidation = require('../middleware/validate');

const router = express.Router();

// Employee management routes are accessible to MD (all shops) and Shop Admin (own shop only)
router.use(protect, requireRole(ROLES.MD, ROLES.ADMIN));

router.get('/', getAllEmployees);
router.get('/:id', getEmployeeById);

router.post(
  '/',
  [
    body('employeeId').trim().notEmpty().withMessage('Employee ID is required'),
    body('name').trim().notEmpty().withMessage('Employee name is required'),
    body('email').isEmail().withMessage('A valid email is required'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('department').trim().notEmpty().withMessage('Department is required'),
    body('designation').trim().notEmpty().withMessage('Designation is required'),
    body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  handleValidation,
  createEmployee
);

router.put(
  '/:id',
  [
    body('email').optional().isEmail().withMessage('Please provide a valid email'),
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  ],
  handleValidation,
  updateEmployee
);

router.patch('/:id/toggle-status', toggleEmployeeStatus);

router.patch(
  '/:id/reset-password',
  [body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')],
  handleValidation,
  resetEmployeePassword
);

router.delete('/:id', deleteEmployee);

module.exports = router;
