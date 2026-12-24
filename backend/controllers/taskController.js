const Task = require('../models/Task');
const Employee = require('../models/Employee');
const { ROLES, TASK_STATUS } = require('../config/constants');
const { formatDateISO } = require('../utils/dateUtils');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');

const getTasks = async (req, res, next) => {
  try {
    const { employeeId, status, priority, startDate, endDate, search, shop } = req.query;
    const filter = {};

    // Strict ownership enforcement for Employees, shop scope for Admin
    if (req.user.role === ROLES.EMPLOYEE) {
      filter.employee = req.user.employee?._id || req.user.employee;
    } else {
      const scopedShop = getScopedShop(req.user, shop);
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
    }

    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;
    if (startDate || endDate) {
      filter.assignedDate = {};
      if (startDate) filter.assignedDate.$gte = startDate;
      if (endDate) filter.assignedDate.$lte = endDate;
    }
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ title: rx }, { description: rx }];
    }

    const tasks = await Task.find(filter)
      .populate('employee', 'employeeId name department designation')
      .populate('createdBy', 'fullName role')
      .sort({ assignedDate: -1, createdAt: -1 })
      .lean();

    const summary = {
      total: tasks.length,
      completed: tasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length,
      inProgress: tasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length,
      pending: tasks.filter((t) => t.status === TASK_STATUS.PENDING).length,
    };

    res.json({ success: true, summary, data: tasks });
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

    if (req.user.role === ROLES.ADMIN) {
      const empDoc = await Employee.findById(targetEmployee).lean();
      if (!empDoc || !assertEmployeeInScope(req.user, empDoc)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. You can only assign tasks to employees in your own shop.',
        });
      }
    }

    const task = await Task.create({
      employee: targetEmployee,
      title: title.trim(),
      description: (description || '').trim(),
      status: status || TASK_STATUS.PENDING,
      priority: priority || 'Medium',
      assignedDate: assignedDate || formatDateISO(),
      dueDate: dueDate || '',
      completedAt: status === TASK_STATUS.COMPLETED ? new Date() : null,
      createdBy: req.user._id,
    });

    const populated = await Task.findById(task._id)
      .populate('employee', 'employeeId name department designation')
      .populate('createdBy', 'fullName role');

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
    const task = await Task.findById(req.params.id).populate('employee', 'shop');
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    if (!assertEmployeeInScope(req.user, task.employee)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const { title, description, status, priority, assignedDate, dueDate, employeeId } = req.body;
    if (title !== undefined) task.title = title.trim();
    if (description !== undefined) task.description = description.trim();
    if (status !== undefined && Object.values(TASK_STATUS).includes(status)) task.status = status;
    if (priority !== undefined) task.priority = priority;
    if (assignedDate !== undefined) task.assignedDate = assignedDate;
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (req.user.role === ROLES.MD && employeeId) task.employee = employeeId;

    await task.save();

    const updated = await Task.findById(task._id)
      .populate('employee', 'employeeId name department designation')
      .populate('createdBy', 'fullName role');

    res.json({
      success: true,
      message: 'Task updated successfully.',
      data: updated,
    });
  } catch (err) {
    next(err);
  }
};

const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id).populate('employee', 'shop');
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    if (!assertEmployeeInScope(req.user, task.employee)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    await task.deleteOne();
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
