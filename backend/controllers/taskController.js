const { newId, query, mapTask } = require('../utils/pgStore');
const { ROLES, TASK_STATUS } = require('../config/constants');
const { formatDateISO } = require('../utils/dateUtils');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');

const getTasks = async (req, res, next) => {
  try {
    const { employeeId, status, priority, startDate, endDate, search, shop } = req.query;
    const conds = [];
    const params = [];

    if (req.user.role === ROLES.EMPLOYEE) {
      params.push(req.user.employee?._id || req.user.employee);
      conds.push(`t.employee_id = $${params.length}`);
    } else {
      const scopedShop = getScopedShop(req.user, shop);
      if (scopedShop) {
        params.push(scopedShop);
        conds.push(`e.shop = $${params.length}`);
      }
      if (employeeId && employeeId !== 'all') {
        params.push(employeeId);
        conds.push(`t.employee_id = $${params.length}`);
      }
    }

    if (status && status !== 'all') {
      params.push(status);
      conds.push(`t.status = $${params.length}`);
    }
    if (priority && priority !== 'all') {
      params.push(priority);
      conds.push(`t.priority = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      conds.push(`t.assigned_date >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      conds.push(`t.assigned_date <= $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim().toLowerCase()}%`);
      const p = `$${params.length}`;
      conds.push(`(LOWER(t.title) LIKE ${p} OR LOWER(t.description) LIKE ${p})`);
    }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const r = await query(
      `SELECT t.*, e.id AS e_id, e.employee_id AS e_employee_id, e.name AS e_name, e.department AS e_department, e.shop AS e_shop, e.designation AS e_designation,
              u.id AS u_id, u.full_name AS u_full_name, u.role AS u_role
       FROM tasks t
       JOIN employees e ON t.employee_id = e.id
       LEFT JOIN users u ON t.created_by = u.id
       ${where}
       ORDER BY t.assigned_date DESC, t.created_at DESC`,
      params
    );

    const tasks = r.rows.map((row) =>
      mapTask(
        row,
        {
          _id: row.e_id,
          employeeId: row.e_employee_id,
          name: row.e_name,
          department: row.e_department,
          shop: row.e_shop,
          designation: row.e_designation,
        },
        row.u_id ? { _id: row.u_id, fullName: row.u_full_name, role: row.u_role } : null
      )
    );

    res.json({
      success: true,
      summary: {
        total: tasks.length,
        completed: tasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length,
        inProgress: tasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length,
        pending: tasks.filter((t) => t.status === TASK_STATUS.PENDING).length,
      },
      data: tasks,
    });
  } catch (err) {
    next(err);
  }
};

const createTask = async (req, res, next) => {
  try {
    const { employeeId, title, description, status, priority, assignedDate, dueDate } = req.body;
    const targetEmployee =
      req.user.role === ROLES.EMPLOYEE
        ? req.user.employee?._id || req.user.employee
        : employeeId;

    if (!targetEmployee) {
      return res.status(400).json({ success: false, message: 'Employee reference is required.' });
    }

    const empRes = await query('SELECT * FROM employees WHERE id = $1', [targetEmployee]);
    const empRow = empRes.rows[0];
    if (!empRow) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    if (req.user.role === ROLES.ADMIN && empRow.shop !== req.user.shop) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only assign tasks to employees in your own shop.',
      });
    }

    const taskStatus = status || TASK_STATUS.PENDING;
    const ins = await query(
      `INSERT INTO tasks (id, employee_id, title, description, status, priority, assigned_date, due_date, completed_at, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        newId(),
        targetEmployee,
        title.trim(),
        (description || '').trim(),
        taskStatus,
        priority || 'Medium',
        assignedDate || formatDateISO(),
        dueDate || '',
        taskStatus === TASK_STATUS.COMPLETED ? new Date() : null,
        req.user._id,
      ]
    );

    const populated = mapTask(
      ins.rows[0],
      { _id: empRow.id, employeeId: empRow.employee_id, name: empRow.name, department: empRow.department, designation: empRow.designation },
      { _id: req.user._id, fullName: req.user.fullName, role: req.user.role }
    );

    res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const r = await query(
      `SELECT t.*, e.id AS e_id, e.shop AS e_shop, e.employee_id AS e_employee_id, e.name AS e_name, e.department AS e_department, e.designation AS e_designation
       FROM tasks t JOIN employees e ON t.employee_id = e.id WHERE t.id = $1`,
      [req.params.id]
    );
    const existing = r.rows[0];
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    if (!assertEmployeeInScope(req.user, { _id: existing.e_id, shop: existing.e_shop })) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const { title, description, status, priority, assignedDate, dueDate, employeeId } = req.body;
    const nextTitle = title !== undefined ? title.trim() : existing.title;
    const nextDesc = description !== undefined ? description.trim() : existing.description;
    const nextStatus = status !== undefined && Object.values(TASK_STATUS).includes(status) ? status : existing.status;
    const nextPriority = priority !== undefined ? priority : existing.priority;
    const nextAssigned = assignedDate !== undefined ? assignedDate : existing.assigned_date;
    const nextDue = dueDate !== undefined ? dueDate : existing.due_date;
    const nextEmp = req.user.role === ROLES.MD && employeeId ? employeeId : existing.employee_id;
    const nextCompletedAt =
      nextStatus === TASK_STATUS.COMPLETED ? existing.completed_at || new Date() : null;

    const upd = await query(
      `UPDATE tasks SET title=$1, description=$2, status=$3, priority=$4, assigned_date=$5, due_date=$6, employee_id=$7, completed_at=$8, updated_at=NOW()
       WHERE id=$9 RETURNING *`,
      [nextTitle, nextDesc, nextStatus, nextPriority, nextAssigned, nextDue, nextEmp, nextCompletedAt, req.params.id]
    );

    res.json({
      success: true,
      message: 'Task updated successfully.',
      data: mapTask(upd.rows[0], {
        _id: existing.e_id,
        employeeId: existing.e_employee_id,
        name: existing.e_name,
        department: existing.e_department,
        designation: existing.e_designation,
      }),
    });
  } catch (err) {
    next(err);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    const r = await query(
      'SELECT t.id, e.id AS e_id, e.shop AS e_shop FROM tasks t JOIN employees e ON t.employee_id = e.id WHERE t.id = $1',
      [req.params.id]
    );
    const existing = r.rows[0];
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }
    if (!assertEmployeeInScope(req.user, { _id: existing.e_id, shop: existing.e_shop })) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    await query('DELETE FROM tasks WHERE id = $1', [req.params.id]);
    res.json({ success: true, message: 'Task deleted successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getTasks,
  createTask,
  updateTask,
  deleteTask,
};
