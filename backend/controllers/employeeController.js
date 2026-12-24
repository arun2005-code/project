const bcrypt = require('bcryptjs');
const {
  newId,
  query,
  mapEmployee,
  mapAttendance,
  mapTask,
  mapReport,
} = require('../utils/pgStore');
const { ROLES, EMPLOYEE_STATUS, TASK_STATUS } = require('../config/constants');
const { formatDateISO, getMonthRange, getWorkingDaysInRange } = require('../utils/dateUtils');
const { computeTaskProductivity } = require('../utils/reportDataService');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');

const AVATAR_COLORS = ['#1D4ED8', '#0284C7', '#0F766E', '#4F46E5', '#2563EB', '#0369A1', '#1E40AF', '#0E7490'];

const getAllEmployees = async (req, res, next) => {
  try {
    const { search, department, status, shop } = req.query;
    const conditions = [];
    const params = [];

    const scopedShop = getScopedShop(req.user, shop);
    if (scopedShop) {
      params.push(scopedShop);
      conditions.push(`e.shop = $${params.length}`);
    }
    if (department && department !== 'all') {
      params.push(department);
      conditions.push(`e.department = $${params.length}`);
    }
    if (status && status !== 'all') {
      params.push(status);
      conditions.push(`e.status = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      const p = `$${params.length}`;
      conditions.push(`(LOWER(e.name) LIKE ${p} OR LOWER(e.employee_id) LIKE ${p} OR LOWER(e.email) LIKE ${p} OR LOWER(e.designation) LIKE ${p} OR LOWER(e.department) LIKE ${p} OR LOWER(e.shop) LIKE ${p})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const empRes = await query(
      `SELECT e.*, u.id AS u_id, u.username AS u_username, u.email AS u_email, u.is_active AS u_is_active, u.last_login AS u_last_login, u.role AS u_role
       FROM employees e LEFT JOIN users u ON u.employee_id = e.id
       ${where}
       ORDER BY e.employee_id ASC`,
      params
    );

    const employees = empRes.rows.map((r) => ({
      ...mapEmployee(r),
      user: r.u_id
        ? {
            _id: r.u_id,
            username: r.u_username,
            email: r.u_email,
            isActive: r.u_is_active,
            lastLogin: r.u_last_login,
            role: r.u_role,
          }
        : null,
    }));

    const today = formatDateISO();
    const empIds = employees.map((e) => e._id);
    if (!empIds.length) {
      return res.json({ success: true, count: 0, data: [] });
    }

    const [attRes, repRes, taskRes] = await Promise.all([
      query('SELECT * FROM attendances WHERE employee_id = ANY($1) AND date = $2', [empIds, today]),
      query('SELECT * FROM daily_work_reports WHERE employee_id = ANY($1) AND report_date = $2', [empIds, today]),
      query('SELECT employee_id, status FROM tasks WHERE employee_id = ANY($1)', [empIds]),
    ]);

    const attMap = new Map(attRes.rows.map((a) => [a.employee_id, a]));
    const repMap = new Map(repRes.rows.map((r) => [r.employee_id, r]));

    const enriched = employees.map((emp) => {
      const tasks = taskRes.rows.filter((t) => t.employee_id === emp._id);
      return {
        ...emp,
        todayAttendance: attMap.get(emp._id)?.status || 'Not Marked',
        todayReportStatus: repMap.get(emp._id)?.status || 'Not Submitted',
        taskSummary: {
          completed: tasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length,
          inProgress: tasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length,
          pending: tasks.filter((t) => t.status === TASK_STATUS.PENDING).length,
        },
      };
    });

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (err) {
    next(err);
  }
};

const getEmployeeById = async (req, res, next) => {
  try {
    const empRes = await query(
      `SELECT e.*, u.id AS u_id, u.username AS u_username, u.email AS u_email, u.is_active AS u_is_active, u.last_login AS u_last_login
       FROM employees e LEFT JOIN users u ON u.employee_id = e.id WHERE e.id = $1`,
      [req.params.id]
    );
    const row = empRes.rows[0];
    if (!row) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    const employee = {
      ...mapEmployee(row),
      user: row.u_id
        ? {
            _id: row.u_id,
            username: row.u_username,
            email: row.u_email,
            isActive: row.u_is_active,
            lastLogin: row.u_last_login,
          }
        : null,
    };

    if (!assertEmployeeInScope(req.user, employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view employees in your own shop.',
      });
    }

    const monthRange = getMonthRange();
    const today = formatDateISO();
    const effectiveEnd = monthRange.endDate > today ? today : monthRange.endDate;
    const expectedDays = getWorkingDaysInRange(monthRange.startDate, effectiveEnd).length || 1;

    const [attRes, repRes, taskRes] = await Promise.all([
      query('SELECT * FROM attendances WHERE employee_id = $1 ORDER BY date DESC LIMIT 30', [employee._id]),
      query(
        `SELECT r.*, u.full_name AS reviewer_name FROM daily_work_reports r
         LEFT JOIN users u ON r.manager_reviewed_by = u.id
         WHERE r.employee_id = $1 ORDER BY r.report_date DESC LIMIT 30`,
        [employee._id]
      ),
      query('SELECT * FROM tasks WHERE employee_id = $1 ORDER BY assigned_date DESC, created_at DESC LIMIT 50', [
        employee._id,
      ]),
    ]);

    const attendance = attRes.rows.map((a) => mapAttendance(a));
    const reports = repRes.rows.map((r) =>
      mapReport(r, null, r.reviewer_name ? { _id: r.manager_reviewed_by, fullName: r.reviewer_name } : null)
    );
    const tasks = taskRes.rows.map((t) => mapTask(t));

    const monthReports = reports.filter((r) => r.reportDate >= monthRange.startDate && r.reportDate <= monthRange.endDate);
    const completed = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
    const inProgress = tasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;
    const pending = tasks.filter((t) => t.status === TASK_STATUS.PENDING).length;

    const metrics = computeTaskProductivity({
      completed,
      inProgress,
      pending,
      assigned: tasks.length,
      submittedReports: monthReports.length,
      expectedDays,
    });

    res.json({
      success: true,
      data: {
        employee,
        stats: {
          ...metrics,
          completed,
          inProgress,
          pending,
          presentDays: attendance.filter((a) => a.status === 'Present' || a.status === 'Late' || a.status === 'Half Day').length,
          absentDays: attendance.filter((a) => a.status === 'Absent').length,
          reportsSubmitted: reports.length,
        },
        attendance,
        reports,
        tasks,
      },
    });
  } catch (err) {
    next(err);
  }
};

const createEmployee = async (req, res, next) => {
  try {
    const {
      employeeId,
      name,
      email,
      phone,
      department,
      shop,
      designation,
      joiningDate,
      baseSalary,
      fineAmount,
      fineReason,
      username,
      password,
    } = req.body;

    const assignedShop = req.user.role === ROLES.ADMIN ? req.user.shop : (shop || 'Chennai Shop (T. Nagar)').trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = (username || normalizedEmail.split('@')[0]).trim().toLowerCase();
    const normalizedEmpId = employeeId.trim().toUpperCase();

    const dupEmp = await query('SELECT id FROM employees WHERE employee_id = $1 OR LOWER(email) = $2', [
      normalizedEmpId,
      normalizedEmail,
    ]);
    if (dupEmp.rows.length) {
      return res.status(409).json({
        success: false,
        message: 'An employee with this Employee ID or email already exists.',
      });
    }

    const dupUser = await query('SELECT id FROM users WHERE LOWER(username) = $1 OR LOWER(email) = $2', [
      normalizedUsername,
      normalizedEmail,
    ]);
    if (dupUser.rows.length) {
      return res.status(409).json({
        success: false,
        message: 'A login account with this username or email already exists.',
      });
    }

    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const empUuid = newId();
    const userUuid = newId();

    const empInsert = await query(
      `INSERT INTO employees (id, employee_id, name, email, phone, department, shop, designation, joining_date, base_salary, fine_amount, fine_reason, status, avatar_color)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        empUuid,
        normalizedEmpId,
        name.trim(),
        normalizedEmail,
        phone.trim(),
        department.trim(),
        assignedShop,
        designation.trim(),
        joiningDate ? new Date(joiningDate) : new Date(),
        Number(baseSalary) >= 0 ? Number(baseSalary) : 35000,
        Number(fineAmount) >= 0 ? Number(fineAmount) : 0,
        (fineReason || '').trim(),
        EMPLOYEE_STATUS.ACTIVE,
        color,
      ]
    );

    const hashed = await bcrypt.hash(password || 'Employee@2026', 12);
    const userInsert = await query(
      `INSERT INTO users (id, username, email, password, full_name, role, shop, employee_id, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id, username, email, is_active, last_login, role`,
      [userUuid, normalizedUsername, normalizedEmail, hashed, name.trim(), ROLES.EMPLOYEE, assignedShop, empUuid, true]
    );

    const result = {
      ...mapEmployee(empInsert.rows[0]),
      user: {
        _id: userInsert.rows[0].id,
        username: userInsert.rows[0].username,
        email: userInsert.rows[0].email,
        isActive: userInsert.rows[0].is_active,
        lastLogin: userInsert.rows[0].last_login,
        role: userInsert.rows[0].role,
      },
    };

    res.status(201).json({
      success: true,
      message: `Employee ${result.name} (${result.employeeId}) created successfully.`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

const updateEmployee = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      department,
      shop,
      designation,
      joiningDate,
      status,
      baseSalary,
      fineAmount,
      fineReason,
      username,
    } = req.body;

    const existingRes = await query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    const mappedExisting = mapEmployee(existing);
    if (!assertEmployeeInScope(req.user, mappedExisting)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only manage employees in your own shop.',
      });
    }

    const nextName = name !== undefined ? name.trim() : existing.name;
    const nextEmail = email !== undefined ? email.trim().toLowerCase() : existing.email;
    const nextPhone = phone !== undefined ? phone.trim() : existing.phone;
    const nextDept = department !== undefined ? department.trim() : existing.department;
    const nextShop = req.user.role === ROLES.MD && shop !== undefined && shop.trim() ? shop.trim() : existing.shop;
    const nextDesig = designation !== undefined ? designation.trim() : existing.designation;
    const nextJoin = joiningDate !== undefined ? new Date(joiningDate) : existing.joining_date;
    const nextBase = baseSalary !== undefined && Number(baseSalary) >= 0 ? Number(baseSalary) : existing.base_salary;
    const nextFine = fineAmount !== undefined && Number(fineAmount) >= 0 ? Number(fineAmount) : existing.fine_amount;
    const nextFineReason = fineReason !== undefined ? String(fineReason).trim() : existing.fine_reason;
    const nextStatus = status !== undefined && Object.values(EMPLOYEE_STATUS).includes(status) ? status : existing.status;

    const upd = await query(
      `UPDATE employees SET name=$1, email=$2, phone=$3, department=$4, shop=$5, designation=$6, joining_date=$7,
       base_salary=$8, fine_amount=$9, fine_reason=$10, status=$11, updated_at=NOW() WHERE id=$12 RETURNING *`,
      [nextName, nextEmail, nextPhone, nextDept, nextShop, nextDesig, nextJoin, nextBase, nextFine, nextFineReason, nextStatus, req.params.id]
    );

    await query(
      `UPDATE users SET full_name=$1, email=$2, shop=$3, is_active=$4,
       username = COALESCE(NULLIF($5, ''), username), updated_at=NOW()
       WHERE employee_id=$6`,
      [nextName, nextEmail, nextShop, nextStatus === EMPLOYEE_STATUS.ACTIVE, username ? username.trim().toLowerCase() : '', req.params.id]
    );

    const uRes = await query('SELECT id, username, email, is_active, last_login, role FROM users WHERE employee_id = $1', [req.params.id]);
    const uRow = uRes.rows[0];
    res.json({
      success: true,
      message: 'Employee updated successfully.',
      data: {
        ...mapEmployee(upd.rows[0]),
        user: uRow
          ? { _id: uRow.id, username: uRow.username, email: uRow.email, isActive: uRow.is_active, lastLogin: uRow.last_login, role: uRow.role }
          : null,
      },
    });
  } catch (err) {
    next(err);
  }
};

const toggleEmployeeStatus = async (req, res, next) => {
  try {
    const existingRes = await query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    if (!assertEmployeeInScope(req.user, mapEmployee(existing))) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only manage employees in your own shop.',
      });
    }

    const nextStatus = existing.status === EMPLOYEE_STATUS.ACTIVE ? EMPLOYEE_STATUS.INACTIVE : EMPLOYEE_STATUS.ACTIVE;
    const upd = await query('UPDATE employees SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *', [nextStatus, req.params.id]);
    await query('UPDATE users SET is_active=$1, updated_at=NOW() WHERE employee_id=$2', [nextStatus === EMPLOYEE_STATUS.ACTIVE, req.params.id]);

    res.json({
      success: true,
      message: `Employee account ${nextStatus === EMPLOYEE_STATUS.ACTIVE ? 'activated' : 'deactivated'}.`,
      data: mapEmployee(upd.rows[0]),
    });
  } catch (err) {
    next(err);
  }
};

const resetEmployeePassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    const existingRes = await query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Employee login account not found.' });
    }
    if (!assertEmployeeInScope(req.user, mapEmployee(existing))) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only reset passwords for employees in your own shop.',
      });
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password=$1, updated_at=NOW() WHERE employee_id=$2', [hashed, req.params.id]);

    res.json({
      success: true,
      message: `Password reset successfully for ${existing.name}.`,
    });
  } catch (err) {
    next(err);
  }
};

const deleteEmployee = async (req, res, next) => {
  try {
    const existingRes = await query('SELECT * FROM employees WHERE id = $1', [req.params.id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    if (!assertEmployeeInScope(req.user, mapEmployee(existing))) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only manage employees in your own shop.',
      });
    }

    if (req.query.permanent === 'true') {
      await query('DELETE FROM users WHERE employee_id = $1', [req.params.id]);
      await query('DELETE FROM employees WHERE id = $1', [req.params.id]);
      return res.json({ success: true, message: 'Employee and related records permanently deleted.' });
    }

    await query('UPDATE employees SET status=$1, updated_at=NOW() WHERE id=$2', [EMPLOYEE_STATUS.INACTIVE, req.params.id]);
    await query('UPDATE users SET is_active=false, updated_at=NOW() WHERE employee_id=$1', [req.params.id]);
    res.json({ success: true, message: 'Employee account deactivated.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  toggleEmployeeStatus,
  resetEmployeePassword,
  deleteEmployee,
};
