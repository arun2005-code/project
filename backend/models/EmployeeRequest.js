const mongoose = require('mongoose');

const REQUEST_TYPES = [
  'Leave Request',
  'Work / Technical Issue',
  'Salary / Fine Query',
  'Shift Change',
  'Other',
];

const REQUEST_STATUSES = ['Pending', 'In Review', 'Approved', 'Resolved', 'Rejected'];

const employeeRequestSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    shop: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: REQUEST_TYPES,
      default: 'Leave Request',
      required: true,
    },
    subject: {
      type: String,
      required: [true, 'Request subject is required'],
      trim: true,
      maxlength: [200, 'Subject cannot exceed 200 characters'],
    },
    message: {
      type: String,
      required: [true, 'Request details are required'],
      trim: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },
    startDate: {
      type: String,
      default: '',
    },
    endDate: {
      type: String,
      default: '',
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High'],
      default: 'Medium',
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'Pending',
    },
    adminResponse: {
      type: String,
      trim: true,
      default: '',
    },
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

employeeRequestSchema.index({ employee: 1, createdAt: -1 });
employeeRequestSchema.index({ shop: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('EmployeeRequest', employeeRequestSchema);
