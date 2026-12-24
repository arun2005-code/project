const path = require('path');
const fs = require('fs');
const { newId, query, mapReport, mapEmployee } = require('../utils/pgStore');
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

const syncReportTasks = async ({ reportId, employeeId, userId, reportDate, completed, pending, inProgress }) => {
  await query('DELETE FROM tasks WHERE report_id = $1', [reportId]);

  const createBatch = async (items, status) => {
    const results = [];
    for (const item of items) {
      const tid = newId();
      await query(
        `INSERT INTO tasks (id, employee_id, report_id, title, description, priority, status, assigned_date, completed_at, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [tid, employeeId, reportId, item.title, item.description, item.priority, status, reportDate, status === TASK_STATUS.COMPLETED ? new Date() : null, userId]
      );
      results.push({ title: item.title, description: item.description, priority: item.priority, taskRef: tid });
    }
    return results;
  };

  const [syncedCompleted, syncedPending, syncedInProgress] = await Promise.all([
    createBatch(completed, TASK_STATUS.COMPLETED),
    createBatch(pending, TASK_STATUS.PENDING),
    createBatch(inProgress, TASK_STATUS.IN_PROGRESS),
  ]);

  await query(
    `UPDATE daily_work_reports SET tasks_completed=$1, tasks_pending=$2, work_in_progress=$3, updated_at=NOW() WHERE id=$4`,
    [JSON.stringify(syncedCompleted), JSON.stringify(syncedPending), JSON.stringify(syncedInProgress), reportId]
  );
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

    const existingRes = await query('SELECT * FROM daily_work_reports WHERE employee_id = $1 AND report_date = $2', [
      employeeId,
      reportDate,
    ]);
    const existing = existingRes.rows[0];
    const isUpdate = Boolean(existing);
    let reportId;

    if (existing) {
      reportId = existing.id;
      const mergedAttachments = [...(existing.attachments || []), ...uploadedFiles];
      const nextStatus = existing.status === REPORT_STATUS.REVIEWED ? REPORT_STATUS.SUBMITTED : existing.status;
      await query(
        `UPDATE daily_work_reports SET login_time=$1, logout_time=$2, work_description=$3, tasks_assigned=$4,
         employee_remarks=$5, attachments=$6, status=$7, submitted_at=NOW(), updated_at=NOW() WHERE id=$8`,
        [
          loginTime || existing.login_time,
          logoutTime || existing.logout_time,
          workDescription,
          tasksAssigned,
          String(req.body.employeeRemarks || '').trim(),
          JSON.stringify(mergedAttachments),
          nextStatus,
          reportId,
        ]
      );
    } else {
      reportId = newId();
      await query(
        `INSERT INTO daily_work_reports (id, employee_id, report_date, login_time, logout_time, work_description,
         tasks_assigned, tasks_completed, tasks_pending, work_in_progress, employee_remarks, attachments, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          reportId,
          employeeId,
          reportDate,
          loginTime,
          logoutTime,
          workDescription,
          tasksAssigned,
          JSON.stringify(completed),
          JSON.stringify(pending),
          JSON.stringify(inProgress),
          String(req.body.employeeRemarks || '').trim(),
          JSON.stringify(uploadedFiles),
          REPORT_STATUS.SUBMITTED,
        ]
      );
    }

    await syncReportTasks({
      reportId,
      employeeId,
      userId: req.user._id,
      reportDate,
      completed,
      pending,
      inProgress,
    });

    if (loginTime || logoutTime) {
      const attRes = await query('SELECT * FROM attendances WHERE employee_id = $1 AND date = $2', [employeeId, reportDate]);
      const existingAtt = attRes.rows[0];
      const effLogin = loginTime || existingAtt?.login_time || '';
      const effLogout = logoutTime || existingAtt?.logout_time || '';
      const duration = calculateMinutesBetween(effLogin, effLogout);

      await query(
        `INSERT INTO attendances (id, employee_id, date, login_time, logout_time, work_duration_minutes, status, marked_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (employee_id, date) DO UPDATE SET
           login_time=EXCLUDED.login_time, logout_time=EXCLUDED.logout_time,
           work_duration_minutes=EXCLUDED.work_duration_minutes, updated_at=NOW()`,
        [newId(), employeeId, reportDate, effLogin, effLogout, duration, existingAtt?.status || ATTENDANCE_STATUS.PRESENT, req.user._id]
      );
    }

    const popRes = await query(
      `SELECT r.*, e.id AS e_id, e.employee_id AS e_emp_id, e.name AS e_name, e.department AS e_dept, e.designation AS e_desig
       FROM daily_work_reports r JOIN employees e ON r.employee_id = e.id WHERE r.id = $1`,
      [reportId]
    );
    const row = popRes.rows[0];

    res.status(isUpdate ? 200 : 201).json({
      success: true,
      message: isUpdate
        ? `Daily work report for ${reportDate} updated successfully.`
        : `Daily work report for ${reportDate} submitted successfully.`,
      data: mapReport(row, {
        _id: row.e_id,
        employeeId: row.e_emp_id,
        name: row.e_name,
        department: row.e_dept,
        designation: row.e_desig,
      }),
    });
  } catch (err) {
    next(err);
  }
};

const getMyReports = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    const { startDate, endDate } = req.query;
    const conds = ['r.employee_id = $1'];
    const params = [employeeId];
    if (startDate) {
      params.push(startDate);
      conds.push(`r.report_date >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      conds.push(`r.report_date <= $${params.length}`);
    }
    const r = await query(
      `SELECT r.*, e.id AS e_id, e.employee_id AS e_emp_id, e.name AS e_name, e.department AS e_dept, e.designation AS e_desig,
              u.full_name AS reviewer_name
       FROM daily_work_reports r
       JOIN employees e ON r.employee_id = e.id
       LEFT JOIN users u ON r.manager_reviewed_by = u.id
       WHERE ${conds.join(' AND ')} ORDER BY r.report_date DESC`,
      params
    );
    const reports = r.rows.map((row) =>
      mapReport(
        row,
        { _id: row.e_id, employeeId: row.e_emp_id, name: row.e_name, department: row.e_dept, designation: row.e_desig },
        row.reviewer_name ? { _id: row.manager_reviewed_by, fullName: row.reviewer_name } : null
      )
    );
    res.json({ success: true, count: reports.length, data: reports });
  } catch (err) {
    next(err);
  }
};

const getAllReports = async (req, res, next) => {
  try {
    const { employeeId, startDate, endDate, status, shop } = req.query;
    const scopedShop = getScopedShop(req.user, shop);
    const conds = [];
    const params = [];
    if (scopedShop) {
      params.push(scopedShop);
      conds.push(`e.shop = $${params.length}`);
    }
    if (employeeId && employeeId !== 'all') {
      params.push(employeeId);
      conds.push(`r.employee_id = $${params.length}`);
    }
    if (status && status !== 'all') {
      params.push(status);
      conds.push(`r.status = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      conds.push(`r.report_date >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      conds.push(`r.report_date <= $${params.length}`);
    }
    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const r = await query(
      `SELECT r.*, e.id AS e_id, e.employee_id AS e_emp_id, e.name AS e_name, e.department AS e_dept, e.shop AS e_shop, e.designation AS e_desig,
              u.full_name AS reviewer_name
       FROM daily_work_reports r
       JOIN employees e ON r.employee_id = e.id
       LEFT JOIN users u ON r.manager_reviewed_by = u.id
       ${where} ORDER BY r.report_date DESC, r.submitted_at DESC`,
      params
    );
    const reports = r.rows.map((row) =>
      mapReport(
        row,
        { _id: row.e_id, employeeId: row.e_emp_id, name: row.e_name, department: row.e_dept, shop: row.e_shop, designation: row.e_desig },
        row.reviewer_name ? { _id: row.manager_reviewed_by, fullName: row.reviewer_name } : null
      )
    );
    res.json({ success: true, count: reports.length, data: reports });
  } catch (err) {
    next(err);
  }
};

const getReportById = async (req, res, next) => {
  try {
    const r = await query(
      `SELECT r.*, e.id AS e_id, e.employee_id AS e_emp_id, e.name AS e_name, e.email AS e_email, e.phone AS e_phone,
              e.department AS e_dept, e.shop AS e_shop, e.designation AS e_desig,
              u.full_name AS reviewer_name, u.role AS reviewer_role
       FROM daily_work_reports r
       JOIN employees e ON r.employee_id = e.id
       LEFT JOIN users u ON r.manager_reviewed_by = u.id
       WHERE r.id = $1`,
      [req.params.id]
    );
    const row = r.rows[0];
    if (!row) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }
    const empObj = {
      _id: row.e_id,
      employeeId: row.e_emp_id,
      name: row.e_name,
      email: row.e_email,
      phone: row.e_phone,
      department: row.e_dept,
      shop: row.e_shop,
      designation: row.e_desig,
    };
    if (!assertEmployeeInScope(req.user, empObj)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You do not have permission to view this report.',
      });
    }
    res.json({
      success: true,
      data: mapReport(
        row,
        empObj,
        row.reviewer_name ? { _id: row.manager_reviewed_by, fullName: row.reviewer_name, role: row.reviewer_role } : null
      ),
    });
  } catch (err) {
    next(err);
  }
};

const addManagerRemarks = async (req, res, next) => {
  try {
    const { managerRemarks } = req.body;
    const r = await query(
      `SELECT r.*, e.id AS e_id, e.shop AS e_shop, e.employee_id AS e_emp_id, e.name AS e_name, e.department AS e_dept, e.designation AS e_desig
       FROM daily_work_reports r JOIN employees e ON r.employee_id = e.id WHERE r.id = $1`,
      [req.params.id]
    );
    const row = r.rows[0];
    if (!row) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }
    const empObj = { _id: row.e_id, employeeId: row.e_emp_id, name: row.e_name, department: row.e_dept, shop: row.e_shop, designation: row.e_desig };
    if (!assertEmployeeInScope(req.user, empObj)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only review reports for your own shop.',
      });
    }

    const upd = await query(
      `UPDATE daily_work_reports SET manager_remarks=$1, manager_reviewed_by=$2, manager_reviewed_at=NOW(), status=$3, updated_at=NOW()
       WHERE id=$4 RETURNING *`,
      [String(managerRemarks || '').trim(), req.user._id, REPORT_STATUS.REVIEWED, req.params.id]
    );

    res.json({
      success: true,
      message: 'Manager remarks saved.',
      data: mapReport(upd.rows[0], empObj, { _id: req.user._id, fullName: req.user.fullName }),
    });
  } catch (err) {
    next(err);
  }
};

const getNotSubmittedEmployees = async (req, res, next) => {
  try {
    const targetDate = isValidDateString(req.query.date) ? req.query.date : formatDateISO();
    const scopedShop = getScopedShop(req.user, req.query.shop);
    const conds = ['status = $1'];
    const params = [EMPLOYEE_STATUS.ACTIVE];
    if (scopedShop) {
      params.push(scopedShop);
      conds.push(`shop = $${params.length}`);
    }

    const empRes = await query(`SELECT * FROM employees WHERE ${conds.join(' AND ')} ORDER BY employee_id ASC`, params);
    const employees = empRes.rows.map(mapEmployee);
    const empIds = employees.map((e) => e._id);
    const repRes = empIds.length
      ? await query('SELECT employee_id FROM daily_work_reports WHERE employee_id = ANY($1) AND report_date = $2', [
          empIds,
          targetDate,
        ])
      : { rows: [] };

    const submittedIds = new Set(repRes.rows.map((r) => r.employee_id));
    const notSubmitted = employees.filter((e) => !submittedIds.has(e._id));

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

const checkEmployeeInScopeForQuery = async (req, employeeId) => {
  if (req.user.role === ROLES.ADMIN && employeeId && employeeId !== 'all') {
    const r = await query('SELECT id, shop FROM employees WHERE id = $1', [employeeId]);
    const row = r.rows[0];
    if (!row || !assertEmployeeInScope(req.user, { _id: row.id, shop: row.shop })) {
      return false;
    }
  }
  return true;
};

const getReportPreview = async (req, res, next) => {
  try {
    const { reportType, employeeId, startDate, endDate, shop } = req.query;
    const scopedShop = getScopedShop(req.user, shop);
    if (!(await checkEmployeeInScopeForQuery(req, employeeId))) {
      return res.status(403).json({ success: false, message: 'Access denied for this employee.' });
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
    if (!(await checkEmployeeInScopeForQuery(req, employeeId))) {
      return res.status(403).json({ success: false, message: 'Access denied for this employee.' });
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
    if (!(await checkEmployeeInScopeForQuery(req, employeeId))) {
      return res.status(403).json({ success: false, message: 'Access denied for this employee.' });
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
    const r = await query(
      `SELECT r.attachments, e.id AS e_id, e.shop AS e_shop FROM daily_work_reports r
       JOIN employees e ON r.employee_id = e.id WHERE r.id = $1`,
      [id]
    );
    const row = r.rows[0];
    if (!row) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }
    if (!assertEmployeeInScope(req.user, { _id: row.e_id, shop: row.e_shop })) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const safeFilename = path.basename(filename);
    const attachment = (row.attachments || []).find((a) => a.filename === safeFilename);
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
