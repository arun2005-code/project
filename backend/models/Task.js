const mongoose = require('mongoose');
const { TASK_STATUS, TASK_PRIORITY } = require('../config/constants');

const taskSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: [true, 'Employee reference is required'],
    },
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DailyWorkReport',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: [200, 'Task title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Task description cannot exceed 1000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: Object.values(TASK_STATUS),
      default: TASK_STATUS.PENDING,
      required: true,
    },
    priority: {
      type: String,
      enum: Object.values(TASK_PRIORITY),
      default: TASK_PRIORITY.MEDIUM,
    },
    assignedDate: {
      type: String, // YYYY-MM-DD
      required: [true, 'Assigned date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Assigned date must be in YYYY-MM-DD format'],
    },
    dueDate: {
      type: String, // YYYY-MM-DD
      default: '',
    },
    completedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

taskSchema.index({ employee: 1, assignedDate: -1 });
taskSchema.index({ status: 1, assignedDate: -1 });
taskSchema.index({ report: 1 });

taskSchema.pre('save', function (next) {
  if (this.isModified('status')) {
    if (this.status === TASK_STATUS.COMPLETED && !this.completedAt) {
      this.completedAt = new Date();
    } else if (this.status !== TASK_STATUS.COMPLETED) {
      this.completedAt = null;
    }
  }
  next();
});

module.exports = mongoose.model('Task', taskSchema);
