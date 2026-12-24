const Employee = require('../models/Employee');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Task = require('../models/Task');
const DailyWorkReport = require('../models/DailyWorkReport');
const { ROLES, EMPLOYEE_STATUS, TASK_STATUS } = require('../config/constants');
const { formatDateISO, getMonthRange, getWorkingDaysInRange } = require('../utils/dateUtils');
const { computeTaskProductivity } = require('../utils/reportDataService');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');

const AVATAR_COLORS = ['#1D4ED8', '#0284C7', '#0F766E', '#4F46E5', '#2563EB', '#0369A1', '#1E40AF', '#0E7490'];

const getAllEmployees = async (req, res, next) => {
  try {
    const { search, department, status, shop } = req.query;
    const filter = {};
    const scopedShop = getScopedShop(req.user, shop);
    if (scopedShop) filter.shop = scopedShop;
    if (department && department !== 'all') filter.department = department;
    if (status && status !== 'all') filter.status = status;
    if (search && search.trim()) {
      const rx = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: rx }, { employeeId: rx }, { email: rx }, { designation: rx }, { department: rx }, { shop: rx }];
    }

    const employees = await Employee.find(filter)
      .populate('user', 'username email isActive lastLogin role')
      .sort({ employeeId: 1 })
      .lean();

    const today = formatDateISO();
    const empIds = employees.map((e) => e._id);
    const [todayAttendance, todayReports, allTasks] = await Promise.all([
      Attendance.find({ employee: { $in: empIds }, date: today }).lean(),
      DailyWorkReport.find({ employee: { $in: empIds }, reportDate: today }).lean(),
      Task.find({ employee: { $in: empIds } }).lean(),
    ]);

    const attMap = new Map(todayAttendance.map((a) => [String(a.employee), a]));
    const repMap = new Map(todayReports.map((r) => [String(r.employee), r]));

    const enriched = employees.map((emp) => {
      const key = String(emp._id);
      const tasks = allTasks.filter((t) => String(t.employee) === key);
      return {
        ...emp,
        todayAttendance: attMap.get(key)?.status || 'Not Marked',
        todayReportStatus: repMap.get(key)?.status || 'Not Submitted',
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
    const employee = await Employee.findById(req.params.id).populate('user', 'username email isActive lastLogin').lean();
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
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

    const [attendance, reports, tasks] = await Promise.all([
      Attendance.find({ employee: employee._id }).sort({ date: -1 }).limit(30).lean(),
      DailyWorkReport.find({ employee: employee._id })
        .populate('managerReviewedBy', 'fullName')
        .sort({ reportDate: -1 })
        .limit(30)
        .lean(),
      Task.find({ employee: employee._id }).sort({ assignedDate: -1, createdAt: -1 }).limit(50).lean(),
    ]);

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
          presentDays: attendance.filter((a) => a.status === 'Present' || a.status === 'Half Day').length,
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

    // Shop Admins can only create employees inside their own shop
    const assignedShop =
      req.user.role === ROLES.ADMIN
        ? req.user.shop
        : (shop || 'Chennai Shop').trim();

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = (username || normalizedEmail.split('@')[0]).trim().toLowerCase();
    const normalizedEmpId = employeeId.trim().toUpperCase();

    const existingEmp = await Employee.findOne({
      $or: [{ employeeId: normalizedEmpId }, { email: normalizedEmail }],
    });
    if (existingEmp) {
      return res.status(409).json({
        success: false,
        message: 'An employee with this Employee ID or email already exists.',
      });
    }

    const existingUser = await User.findOne({
      $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
    });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'A login account with this username or email already exists.',
      });
    }

    const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const employee = await Employee.create({
      employeeId: normalizedEmpId,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      department: department.trim(),
      shop: assignedShop,
      designation: designation.trim(),
      joiningDate: joiningDate || new Date(),
      baseSalary: Number(baseSalary) >= 0 ? Number(baseSalary) : 35000,
      fineAmount: Number(fineAmount) >= 0 ? Number(fineAmount) : 0,
      fineReason: (fineReason || '').trim(),
      status: EMPLOYEE_STATUS.ACTIVE,
      avatarColor: color,
    });

    let user;
    try {
      user = await User.create({
        username: normalizedUsername,
        email: normalizedEmail,
        password: password || 'Employee@2026',
        fullName: name.trim(),
        role: ROLES.EMPLOYEE,
        shop: assignedShop,
        employee: employee._id,
        isActive: true,
      });
    } catch (userErr) {
      await Employee.findByIdAndDelete(employee._id);
      throw userErr;
    }

    employee.user = user._id;
    await employee.save();

    const result = await Employee.findById(employee._id).populate('user', 'username email isActive lastLogin role');
    res.status(201).json({
      success: true,
      message: `Employee ${employee.name} (${employee.employeeId}) created successfully.`,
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
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    if (!assertEmployeeInScope(req.user, employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only manage employees in your own shop.',
      });
    }

    if (name !== undefined) employee.name = name.trim();
    if (email !== undefined) employee.email = email.trim().toLowerCase();
    if (phone !== undefined) employee.phone = phone.trim();
    if (department !== undefined) employee.department = department.trim();
    if (req.user.role === ROLES.MD && shop !== undefined && shop.trim()) {
      employee.shop = shop.trim();
    }
    if (designation !== undefined) employee.designation = designation.trim();
    if (joiningDate !== undefined) employee.joiningDate = joiningDate;
    if (baseSalary !== undefined && Number(baseSalary) >= 0) employee.baseSalary = Number(baseSalary);
    if (fineAmount !== undefined && Number(fineAmount) >= 0) employee.fineAmount = Number(fineAmount);
    if (fineReason !== undefined) employee.fineReason = String(fineReason).trim();
    if (status !== undefined && Object.values(EMPLOYEE_STATUS).includes(status)) {
      employee.status = status;
    }

    await employee.save();

    if (employee.user) {
      const userUpdates = {};
      if (name !== undefined) userUpdates.fullName = employee.name;
      if (email !== undefined) userUpdates.email = employee.email;
      if (req.user.role === ROLES.MD && shop !== undefined && shop.trim()) userUpdates.shop = employee.shop;
      if (status !== undefined) userUpdates.isActive = status === EMPLOYEE_STATUS.ACTIVE;
      if (username !== undefined && username.trim()) userUpdates.username = username.trim().toLowerCase();
      await User.findByIdAndUpdate(employee.user, userUpdates, { runValidators: true });
    }

    const updated = await Employee.findById(employee._id).populate('user', 'username email isActive lastLogin role');
    res.json({
      success: true,
      message: 'Employee updated successfully.',
      data: updated,
    });
  } catch (err) {
    next(err);
  }
};

const toggleEmployeeStatus = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    if (!assertEmployeeInScope(req.user, employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only manage employees in your own shop.',
      });
    }

    const nextStatus =
      employee.status === EMPLOYEE_STATUS.ACTIVE ? EMPLOYEE_STATUS.INACTIVE : EMPLOYEE_STATUS.ACTIVE;
    employee.status = nextStatus;
    await employee.save();

    if (employee.user) {
      await User.findByIdAndUpdate(employee.user, {
        isActive: nextStatus === EMPLOYEE_STATUS.ACTIVE,
      });
    }

    res.json({
      success: true,
      message: `Employee account ${nextStatus === EMPLOYEE_STATUS.ACTIVE ? 'activated' : 'deactivated'}.`,
      data: employee,
    });
  } catch (err) {
    next(err);
  }
};

const resetEmployeePassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    const employee = await Employee.findById(req.params.id);
    if (!employee || !employee.user) {
      return res.status(404).json({ success: false, message: 'Employee login account not found.' });
    }
    if (!assertEmployeeInScope(req.user, employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only reset passwords for employees in your own shop.',
      });
    }

    const user = await User.findById(employee.user).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Associated user account not found.' });
    }

    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: `Password reset successfully for ${employee.name}.`,
    });
  } catch (err) {
    next(err);
  }
};

const deleteEmployee = async (req, res, next) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    if (!assertEmployeeInScope(req.user, employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only manage employees in your own shop.',
      });
    }

    // Soft deactivate by default for audit preservation, unless ?permanent=true
    if (req.query.permanent === 'true') {
      await Promise.all([
        Attendance.deleteMany({ employee: employee._id }),
        Task.deleteMany({ employee: employee._id }),
        DailyWorkReport.deleteMany({ employee: employee._id }),
        employee.user ? User.findByIdAndDelete(employee.user) : Promise.resolve(),
        Employee.findByIdAndDelete(employee._id),
      ]);
      return res.json({ success: true, message: 'Employee and related records permanently deleted.' });
    }

    employee.status = EMPLOYEE_STATUS.INACTIVE;
    await employee.save();
    if (employee.user) {
      await User.findByIdAndUpdate(employee.user, { isActive: false });
    }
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
