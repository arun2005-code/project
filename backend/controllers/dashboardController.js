const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Task = require('../models/Task');
const DailyWorkReport = require('../models/DailyWorkReport');
const { EMPLOYEE_STATUS, ATTENDANCE_STATUS, TASK_STATUS, SHOP_LOCATIONS, SHOP_GPS, SHOPS, ROLES } = require('../config/constants');
const {
  formatDateISO,
  addDays,
  getDateRangeArray,
  getMonthRange,
  getWorkingDaysInRange,
} = require('../utils/dateUtils');
const { computeTaskProductivity } = require('../utils/reportDataService');
const { getScopedShop } = require('../middleware/auth');

const getMDDashboard = async (req, res, next) => {
  try {
    const today = req.query.date || formatDateISO();
    const scopedShop = getScopedShop(req.user, req.query.shop);
    const sevenDaysAgo = addDays(today, -6);
    const thirtyDaysAgo = addDays(today, -29);
    const monthRange = getMonthRange(today);
    const effectiveEnd = monthRange.endDate > today ? today : monthRange.endDate;
    const workingDaysInMonth = getWorkingDaysInRange(monthRange.startDate, effectiveEnd).length || 1;

    const empFilter = { status: EMPLOYEE_STATUS.ACTIVE };
    if (scopedShop) empFilter.shop = scopedShop;

    const employees = await Employee.find(empFilter).sort({ employeeId: 1 }).lean();
    const empObjectIds = employees.map((e) => e._id);

    const [todayAtt, todayReps, tasks30, reports30, monthTasks, monthReps] = await Promise.all([
      Attendance.find({ employee: { $in: empObjectIds }, date: today }).lean(),
      DailyWorkReport.find({ employee: { $in: empObjectIds }, reportDate: today })
        .populate('employee', 'employeeId name department shop')
        .lean(),
      Task.find({ employee: { $in: empObjectIds }, assignedDate: { $gte: thirtyDaysAgo, $lte: today } }).lean(),
      DailyWorkReport.find({ employee: { $in: empObjectIds }, reportDate: { $gte: thirtyDaysAgo, $lte: today } }).lean(),
      Task.find({ employee: { $in: empObjectIds }, assignedDate: { $gte: monthRange.startDate, $lte: today } }).lean(),
      DailyWorkReport.find({ employee: { $in: empObjectIds }, reportDate: { $gte: monthRange.startDate, $lte: today } }).lean(),
    ]);

    const empIds = new Set(employees.map((e) => String(e._id)));
    const activeTodayAtt = todayAtt.filter((a) => empIds.has(String(a.employee)));
    const activeTodayReps = todayReps.filter((r) => empIds.has(String(r.employee?._id || r.employee)));

    const presentStatuses = [
      ATTENDANCE_STATUS.PRESENT,
      ATTENDANCE_STATUS.LATE,
      ATTENDANCE_STATUS.ACTIVE,
      ATTENDANCE_STATUS.HALF_DAY,
    ];
    const presentCount = activeTodayAtt.filter((a) => presentStatuses.includes(a.status)).length;
    const lateCount = activeTodayAtt.filter((a) => a.status === ATTENDANCE_STATUS.LATE).length;
    const absentCount = Math.max(0, employees.length - presentCount);

    // Per-shop location breakdown for MD / Admin visibility
    const shopMap = new Map();
    employees.forEach((emp) => {
      const sh = emp.shop || 'Unassigned';
      if (!shopMap.has(sh)) {
        shopMap.set(sh, {
          shop: sh,
          location: SHOP_LOCATIONS[sh] || sh,
          gps: SHOP_GPS[sh] || null,
          totalEmployees: 0,
          present: 0,
          late: 0,
          absent: 0,
          reportsSubmitted: 0,
        });
      }
      const entry = shopMap.get(sh);
      entry.totalEmployees += 1;
      const att = activeTodayAtt.find((a) => String(a.employee) === String(emp._id));
      if (att && presentStatuses.includes(att.status)) {
        entry.present += 1;
        if (att.status === ATTENDANCE_STATUS.LATE) entry.late += 1;
      } else {
        entry.absent += 1;
      }
      if (activeTodayReps.some((r) => String(r.employee?._id || r.employee) === String(emp._id))) {
        entry.reportsSubmitted += 1;
      }
    });
    const shopBreakdown = Array.from(shopMap.values());

    const submittedEmpIds = new Set(activeTodayReps.map((r) => String(r.employee?._id || r.employee)));
    const notSubmittedEmployees = employees.filter((e) => !submittedEmpIds.has(String(e._id)));

    // Overall current month task counts (real MongoDB data)
    const completedTasks = monthTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
    const pendingTasks = monthTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
    const inProgressTasks = monthTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;

    // 1. Employee-wise productivity chart (task-based, NOT login duration!)
    const employeeProductivity = employees.map((emp) => {
      const key = String(emp._id);
      const eTasks = monthTasks.filter((t) => String(t.employee) === key);
      const eReps = monthReps.filter((r) => String(r.employee) === key);
      const completed = eTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
      const inProgress = eTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;
      const pending = eTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
      const metrics = computeTaskProductivity({
        completed,
        inProgress,
        pending,
        assigned: eTasks.length,
        submittedReports: eReps.length,
        expectedDays: workingDaysInMonth,
      });
      return {
        employeeId: emp.employeeId,
        name: emp.name.split(' ')[0],
        fullName: emp.name,
        department: emp.department,
        completed,
        inProgress,
        pending,
        completionRate: metrics.taskCompletionRate,
        productivityScore: metrics.productivityScore,
        reportsSubmitted: eReps.length,
      };
    });

    // 2. Daily task completion chart (last 7 days)
    const last7Dates = getDateRangeArray(sevenDaysAgo, today);
    const dailyTaskChart = last7Dates.map((d) => {
      const dayTasks = tasks30.filter((t) => t.assignedDate === d);
      const dayReps = reports30.filter((r) => r.reportDate === d);
      return {
        date: d,
        label: d.slice(5), // MM-DD
        completed: dayTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length,
        inProgress: dayTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length,
        pending: dayTasks.filter((t) => t.status === TASK_STATUS.PENDING).length,
        reportsSubmitted: dayReps.length,
      };
    });

    // 3. Weekly performance chart (last 4 weeks)
    const weeklyPerformance = [];
    for (let w = 3; w >= 0; w -= 1) {
      const wEnd = addDays(today, -w * 7);
      const wStart = addDays(wEnd, -6);
      const wTasks = tasks30.filter((t) => t.assignedDate >= wStart && t.assignedDate <= wEnd);
      const wReps = reports30.filter((r) => r.reportDate >= wStart && r.reportDate <= wEnd);
      const comp = wTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
      const inp = wTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;
      const pend = wTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
      const rate = wTasks.length ? Math.round((comp / wTasks.length) * 100) : 0;
      weeklyPerformance.push({
        week: `Wk ${4 - w} (${wStart.slice(5)})`,
        completed: comp,
        inProgress: inp,
        pending: pend,
        reportsSubmitted: wReps.length,
        completionRate: rate,
      });
    }

    // 4. Monthly performance chart (last 6 months)
    const monthlyPerformance = [];
    const baseDate = new Date();
    for (let m = 5; m >= 0; m -= 1) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - m, 1);
      const start = formatDateISO(new Date(d.getFullYear(), d.getMonth(), 1));
      const end = formatDateISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      const label = d.toLocaleString('en-IN', { month: 'short' });
      const [mTasks, mReps] = await Promise.all([
        Task.find({ employee: { $in: empObjectIds }, assignedDate: { $gte: start, $lte: end } }).select('status').lean(),
        DailyWorkReport.countDocuments({ employee: { $in: empObjectIds }, reportDate: { $gte: start, $lte: end } }),
      ]);
      const comp = mTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
      const pend = mTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
      const inp = mTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;
      monthlyPerformance.push({
        month: label,
        completed: comp,
        inProgress: inp,
        pending: pend,
        reportsSubmitted: mReps,
        completionRate: mTasks.length ? Math.round((comp / mTasks.length) * 100) : 0,
      });
    }

    res.json({
      success: true,
      date: today,
      shopScope: scopedShop || 'All Shops',
      summary: {
        totalEmployees: employees.length,
        presentEmployees: presentCount,
        lateEmployees: lateCount,
        absentEmployees: absentCount,
        completedTasks,
        pendingTasks,
        inProgressTasks,
        dailyReportSubmitted: submittedEmpIds.size,
        dailyReportNotSubmitted: notSubmittedEmployees.length,
        dailyReportTotal: employees.length,
      },
      shopBreakdown,
      notSubmittedEmployees,
      recentReports: activeTodayReps.slice(0, 8),
      charts: {
        employeeProductivity,
        dailyTaskChart,
        weeklyPerformance,
        monthlyPerformance,
      },
    });
  } catch (err) {
    next(err);
  }
};

const getEmployeeDashboard = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee profile linked.' });
    }

    const today = formatDateISO();
    const sevenDaysAgo = addDays(today, -6);
    const monthRange = getMonthRange(today);
    const effectiveEnd = monthRange.endDate > today ? today : monthRange.endDate;
    const expectedDays = getWorkingDaysInRange(monthRange.startDate, effectiveEnd).length || 1;

    const [employee, todayAtt, todayReport, monthAtt, monthTasks, recentReports, monthReportCount, weekTasks] = await Promise.all([
      Employee.findById(employeeId).lean(),
      Attendance.findOne({ employee: employeeId, date: today }).lean(),
      DailyWorkReport.findOne({ employee: employeeId, reportDate: today }).lean(),
      Attendance.find({ employee: employeeId, date: { $gte: monthRange.startDate, $lte: today } }).lean(),
      Task.find({ employee: employeeId, assignedDate: { $gte: monthRange.startDate, $lte: today } }).lean(),
      DailyWorkReport.find({ employee: employeeId })
        .populate('managerReviewedBy', 'fullName')
        .sort({ reportDate: -1 })
        .limit(7)
        .lean(),
      DailyWorkReport.countDocuments({ employee: employeeId, reportDate: { $gte: monthRange.startDate, $lte: today } }),
      Task.find({ employee: employeeId, assignedDate: { $gte: sevenDaysAgo, $lte: today } }).lean(),
    ]);

    const completed = monthTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
    const inProgress = monthTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;
    const pending = monthTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;

    const metrics = computeTaskProductivity({
      completed,
      inProgress,
      pending,
      assigned: monthTasks.length,
      submittedReports: monthReportCount,
      expectedDays,
    });

    const dailyTrend = getDateRangeArray(sevenDaysAgo, today).map((d) => {
      const dt = weekTasks.filter((t) => t.assignedDate === d);
      return {
        date: d,
        label: d.slice(5),
        completed: dt.filter((t) => t.status === TASK_STATUS.COMPLETED).length,
        inProgress: dt.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length,
        pending: dt.filter((t) => t.status === TASK_STATUS.PENDING).length,
      };
    });

    res.json({
      success: true,
      date: today,
      shopScope: scopedShop || 'All Shops',
      employee,
      todayAttendance: todayAtt,
      todayReport,
      summary: {
        presentDays: monthAtt.filter(
          (a) => a.status === ATTENDANCE_STATUS.PRESENT || a.status === ATTENDANCE_STATUS.HALF_DAY
        ).length,
        workingDays: expectedDays,
        completedTasks: completed,
        inProgressTasks: inProgress,
        pendingTasks: pending,
        taskCompletionRate: metrics.taskCompletionRate,
        productivityScore: metrics.productivityScore,
        todayReportStatus: todayReport ? todayReport.status : 'Not Submitted',
      },
      dailyTrend,
      recentReports,
    });
  } catch (err) {
    next(err);
  }
};

const getShopLocations = async (req, res, next) => {
  try {
    const today = req.query.date || formatDateISO();
    const isMD = req.user.role === ROLES.MD;
    const targetShops = isMD ? SHOPS : [req.user.shop].filter(Boolean);

    const empFilter = { status: EMPLOYEE_STATUS.ACTIVE };
    if (!isMD && req.user.shop) empFilter.shop = req.user.shop;

    const employees = await Employee.find(empFilter).lean();
    const empIds = employees.map((e) => e._id);
    const [todayAtt, todayReps] = await Promise.all([
      Attendance.find({ employee: { $in: empIds }, date: today }).lean(),
      DailyWorkReport.find({ employee: { $in: empIds }, reportDate: today }).lean(),
    ]);

    const presentStatuses = [
      ATTENDANCE_STATUS.PRESENT,
      ATTENDANCE_STATUS.LATE,
      ATTENDANCE_STATUS.ACTIVE,
      ATTENDANCE_STATUS.HALF_DAY,
    ];

    const list = SHOPS.map((shopName, idx) => {
      const inScope = isMD || targetShops.includes(shopName);
      const shopEmps = inScope ? employees.filter((e) => e.shop === shopName) : [];
      const shopAtt = shopEmps.map((e) => todayAtt.find((a) => String(a.employee) === String(e._id))).filter(Boolean);
      const present = shopAtt.filter((a) => presentStatuses.includes(a.status)).length;
      const late = shopAtt.filter((a) => a.status === ATTENDANCE_STATUS.LATE).length;
      const absent = Math.max(0, shopEmps.length - present);
      const reportsSubmitted = shopEmps.filter((e) =>
        todayReps.some((r) => String(r.employee) === String(e._id))
      ).length;

      return {
        code: `SH-0${idx + 1}`,
        shop: shopName,
        location: SHOP_LOCATIONS[shopName] || shopName,
        gps: SHOP_GPS[shopName] || null,
        inScope,
        totalEmployees: shopEmps.length,
        present,
        late,
        absent,
        reportsSubmitted,
      };
    });

    res.json({ success: true, date: today, data: list });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMDDashboard,
  getEmployeeDashboard,
  getShopLocations,
};
