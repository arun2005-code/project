const express = require('express');
const { body } = require('express-validator');
const { getTasks, createTask, updateTask, deleteTask } = require('../controllers/taskController');
const { protect } = require('../middleware/auth');
const { TASK_STATUS, TASK_PRIORITY } = require('../config/constants');
const handleValidation = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', getTasks);

router.post(
  '/',
  [
    body('title').trim().notEmpty().withMessage('Task title is required'),
    body('status').optional().isIn(Object.values(TASK_STATUS)).withMessage('Invalid task status'),
    body('priority').optional().isIn(Object.values(TASK_PRIORITY)).withMessage('Invalid task priority'),
  ],
  handleValidation,
  createTask
);

router.put(
  '/:id',
  [
    body('title').optional().trim().notEmpty().withMessage('Task title cannot be empty'),
    body('status').optional().isIn(Object.values(TASK_STATUS)).withMessage('Invalid task status'),
    body('priority').optional().isIn(Object.values(TASK_PRIORITY)).withMessage('Invalid task priority'),
  ],
  handleValidation,
  updateTask
);

router.delete('/:id', deleteTask);

module.exports = router;
