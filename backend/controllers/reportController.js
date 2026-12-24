const path = require('path');
const fs = require('fs');
const DailyWorkReport = require('../models/DailyWorkReport');
const Employee = require('../models/Employee');
const Task = require('../models/Task');
const Attendance = require('../models/Attendance');
const {
  ROLES,
  TASK_STATUS,
  REPORT_STATUS,
  EMPLOYEE_STATUS,
  ATTENDANCE_STATUS,
} = require('../config/constants');
const { formatDateISO, calculateMinutesBetween, isValidDateString } = require('../utils/dateUtils');
const { buildReportData } = require('../utils/reportDataService');
const { generateReportPDF } = require('../utils/pdfGenerator');
const { generateReportExcel } = require('../utils/excelGenerator');
const { uploadDir } = require('../middleware/upload');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');

const parseTaskArray = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && String(item.title || '').trim())
      .map((item) => ({
        title: String(item.title).trim(),
        description: String(item.description || '').trim(),
        priority: ['Low', 'Medium', 'High'].includes(item.priority) ? item.priority : 'Medium',
      }));
  } catch {
    return [];
  }
};

/**
 * Syncs the submitted report's task lists into the Tasks collection so
 * dashboard metrics, Pending Tasks reports, and PDF analytics stay in lockstep.
 */
const syncReportTasks = async ({ report, employeeId, userId, reportDate, completed, pending, inProgress }) => {
  // Remove previously auto-linked tasks for this report before recreating cleanly
  await Task.deleteMany({ report: report._id });

  const createBatch = async (items, status) => {
    const results = [];
    for (const item of items) {
      const doc = await Task.create({
        employee: employeeId,
        report: report._id,
        title: item.title,
        description: item.description,
        priority: item.priority,
        status,
        assignedDate: reportDate,
        completedAt: status === TASK_STATUS.COMPLETED ? new Date() : null,
        createdBy: userId,
      });
      results.push({
        title: item.title,
        description: item.description,
        priority: item.priority,
        taskRef: doc._id,
      });
    }
    return results;
  };

  const [syncedCompleted, syncedPending, syncedInProgress] = await Promise.all([
    createBatch(completed, TASK_STATUS.COMPLETED),
    createBatch(pending, TASK_STATUS.PENDING),
    createBatch(inProgress, TASK_STATUS.IN_PROGRESS),
  ]);

  report.tasksCompleted = syncedCompleted;
  report.tasksPending = syncedPending;
  report.workInProgress = syncedInProgress;
  await report.save();
};

const submitDailyReport = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const reportDate = isValidDateString(req.body.reportDate) ? req.body.reportDate : formatDateISO();
    const completed = parseTaskArray(req.body.tasksCompleted);
    const pending = parseTaskArray(req.body.tasksPending);
    const inProgress = parseTaskArray(req.body.workInProgress);

    const workDescription = String(req.body.workDescription || '').trim();
    if (!workDescription) {
      return res.status(400).json({ success: false, message: "Today's work description is required." });
    }

    const loginTime = String(req.body.loginTime || '').trim();
    const logoutTime = String(req.body.logoutTime || '').trim();
    const totalListCount = completed.length + pending.length + inProgress.length;
    const tasksAssigned = Math.max(Number(req.body.tasksAssigned) || 0, totalListCount);

    const uploadedFiles = (req.files || []).map((file) => ({
      originalName: file.originalname,
      filename: file.filename,
      mimeType: file.mimetype,
      size: file.size,
      uploadedAt: new Date(),
    }));

    let report = await DailyWorkReport.findOne({ employee: employeeId, reportDate });
    const isUpdate = Boolean(report);

    if (report) {
      report.loginTime = loginTime || report.loginTime;
      report.logoutTime = logoutTime || report.logoutTime;
      report.workDescription = workDescription;
      report.tasksAssigned = tasksAssigned;
      report.employeeRemarks = String(req.body.employeeRemarks || '').trim();
      report.attachments = [...(report.attachments || []), ...uploadedFiles];
      report.submittedAt = new Date();
      if (report.status === REPORT_STATUS.REVIEWED) {
        report.status = REPORT_STATUS.SUBMITTED;
      }
      await report.save();
    } else {
      report = await DailyWorkReport.create({
        employee: employeeId,
        reportDate,
        loginTime,
        logoutTime,
        workDescription,
        tasksAssigned,
        tasksCompleted: completed,
        tasksPending: pending,
        workInProgress: inProgress,
        employeeRemarks: String(req.body.employeeRemarks || '').trim(),
        attachments: uploadedFiles,
        status: REPORT_STATUS.SUBMITTED,
        submittedAt: new Date(),
      });
    }

    await syncReportTasks({
      report,
      employeeId,
      userId: req.user._id,
      reportDate,
      completed,
      pending,
      inProgress,
    });

    // Also update attendance record's login/logout if provided
    if (loginTime || logoutTime) {
      const existingAtt = await Attendance.findOne({ employee: employeeId, date: reportDate });
      const effLogin = loginTime || existingAtt?.loginTime || '';
      const effLogout = logoutTime || existingAtt?.logoutTime || '';
      const duration = calculateMinutesBetween(effLogin, effLogout);

      await Attendance.findOneAndUpdate(
        { employee: employeeId, date: reportDate },
        {
          employee: employeeId,
          date: reportDate,
          loginTime: effLogin,
          logoutTime: effLogout,
          workDurationMinutes: duration,
          status: existingAtt?.status || ATTENDANCE_STATUS.PRESENT,
          markedBy: req.user._id,
        },
        { upsert: true, new: true }
      );
    }

    const populated = await DailyWorkReport.findById(report._id).populate(
      'employee',
      'employeeId name department designation'
    );

    res.status(isUpdate ? 200 : 201).json({
      success: true,
      message: isUpdate
        ? `Daily work report for ${reportDate} updated successfully.`
        : `Daily work report for ${reportDate} submitted successfully.`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
};

const getMyReports = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    const { startDate, endDate } = req.query;
    const filter = { employee: employeeId };
    if (startDate || endDate) {
      filter.reportDate = {};
      if (startDate) filter.reportDate.$gte = startDate;
      if (endDate) filter.reportDate.$lte = endDate;
    }

    const reports = await DailyWorkReport.find(filter)
      .populate('employee', 'employeeId name department designation')
      .populate('managerReviewedBy', 'fullName')
      .sort({ reportDate: -1 })
      .lean();

    res.json({ success: true, count: reports.length, data: reports });
  } catch (err) {
    next(err);
  }
};

const getAllReports = async (req, res, next) => {
  try {
    const { employeeId, startDate, endDate, status, shop } = req.query;
    const scopedShop = getScopedShop(req.user, shop);
    const filter = {};
    if (scopedShop) {
      const shopEmps = await Employee.find({ shop: scopedShop }).select('_id').lean();
      const shopEmpIds = shopEmps.map((e) => e._id);
      if (employeeId && employeeId !== 'all') {
        filter.employee = shopEmpIds.some((id) => String(id) === String(employeeId)) ? employeeId : null;
      } else {
        filter.employee = { $in: shopEmpIds };
      }
    } else if (employeeId && employeeId !== 'all') {
      filter.employee = employeeId;
    }
    if (status && status !== 'all') filter.status = status;
    if (startDate || endDate) {
      filter.reportDate = {};
      if (startDate) filter.reportDate.$gte = startDate;
      if (endDate) filter.reportDate.$lte = endDate;
    }

    const reports = await DailyWorkReport.find(filter)
      .populate('employee', 'employeeId name department shop designation')
      .populate('managerReviewedBy', 'fullName')
      .sort({ reportDate: -1, submittedAt: -1 })
      .lean();

    res.json({ success: true, count: reports.length, data: reports });
  } catch (err) {
    next(err);
  }
};

const getReportById = async (req, res, next) => {
  try {
    const report = await DailyWorkReport.findById(req.params.id)
      .populate('employee', 'employeeId name email phone department shop designation')
      .populate('managerReviewedBy', 'fullName role')
      .lean();

    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    if (!assertEmployeeInScope(req.user, report.employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to view this report.',
      });
    }

    res.json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
};

const addManagerRemarks = async (req, res, next) => {
  try {
    const { managerRemarks } = req.body;
    const report = await DailyWorkReport.findById(req.params.id).populate('employee', 'shop');
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }
    if (!assertEmployeeInScope(req.user, report.employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only review reports for your own shop.',
      });
    }

    report.managerRemarks = String(managerRemarks || '').trim();
    report.managerReviewedBy = req.user._id;
    report.managerReviewedAt = new Date();
    report.status = REPORT_STATUS.REVIEWED;
    await report.save();

    const populated = await DailyWorkReport.findById(report._id)
      .populate('employee', 'employeeId name department shop designation')
      .populate('managerReviewedBy', 'fullName');

    res.json({
      success: true,
      message: 'Manager remarks saved.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
};

const getNotSubmittedEmployees = async (req, res, next) => {
  try {
    const targetDate = isValidDateString(req.query.date) ? req.query.date : formatDateISO();
    const scopedShop = getScopedShop(req.user, req.query.shop);
    const empFilter = { status: EMPLOYEE_STATUS.ACTIVE };
    if (scopedShop) empFilter.shop = scopedShop;

    const employees = await Employee.find(empFilter).sort({ employeeId: 1 }).lean();
    const empIds = employees.map((e) => e._id);
    const submittedReports = await DailyWorkReport.find({
      employee: { $in: empIds },
      reportDate: targetDate,
    })
      .select('employee')
      .lean();

    const submittedIds = new Set(submittedReports.map((r) => String(r.employee)));
    const notSubmitted = employees.filter((e) => !submittedIds.has(String(e._id)));

    res.json({
      success: true,
      date: targetDate,
      shopScope: scopedShop || 'All Shops',
      totalActive: employees.length,
      submittedCount: submittedIds.size,
      notSubmittedCount: notSubmitted.length,
      data: notSubmitted,
    });
  } catch (err) {
    next(err);
  }
};

const getReportPreview = async (req, res, next) => {
  try {
    const { reportType, employeeId, startDate, endDate, shop } = req.query;
    const scopedShop = getScopedShop(req.user, shop);
    if (req.user.role === ROLES.ADMIN && employeeId && employeeId !== 'all') {
      const empDoc = await Employee.findById(employeeId).lean();
      if (!empDoc || !assertEmployeeInScope(req.user, empDoc)) {
        return res.status(403).json({ success: false, message: 'Access denied for this employee.' });
      }
    }
    const data = await buildReportData({ reportType, employeeId, startDate, endDate, shop: scopedShop });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

const downloadPDF = async (req, res, next) => {
  try {
    const { reportType, employeeId, startDate, endDate, shop } = req.query;
    const scopedShop = getScopedShop(req.user, shop);
    if (req.user.role === ROLES.ADMIN && employeeId && employeeId !== 'all') {
      const empDoc = await Employee.findById(employeeId).lean();
      if (!empDoc || !assertEmployeeInScope(req.user, empDoc)) {
        return res.status(403).json({ success: false, message: 'Access denied for this employee.' });
      }
    }
    const data = await buildReportData({ reportType, employeeId, startDate, endDate, shop: scopedShop });
    const pdfBuffer = await generateReportPDF(data);

    const safeType = String(data.reportType).replace(/[^a-z0-9_]/gi, '_');
    const filename = `NexaShift_${safeType}_${data.dateRange.startDate}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
};

const exportExcel = async (req, res, next) => {
  try {
    const { reportType, employeeId, startDate, endDate, shop } = req.query;
    const scopedShop = getScopedShop(req.user, shop);
    if (req.user.role === ROLES.ADMIN && employeeId && employeeId !== 'all') {
      const empDoc = await Employee.findById(employeeId).lean();
      if (!empDoc || !assertEmployeeInScope(req.user, empDoc)) {
        return res.status(403).json({ success: false, message: 'Access denied for this employee.' });
      }
    }
    const data = await buildReportData({ reportType, employeeId, startDate, endDate, shop: scopedShop });
    const excelBuffer = await generateReportExcel(data);

    const safeType = String(data.reportType).replace(/[^a-z0-9_]/gi, '_');
    const filename = `NexaShift_${safeType}_${data.dateRange.startDate}.xlsx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', excelBuffer.length);
    res.send(excelBuffer);
  } catch (err) {
    next(err);
  }
};

const downloadAttachment = async (req, res, next) => {
  try {
    const { id, filename } = req.params;
    const report = await DailyWorkReport.findById(id).populate('employee', 'shop').lean();
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }

    if (!assertEmployeeInScope(req.user, report.employee)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const safeFilename = path.basename(filename);
    const attachment = (report.attachments || []).find((a) => a.filename === safeFilename);
    if (!attachment) {
      return res.status(404).json({ success: false, message: 'Attachment not found on this report.' });
    }

    const filePath = path.resolve(uploadDir, safeFilename);
    if (!filePath.startsWith(uploadDir) || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'File not found on server.' });
    }

    res.download(filePath, attachment.originalName);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  submitDailyReport,
  getMyReports,
  getAllReports,
  getReportById,
  addManagerRemarks,
  getNotSubmittedEmployees,
  getReportPreview,
  downloadPDF,
  exportExcel,
  downloadAttachment,
};
