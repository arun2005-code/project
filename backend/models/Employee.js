const mongoose = require('mongoose');
const { EMPLOYEE_STATUS } = require('../config/constants');

const employeeSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      required: [true, 'Employee ID is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: [true, 'Employee name is required'],
      trim: true,
      maxlength: [100, 'Employee name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    shop: {
      type: String,
      required: [true, 'Shop / Branch is required'],
      trim: true,
      default: 'Chennai Shop (T. Nagar)',
    },
    designation: {
      type: String,
      required: [true, 'Designation is required'],
      trim: true,
    },
    joiningDate: {
      type: Date,
      required: [true, 'Joining date is required'],
      default: Date.now,
    },
    status: {
      type: String,
      enum: Object.values(EMPLOYEE_STATUS),
      default: EMPLOYEE_STATUS.ACTIVE,
    },
    baseSalary: {
      type: Number,
      default: 35000,
      min: 0,
    },
    fineAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    fineReason: {
      type: String,
      trim: true,
      default: '',
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    avatarColor: {
      type: String,
      default: '#2563EB',
    },
  },
  {
    timestamps: true,
  }
);

employeeSchema.index({ name: 'text', employeeId: 'text', email: 'text', department: 'text', shop: 'text' });
employeeSchema.index({ status: 1, department: 1, shop: 1 });

module.exports = mongoose.model('Employee', employeeSchema);
