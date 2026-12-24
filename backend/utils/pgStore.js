const crypto = require('crypto');
const { query } = require('../config/db');

const newId = () => crypto.randomUUID();

const mapEmployee = (r) => {
  if (!r) return null;
  return {
    _id: r.id,
    id: r.id,
    employeeId: r.employee_id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    department: r.department,
    shop: r.shop,
    designation: r.designation,
    joiningDate: r.joining_date,
    status: r.status,
    baseSalary: Number(r.base_salary ?? 35000),
    fineAmount: Number(r.fine_amount ?? 0),
    fineReason: r.fine_reason || '',
    avatarColor: r.avatar_color || '#2563EB',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

const mapUser = (r, employeeObj = null, includePassword = false) => {
  if (!r) return null;
  const obj = {
    _id: r.id,
    id: r.id,
    username: r.username,
    email: r.email,
    fullName: r.full_name,
    role: r.role,
    shop: r.shop || '',
    employee: employeeObj || r.employee_id || null,
    isActive: Boolean(r.is_active),
    lastLogin: r.last_login,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
  if (includePassword) obj.password = r.password;
  return obj;
};

const mapAttendance = (r, empObj = null) => {
  if (!r) return null;
  return {
    _id: r.id,
    id: r.id,
    employee: empObj || r.employee_id,
    date: r.date,
    loginTime: r.login_time || '',
    logoutTime: r.logout_time || '',
    workDurationMinutes: Number(r.work_duration_minutes || 0),
    status: r.status,
    notes: r.notes || '',
    markedBy: r.marked_by || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

const mapTask = (r, empObj = null, createdByObj = null) => {
  if (!r) return null;
  return {
    _id: r.id,
    id: r.id,
    employee: empObj || r.employee_id,
    report: r.report_id || null,
    title: r.title,
    description: r.description || '',
    status: r.status,
    priority: r.priority || 'Medium',
    assignedDate: r.assigned_date,
    dueDate: r.due_date || '',
    completedAt: r.completed_at,
    createdBy: createdByObj || r.created_by || null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

const mapReport = (r, empObj = null, reviewerObj = null) => {
  if (!r) return null;
  return {
    _id: r.id,
    id: r.id,
    employee: empObj || r.employee_id,
    reportDate: r.report_date,
    loginTime: r.login_time || '',
    logoutTime: r.logout_time || '',
    workDescription: r.work_description,
    tasksAssigned: Number(r.tasks_assigned || 0),
    tasksCompleted: Array.isArray(r.tasks_completed) ? r.tasks_completed : [],
    tasksPending: Array.isArray(r.tasks_pending) ? r.tasks_pending : [],
    workInProgress: Array.isArray(r.work_in_progress) ? r.work_in_progress : [],
    employeeRemarks: r.employee_remarks || '',
    managerRemarks: r.manager_remarks || '',
    managerReviewedBy: reviewerObj || r.manager_reviewed_by || null,
    managerReviewedAt: r.manager_reviewed_at,
    attachments: Array.isArray(r.attachments) ? r.attachments : [],
    status: r.status,
    submittedAt: r.submitted_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

const mapRequest = (r, empObj = null, responderObj = null) => {
  if (!r) return null;
  return {
    _id: r.id,
    id: r.id,
    employee: empObj || r.employee_id,
    shop: r.shop,
    type: r.type,
    subject: r.subject,
    message: r.message,
    startDate: r.start_date || '',
    endDate: r.end_date || '',
    priority: r.priority || 'Medium',
    status: r.status,
    adminResponse: r.admin_response || '',
    respondedBy: responderObj || r.responded_by || null,
    respondedAt: r.responded_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

const findUserWithEmployee = async ({ id, identifier }) => {
  const sql = id
    ? `SELECT u.*, e.id AS e_id, e.employee_id AS e_employee_id, e.name AS e_name, e.email AS e_email,
              e.phone AS e_phone, e.department AS e_department, e.shop AS e_shop, e.designation AS e_designation,
              e.joining_date AS e_joining_date, e.status AS e_status, e.base_salary AS e_base_salary,
              e.fine_amount AS e_fine_amount, e.fine_reason AS e_fine_reason, e.avatar_color AS e_avatar_color
       FROM users u LEFT JOIN employees e ON u.employee_id = e.id WHERE u.id = $1 LIMIT 1`
    : `SELECT u.*, e.id AS e_id, e.employee_id AS e_employee_id, e.name AS e_name, e.email AS e_email,
              e.phone AS e_phone, e.department AS e_department, e.shop AS e_shop, e.designation AS e_designation,
              e.joining_date AS e_joining_date, e.status AS e_status, e.base_salary AS e_base_salary,
              e.fine_amount AS e_fine_amount, e.fine_reason AS e_fine_reason, e.avatar_color AS e_avatar_color
       FROM users u LEFT JOIN employees e ON u.employee_id = e.id
       WHERE LOWER(u.username) = $1 OR LOWER(u.email) = $1 LIMIT 1`;

  const res = await query(sql, [id || String(identifier || '').trim().toLowerCase()]);
  const row = res.rows[0];
  if (!row) return null;

  const emp = row.e_id
    ? {
        _id: row.e_id,
        id: row.e_id,
        employeeId: row.e_employee_id,
        name: row.e_name,
        email: row.e_email,
        phone: row.e_phone,
        department: row.e_department,
        shop: row.e_shop,
        designation: row.e_designation,
        joiningDate: row.e_joining_date,
        status: row.e_status,
        baseSalary: Number(row.e_base_salary ?? 35000),
        fineAmount: Number(row.e_fine_amount ?? 0),
        fineReason: row.e_fine_reason || '',
        avatarColor: row.e_avatar_color,
      }
    : null;

  return mapUser(row, emp, true);
};

module.exports = {
  newId,
  query,
  mapEmployee,
  mapUser,
  mapAttendance,
  mapTask,
  mapReport,
  mapRequest,
  findUserWithEmployee,
};
