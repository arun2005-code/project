const mongoose = require('mongoose');
const { REPORT_STATUS } = require('../config/constants');

const attachmentSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    filename: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const reportTaskItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
    taskRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', default: null },
  },
  { _id: false }
);

const dailyWorkReportSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: [true, 'Employee reference is required'],
    },
    reportDate: {
      type: String, // YYYY-MM-DD
      required: [true, 'Report date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Report date must be in YYYY-MM-DD format'],
    },
    loginTime: {
      type: String,
      default: '',
    },
    logoutTime: {
      type: String,
      default: '',
    },
    workDescription: {
      type: String,
      required: [true, "Today's work description is required"],
      trim: true,
      maxlength: [4000, 'Work description cannot exceed 4000 characters'],
    },
    tasksAssigned: {
      type: Number,
      default: 0,
      min: 0,
    },
    tasksCompleted: {
      type: [reportTaskItemSchema],
      default: [],
    },
    tasksPending: {
      type: [reportTaskItemSchema],
      default: [],
    },
    workInProgress: {
      type: [reportTaskItemSchema],
      default: [],
    },
    employeeRemarks: {
      type: String,
      trim: true,
      maxlength: [2000, 'Employee remarks cannot exceed 2000 characters'],
      default: '',
    },
    managerRemarks: {
      type: String,
      trim: true,
      maxlength: [2000, 'Manager remarks cannot exceed 2000 characters'],
      default: '',
    },
    managerReviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    managerReviewedAt: {
      type: Date,
      default: null,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    status: {
      type: String,
      enum: Object.values(REPORT_STATUS),
      default: REPORT_STATUS.SUBMITTED,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

dailyWorkReportSchema.index({ employee: 1, reportDate: 1 }, { unique: true });
dailyWorkReportSchema.index({ reportDate: -1, status: 1 });

dailyWorkReportSchema.pre('save', function (next) {
  const totalFromLists =
    (this.tasksCompleted?.length || 0) +
    (this.tasksPending?.length || 0) +
    (this.workInProgress?.length || 0);
  if (totalFromLists > this.tasksAssigned) {
    this.tasksAssigned = totalFromLists;
  }
  next();
});

module.exports = mongoose.model('DailyWorkReport', dailyWorkReportSchema);
