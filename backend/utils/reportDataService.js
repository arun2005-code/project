const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Task = require('../models/Task');
const DailyWorkReport = require('../models/DailyWorkReport');
const {
  REPORT_TYPES,
  REPORT_TYPE_LABELS,
  TASK_STATUS,
  ATTENDANCE_STATUS,
  EMPLOYEE_STATUS,
  SHOP_LOCATIONS,
} = require('../config/constants');
const {
  formatDateISO,
  getWeekRange,
  getMonthRange,
  getWorkingDaysInRange,
  formatMinutesToHours,
  isValidDateString,
} = require('./dateUtils');

/**
 * Computes a task-based productivity score (NOT login-duration based).
 * - 75% weight: Task completion (+ partial credit for in-progress work)
 * - 25% weight: Daily work report submission consistency
 */
const computeTaskProductivity = ({ completed, inProgress, pending, assigned, submittedReports, expectedDays }) => {
  const totalTasks = Math.max(assigned || 0, completed + inProgress + pending);
  const taskCompletionRate = totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0;
  const weightedTaskScore = totalTasks > 0 ? Math.min(100, ((completed + inProgress * 0.35) / totalTasks) * 100) : 0;
  const expected = Math.max(expectedDays || 1, 1);
  const consistencyScore = Math.min(100, (submittedReports / expected) * 100);
  const productivityScore = Math.round(weightedTaskScore * 0.75 + consistencyScore * 0.25);

  return {
    totalTasks,
    taskCompletionRate,
    consistencyRate: Math.round(consistencyScore),
    productivityScore,
  };
};

const resolveDateWindow = (reportType, startDate, endDate) => {
  const today = formatDateISO();
  const validStart = isValidDateString(startDate) ? startDate : null;
  const validEnd = isValidDateString(endDate) ? endDate : null;

  if (reportType === REPORT_TYPES.INDIVIDUAL_DAILY || reportType === REPORT_TYPES.ALL_DAILY_SUMMARY) {
    const day = validStart || validEnd || today;
    return { startDate: day, endDate: day };
  }
  if (reportType === REPORT_TYPES.WEEKLY_PERFORMANCE) {
    if (validStart && validEnd) return { startDate: validStart, endDate: validEnd };
    return getWeekRange(validStart || today);
  }
  if (reportType === REPORT_TYPES.MONTHLY_PERFORMANCE) {
    if (validStart && validEnd) return { startDate: validStart, endDate: validEnd };
    return getMonthRange(validStart || today);
  }
  if (validStart && validEnd) {
    return validStart <= validEnd ? { startDate: validStart, endDate: validEnd } : { startDate: validEnd, endDate: validStart };
  }
  if (validStart) return { startDate: validStart, endDate: validStart };
  return getMonthRange(today);
};

/**
 * Single source of truth for Reports page preview, PDF generation, and Excel export.
 * All records come strictly from MongoDB.
 */
const buildReportData = async ({ reportType, employeeId, startDate, endDate, shop }) => {
  const type = Object.values(REPORT_TYPES).includes(reportType)
    ? reportType
    : REPORT_TYPES.ALL_DAILY_SUMMARY;
  const window = resolveDateWindow(type, startDate, endDate);
  const generatedAt = new Date();

  const employeeFilter = {};
  if (shop && shop !== 'all') {
    employeeFilter.shop = shop;
  }
  if (employeeId && employeeId !== 'all') {
    employeeFilter._id = employeeId;
  } else {
    employeeFilter.status = EMPLOYEE_STATUS.ACTIVE;
  }

  const employees = await Employee.find(employeeFilter).sort({ employeeId: 1 }).lean();
  const empIds = employees.map((e) => e._id);

  const [attendances, reports, tasks] = await Promise.all([
    Attendance.find({
      employee: { $in: empIds },
      date: { $gte: window.startDate, $lte: window.endDate },
    })
      .sort({ date: -1 })
      .lean(),
    DailyWorkReport.find({
      employee: { $in: empIds },
      reportDate: { $gte: window.startDate, $lte: window.endDate },
    })
      .populate('managerReviewedBy', 'fullName role')
      .sort({ reportDate: -1 })
      .lean(),
    Task.find({
      employee: { $in: empIds },
      assignedDate: { $gte: window.startDate, $lte: window.endDate },
    })
      .sort({ assignedDate: -1, createdAt: -1 })
      .lean(),
  ]);

  const attByEmp = new Map();
  const repByEmp = new Map();
  const taskByEmp = new Map();
  empIds.forEach((id) => {
    const key = String(id);
    attByEmp.set(key, []);
    repByEmp.set(key, []);
    taskByEmp.set(key, []);
  });

  attendances.forEach((a) => attByEmp.get(String(a.employee))?.push(a));
  reports.forEach((r) => repByEmp.get(String(r.employee))?.push(r));
  tasks.forEach((t) => taskByEmp.get(String(t.employee))?.push(t));

  const todayStr = formatDateISO();
  const effectiveEndForDays = window.endDate > todayStr ? todayStr : window.endDate;
  const workingDays =
    window.startDate <= effectiveEndForDays
      ? getWorkingDaysInRange(window.startDate, effectiveEndForDays).length || 1
      : 1;

  // Build rows tailored to each report type
  let rows = [];
  let summary = {};
  let singleEmployee = null;
  let singleReport = null;
  let singleAttendance = null;

  if (type === REPORT_TYPES.INDIVIDUAL_DAILY) {
    singleEmployee = employees[0] || null;
    if (singleEmployee) {
      const key = String(singleEmployee._id);
      singleReport = (repByEmp.get(key) || [])[0] || null;
      singleAttendance = (attByEmp.get(key) || [])[0] || null;
      const empTasks = taskByEmp.get(key) || [];

      const completedTasks = singleReport
        ? singleReport.tasksCompleted || []
        : empTasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
      const pendingTasks = singleReport
        ? singleReport.tasksPending || []
        : empTasks.filter((t) => t.status === TASK_STATUS.PENDING);
      const inProgressTasks = singleReport
        ? singleReport.workInProgress || []
        : empTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS);

      const metrics = computeTaskProductivity({
        completed: completedTasks.length,
        inProgress: inProgressTasks.length,
        pending: pendingTasks.length,
        assigned: singleReport ? singleReport.tasksAssigned : empTasks.length,
        submittedReports: singleReport ? 1 : 0,
        expectedDays: 1,
      });

      rows = [
        {
          employeeDbId: singleEmployee._id,
          reportId: singleReport?._id || null,
          employeeId: singleEmployee.employeeId,
          employeeName: singleEmployee.name,
          department: singleEmployee.department,
          designation: singleEmployee.designation,
          email: singleEmployee.email,
          phone: singleEmployee.phone,
          reportDate: window.startDate,
          attendanceStatus: singleAttendance?.status || ATTENDANCE_STATUS.ABSENT,
          loginTime: singleReport?.loginTime || singleAttendance?.loginTime || '-',
          logoutTime: singleReport?.logoutTime || singleAttendance?.logoutTime || '-',
          workDuration: formatMinutesToHours(singleAttendance?.workDurationMinutes || 0),
          reportStatus: singleReport ? singleReport.status : 'Not Submitted',
          workDescription: singleReport?.workDescription || 'Not Submitted',
          tasksAssigned: metrics.totalTasks,
          completedCount: completedTasks.length,
          pendingCount: pendingTasks.length,
          inProgressCount: inProgressTasks.length,
          completedTasks,
          pendingTasks,
          inProgressTasks,
          employeeRemarks: singleReport?.employeeRemarks || '-',
          managerRemarks: singleReport?.managerRemarks || 'No manager remarks yet.',
          productivityScore: metrics.productivityScore,
          taskCompletionRate: metrics.taskCompletionRate,
          attachments: singleReport?.attachments || [],
        },
      ];

      summary = {
        employeeName: singleEmployee.name,
        employeeId: singleEmployee.employeeId,
        reportStatus: singleReport ? singleReport.status : 'Not Submitted',
        attendanceStatus: singleAttendance?.status || ATTENDANCE_STATUS.ABSENT,
        completedTasks: completedTasks.length,
        pendingTasks: pendingTasks.length,
        inProgressTasks: inProgressTasks.length,
        productivityScore: metrics.productivityScore,
      };
    }
  } else if (type === REPORT_TYPES.ALL_DAILY_SUMMARY) {
    let submittedCount = 0;
    let presentCount = 0;
    let totalCompleted = 0;
    let totalPending = 0;
    let totalInProgress = 0;

    rows = employees.map((emp) => {
      const key = String(emp._id);
      const rep = (repByEmp.get(key) || []).find((r) => r.reportDate === window.startDate) || null;
      const att = (attByEmp.get(key) || []).find((a) => a.date === window.startDate) || null;
      const empTasks = (taskByEmp.get(key) || []).filter((t) => t.assignedDate === window.startDate);

      const completed = rep
        ? rep.tasksCompleted?.length || 0
        : empTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
      const pending = rep
        ? rep.tasksPending?.length || 0
        : empTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
      const inProgress = rep
        ? rep.workInProgress?.length || 0
        : empTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;

      if (rep) submittedCount += 1;
      const attStatus = att?.status || ATTENDANCE_STATUS.ABSENT;
      if (
        [
          ATTENDANCE_STATUS.PRESENT,
          ATTENDANCE_STATUS.LATE,
          ATTENDANCE_STATUS.ACTIVE,
          ATTENDANCE_STATUS.HALF_DAY,
        ].includes(attStatus)
      ) {
        presentCount += 1;
      }

      totalCompleted += completed;
      totalPending += pending;
      totalInProgress += inProgress;

      const metrics = computeTaskProductivity({
        completed,
        inProgress,
        pending,
        assigned: rep ? rep.tasksAssigned : empTasks.length,
        submittedReports: rep ? 1 : 0,
        expectedDays: 1,
      });

      return {
        employeeDbId: emp._id,
        reportId: rep?._id || null,
        employeeId: emp.employeeId,
        employeeName: emp.name,
        shop: emp.shop || '-',
        shopLocation: SHOP_LOCATIONS[emp.shop] || emp.shop || '-',
        department: emp.department,
        designation: emp.designation,
        reportDate: window.startDate,
        attendanceStatus: attStatus,
        loginTime: rep?.loginTime || att?.loginTime || '-',
        logoutTime: rep?.logoutTime || att?.logoutTime || '-',
        reportStatus: rep ? rep.status : 'Not Submitted',
        workDescription: rep?.workDescription || 'Not Submitted',
        tasksAssigned: metrics.totalTasks,
        completedCount: completed,
        pendingCount: pending,
        inProgressCount: inProgress,
        completedTasks: rep?.tasksCompleted || [],
        pendingTasks: rep?.tasksPending || [],
        inProgressTasks: rep?.workInProgress || [],
        employeeRemarks: rep?.employeeRemarks || '-',
        managerRemarks: rep?.managerRemarks || '-',
        productivityScore: metrics.productivityScore,
        taskCompletionRate: metrics.taskCompletionRate,
      };
    });

    summary = {
      totalEmployees: employees.length,
      presentEmployees: presentCount,
      absentEmployees: employees.length - presentCount,
      submittedReports: submittedCount,
      notSubmittedReports: employees.length - submittedCount,
      completedTasks: totalCompleted,
      pendingTasks: totalPending,
      inProgressTasks: totalInProgress,
    };
  } else if (type === REPORT_TYPES.WEEKLY_PERFORMANCE || type === REPORT_TYPES.MONTHLY_PERFORMANCE) {
    let totalCompleted = 0;
    let totalPending = 0;
    let totalInProgress = 0;
    let totalReports = 0;
    let sumProductivity = 0;

    rows = employees.map((emp) => {
      const key = String(emp._id);
      const empReps = repByEmp.get(key) || [];
      const empAtts = attByEmp.get(key) || [];
      const empTasks = taskByEmp.get(key) || [];

      const presentDays = empAtts.filter(
        (a) => a.status === ATTENDANCE_STATUS.PRESENT || a.status === ATTENDANCE_STATUS.HALF_DAY
      ).length;
      const absentDays = empAtts.filter((a) => a.status === ATTENDANCE_STATUS.ABSENT).length;
      const leaveDays = empAtts.filter((a) => a.status === ATTENDANCE_STATUS.ON_LEAVE).length;
      const totalMinutes = empAtts.reduce((acc, a) => acc + (a.workDurationMinutes || 0), 0);

      // Prefer actual Tasks collection counts, falling back to embedded report lists if tasks aren't duplicated
      const completedFromTasks = empTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
      const pendingFromTasks = empTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
      const inProgressFromTasks = empTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;

      const completedFromReps = empReps.reduce((acc, r) => acc + (r.tasksCompleted?.length || 0), 0);
      const pendingFromReps = empReps.reduce((acc, r) => acc + (r.tasksPending?.length || 0), 0);
      const inProgressFromReps = empReps.reduce((acc, r) => acc + (r.workInProgress?.length || 0), 0);

      const completed = Math.max(completedFromTasks, completedFromReps);
      const pending = Math.max(pendingFromTasks, pendingFromReps);
      const inProgress = Math.max(inProgressFromTasks, inProgressFromReps);
      const assigned = empReps.reduce((acc, r) => acc + (r.tasksAssigned || 0), 0);

      const metrics = computeTaskProductivity({
        completed,
        inProgress,
        pending,
        assigned,
        submittedReports: empReps.length,
        expectedDays: workingDays,
      });

      const latestReport = empReps[0] || null;
      const completedItems = empTasks
        .filter((t) => t.status === TASK_STATUS.COMPLETED)
        .slice(0, 5)
        .map((t) => ({ title: t.title, description: t.description }));
      const pendingItems = empTasks
        .filter((t) => t.status === TASK_STATUS.PENDING)
        .slice(0, 5)
        .map((t) => ({ title: t.title, description: t.description }));
      const inProgressItems = empTasks
        .filter((t) => t.status === TASK_STATUS.IN_PROGRESS)
        .slice(0, 5)
        .map((t) => ({ title: t.title, description: t.description }));

      totalCompleted += completed;
      totalPending += pending;
      totalInProgress += inProgress;
      totalReports += empReps.length;
      sumProductivity += metrics.productivityScore;

      return {
        employeeDbId: emp._id,
        employeeId: emp.employeeId,
        employeeName: emp.name,
        shop: emp.shop || '-',
        shopLocation: SHOP_LOCATIONS[emp.shop] || emp.shop || '-',
        department: emp.department,
        designation: emp.designation,
        workingDays,
        presentDays,
        absentDays,
        leaveDays,
        totalWorkHours: formatMinutesToHours(totalMinutes),
        reportsSubmitted: empReps.length,
        reportsMissed: Math.max(0, workingDays - empReps.length),
        reportStatus: empReps.length > 0 ? `${empReps.length}/${workingDays} Submitted` : 'Not Submitted',
        tasksAssigned: metrics.totalTasks,
        completedCount: completed,
        pendingCount: pending,
        inProgressCount: inProgress,
        taskCompletionRate: metrics.taskCompletionRate,
        productivityScore: metrics.productivityScore,
        completedTasks: completedItems,
        pendingTasks: pendingItems,
        inProgressTasks: inProgressItems,
        employeeRemarks: latestReport?.employeeRemarks || '-',
        managerRemarks: latestReport?.managerRemarks || '-',
      };
    });

    rows.sort((a, b) => b.productivityScore - a.productivityScore);

    summary = {
      totalEmployees: employees.length,
      workingDays,
      totalReportsSubmitted: totalReports,
      completedTasks: totalCompleted,
      pendingTasks: totalPending,
      inProgressTasks: totalInProgress,
      avgProductivity: employees.length ? Math.round(sumProductivity / employees.length) : 0,
    };
  } else if (type === REPORT_TYPES.ATTENDANCE) {
    const empMap = new Map(employees.map((e) => [String(e._id), e]));
    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    let halfDayCount = 0;
    let leaveCount = 0;

    if (window.startDate === window.endDate) {
      // Single day: include every employee even if no record exists
      rows = employees.map((emp) => {
        const key = String(emp._id);
        const att = (attByEmp.get(key) || [])[0] || null;
        const rep = (repByEmp.get(key) || [])[0] || null;
        const status = att?.status || ATTENDANCE_STATUS.ABSENT;
        if (status === ATTENDANCE_STATUS.PRESENT || status === ATTENDANCE_STATUS.ACTIVE) presentCount += 1;
        else if (status === ATTENDANCE_STATUS.LATE) lateCount += 1;
        else if (status === ATTENDANCE_STATUS.HALF_DAY) halfDayCount += 1;
        else if (status === ATTENDANCE_STATUS.ON_LEAVE) leaveCount += 1;
        else absentCount += 1;

        return {
          employeeDbId: emp._id,
          employeeId: emp.employeeId,
          employeeName: emp.name,
          shop: emp.shop || '-',
          shopLocation: SHOP_LOCATIONS[emp.shop] || emp.shop || '-',
          department: emp.department,
          designation: emp.designation,
          date: window.startDate,
          attendanceStatus: status,
          loginTime: att?.loginTime || '-',
          logoutTime: att?.logoutTime || '-',
          workDuration: formatMinutesToHours(att?.workDurationMinutes || 0),
          reportStatus: rep ? rep.status : 'Not Submitted',
          completedCount: rep?.tasksCompleted?.length || 0,
          pendingCount: rep?.tasksPending?.length || 0,
          inProgressCount: rep?.workInProgress?.length || 0,
          notes: att?.notes || '-',
          employeeRemarks: rep?.employeeRemarks || '-',
          managerRemarks: rep?.managerRemarks || '-',
        };
      });
    } else {
      rows = attendances.map((att) => {
        const emp = empMap.get(String(att.employee));
        if (!emp) return null;
        if (att.status === ATTENDANCE_STATUS.PRESENT || att.status === ATTENDANCE_STATUS.ACTIVE) presentCount += 1;
        else if (att.status === ATTENDANCE_STATUS.LATE) lateCount += 1;
        else if (att.status === ATTENDANCE_STATUS.HALF_DAY) halfDayCount += 1;
        else if (att.status === ATTENDANCE_STATUS.ON_LEAVE) leaveCount += 1;
        else absentCount += 1;

        const matchingRep = (repByEmp.get(String(emp._id)) || []).find((r) => r.reportDate === att.date);
        return {
          employeeDbId: emp._id,
          employeeId: emp.employeeId,
          employeeName: emp.name,
          shop: emp.shop || '-',
          shopLocation: SHOP_LOCATIONS[emp.shop] || emp.shop || '-',
          department: emp.department,
          designation: emp.designation,
          date: att.date,
          attendanceStatus: att.status,
          loginTime: att.loginTime || '-',
          logoutTime: att.logoutTime || '-',
          workDuration: formatMinutesToHours(att.workDurationMinutes || 0),
          reportStatus: matchingRep ? matchingRep.status : 'Not Submitted',
          completedCount: matchingRep?.tasksCompleted?.length || 0,
          pendingCount: matchingRep?.tasksPending?.length || 0,
          inProgressCount: matchingRep?.workInProgress?.length || 0,
          notes: att.notes || '-',
          employeeRemarks: matchingRep?.employeeRemarks || '-',
          managerRemarks: matchingRep?.managerRemarks || '-',
        };
      }).filter(Boolean);
    }

    summary = {
      totalRecords: rows.length,
      present: presentCount,
      late: lateCount,
      halfDay: halfDayCount,
      onLeave: leaveCount,
      absent: absentCount,
    };
  } else if (type === REPORT_TYPES.PENDING_TASKS) {
    // Also fetch any open pending/in-progress tasks regardless of date if within window or still unresolved
    const pendingTaskQuery = {
      employee: { $in: empIds },
      status: { $in: [TASK_STATUS.PENDING, TASK_STATUS.IN_PROGRESS] },
      assignedDate: { $gte: window.startDate, $lte: window.endDate },
    };
    const pendingTasksList = await Task.find(pendingTaskQuery)
      .populate('employee', 'employeeId name shop department designation')
      .populate('report', 'employeeRemarks managerRemarks reportDate status')
      .sort({ priority: -1, assignedDate: -1 })
      .lean();

    rows = pendingTasksList.map((task) => ({
      taskId: task._id,
      employeeDbId: task.employee?._id,
      employeeId: task.employee?.employeeId || 'N/A',
      employeeName: task.employee?.name || 'Unknown',
      shop: task.employee?.shop || '-',
      shopLocation: SHOP_LOCATIONS[task.employee?.shop] || task.employee?.shop || '-',
      department: task.employee?.department || '-',
      designation: task.employee?.designation || '-',
      title: task.title,
      description: task.description || '-',
      status: task.status,
      priority: task.priority,
      assignedDate: task.assignedDate,
      dueDate: task.dueDate || '-',
      reportStatus: task.report ? task.report.status : 'Not Submitted',
      employeeRemarks: task.report?.employeeRemarks || '-',
      managerRemarks: task.report?.managerRemarks || '-',
    }));

    summary = {
      totalOpenTasks: rows.length,
      pendingCount: rows.filter((r) => r.status === TASK_STATUS.PENDING).length,
      inProgressCount: rows.filter((r) => r.status === TASK_STATUS.IN_PROGRESS).length,
      highPriorityCount: rows.filter((r) => r.priority === 'High').length,
    };
  }

  return {
    reportType: type,
    title: REPORT_TYPE_LABELS[type],
    shopScope: shop && shop !== 'all' ? shop : 'All Shops',
    dateRange: window,
    generatedAt,
    summary,
    rows,
    singleEmployee,
    totalEmployees: employees.length,
  };
};

module.exports = {
  buildReportData,
  computeTaskProductivity,
  resolveDateWindow,
};
