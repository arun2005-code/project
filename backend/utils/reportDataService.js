const {
  query,
  mapEmployee,
  mapAttendance,
  mapTask,
  mapReport,
} = require('./pgStore');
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

const buildReportData = async ({ reportType, employeeId, startDate, endDate, shop }) => {
  const type = Object.values(REPORT_TYPES).includes(reportType)
    ? reportType
    : REPORT_TYPES.ALL_DAILY_SUMMARY;
  const window = resolveDateWindow(type, startDate, endDate);
  const generatedAt = new Date();

  const conds = [];
  const params = [];
  if (shop && shop !== 'all') {
    params.push(shop);
    conds.push(`shop = $${params.length}`);
  }
  if (employeeId && employeeId !== 'all') {
    params.push(employeeId);
    conds.push(`id = $${params.length}`);
  } else {
    params.push(EMPLOYEE_STATUS.ACTIVE);
    conds.push(`status = $${params.length}`);
  }

  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const empRes = await query(`SELECT * FROM employees ${where} ORDER BY employee_id ASC`, params);
  const employees = empRes.rows.map(mapEmployee);
  const empIds = employees.map((e) => e._id);

  const [attRes, repRes, taskRes] = empIds.length
    ? await Promise.all([
        query('SELECT * FROM attendances WHERE employee_id = ANY($1) AND date >= $2 AND date <= $3 ORDER BY date DESC', [
          empIds,
          window.startDate,
          window.endDate,
        ]),
        query(
          `SELECT r.*, u.full_name AS reviewer_name, u.role AS reviewer_role FROM daily_work_reports r
           LEFT JOIN users u ON r.manager_reviewed_by = u.id
           WHERE r.employee_id = ANY($1) AND r.report_date >= $2 AND r.report_date <= $3 ORDER BY r.report_date DESC`,
          [empIds, window.startDate, window.endDate]
        ),
        query(
          'SELECT * FROM tasks WHERE employee_id = ANY($1) AND assigned_date >= $2 AND assigned_date <= $3 ORDER BY assigned_date DESC, created_at DESC',
          [empIds, window.startDate, window.endDate]
        ),
      ])
    : [{ rows: [] }, { rows: [] }, { rows: [] }];

  const attendances = attRes.rows.map((a) => mapAttendance(a));
  const reports = repRes.rows.map((r) =>
    mapReport(r, null, r.reviewer_name ? { _id: r.manager_reviewed_by, fullName: r.reviewer_name, role: r.reviewer_role } : null)
  );
  const tasks = taskRes.rows.map((t) => mapTask(t));

  const attByEmp = new Map();
  const repByEmp = new Map();
  const taskByEmp = new Map();
  empIds.forEach((id) => {
    attByEmp.set(id, []);
    repByEmp.set(id, []);
    taskByEmp.set(id, []);
  });

  attendances.forEach((a) => attByEmp.get(a.employee)?.push(a));
  reports.forEach((r) => repByEmp.get(r.employee)?.push(r));
  tasks.forEach((t) => taskByEmp.get(t.employee)?.push(t));

  const todayStr = formatDateISO();
  const effectiveEndForDays = window.endDate > todayStr ? todayStr : window.endDate;
  const workingDays =
    window.startDate <= effectiveEndForDays
      ? getWorkingDaysInRange(window.startDate, effectiveEndForDays).length || 1
      : 1;

  let rows = [];
  let summary = {};
  let singleEmployee = null;

  if (type === REPORT_TYPES.INDIVIDUAL_DAILY) {
    singleEmployee = employees[0] || null;
    if (singleEmployee) {
      const key = singleEmployee._id;
      const singleReport = (repByEmp.get(key) || [])[0] || null;
      const singleAttendance = (attByEmp.get(key) || [])[0] || null;
      const empTasks = taskByEmp.get(key) || [];

      const completedTasks = singleReport ? singleReport.tasksCompleted || [] : empTasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
      const pendingTasks = singleReport ? singleReport.tasksPending || [] : empTasks.filter((t) => t.status === TASK_STATUS.PENDING);
      const inProgressTasks = singleReport ? singleReport.workInProgress || [] : empTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS);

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
          shop: singleEmployee.shop || '-',
          shopLocation: SHOP_LOCATIONS[singleEmployee.shop] || singleEmployee.shop || '-',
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
      const key = emp._id;
      const rep = (repByEmp.get(key) || []).find((r) => r.reportDate === window.startDate) || null;
      const att = (attByEmp.get(key) || []).find((a) => a.date === window.startDate) || null;
      const empTasks = (taskByEmp.get(key) || []).filter((t) => t.assignedDate === window.startDate);

      const completed = rep ? rep.tasksCompleted?.length || 0 : empTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
      const pending = rep ? rep.tasksPending?.length || 0 : empTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
      const inProgress = rep ? rep.workInProgress?.length || 0 : empTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;

      if (rep) submittedCount += 1;
      const attStatus = att?.status || ATTENDANCE_STATUS.ABSENT;
      if ([ATTENDANCE_STATUS.PRESENT, ATTENDANCE_STATUS.LATE, ATTENDANCE_STATUS.ACTIVE, ATTENDANCE_STATUS.HALF_DAY].includes(attStatus)) {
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
      const key = emp._id;
      const empReps = repByEmp.get(key) || [];
      const empAtts = attByEmp.get(key) || [];
      const empTasks = taskByEmp.get(key) || [];

      const presentDays = empAtts.filter((a) => [ATTENDANCE_STATUS.PRESENT, ATTENDANCE_STATUS.LATE, ATTENDANCE_STATUS.ACTIVE, ATTENDANCE_STATUS.HALF_DAY].includes(a.status)).length;
      const absentDays = empAtts.filter((a) => a.status === ATTENDANCE_STATUS.ABSENT).length;
      const leaveDays = empAtts.filter((a) => a.status === ATTENDANCE_STATUS.ON_LEAVE).length;
      const totalMinutes = empAtts.reduce((acc, a) => acc + (a.workDurationMinutes || 0), 0);

      const completed = Math.max(
        empTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length,
        empReps.reduce((acc, r) => acc + (r.tasksCompleted?.length || 0), 0)
      );
      const pending = Math.max(
        empTasks.filter((t) => t.status === TASK_STATUS.PENDING).length,
        empReps.reduce((acc, r) => acc + (r.tasksPending?.length || 0), 0)
      );
      const inProgress = Math.max(
        empTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length,
        empReps.reduce((acc, r) => acc + (r.workInProgress?.length || 0), 0)
      );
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
        completedTasks: empTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).slice(0, 5),
        pendingTasks: empTasks.filter((t) => t.status === TASK_STATUS.PENDING).slice(0, 5),
        inProgressTasks: empTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).slice(0, 5),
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
    const empMap = new Map(employees.map((e) => [e._id, e]));
    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    let halfDayCount = 0;
    let leaveCount = 0;

    if (window.startDate === window.endDate) {
      rows = employees.map((emp) => {
        const att = (attByEmp.get(emp._id) || [])[0] || null;
        const rep = (repByEmp.get(emp._id) || [])[0] || null;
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
      rows = attendances
        .map((att) => {
          const emp = empMap.get(att.employee);
          if (!emp) return null;
          if (att.status === ATTENDANCE_STATUS.PRESENT || att.status === ATTENDANCE_STATUS.ACTIVE) presentCount += 1;
          else if (att.status === ATTENDANCE_STATUS.LATE) lateCount += 1;
          else if (att.status === ATTENDANCE_STATUS.HALF_DAY) halfDayCount += 1;
          else if (att.status === ATTENDANCE_STATUS.ON_LEAVE) leaveCount += 1;
          else absentCount += 1;

          const matchingRep = (repByEmp.get(emp._id) || []).find((r) => r.reportDate === att.date);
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
        })
        .filter(Boolean);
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
    const tRes = empIds.length
      ? await query(
          `SELECT t.*, e.employee_id AS e_emp_id, e.name AS e_name, e.shop AS e_shop, e.department AS e_dept, e.designation AS e_desig,
                  r.employee_remarks AS r_emp_rem, r.manager_remarks AS r_mgr_rem, r.status AS r_status
           FROM tasks t
           JOIN employees e ON t.employee_id = e.id
           LEFT JOIN daily_work_reports r ON t.report_id = r.id
           WHERE t.employee_id = ANY($1) AND t.status IN ($2, $3) AND t.assigned_date >= $4 AND t.assigned_date <= $5
           ORDER BY t.priority DESC, t.assigned_date DESC`,
          [empIds, TASK_STATUS.PENDING, TASK_STATUS.IN_PROGRESS, window.startDate, window.endDate]
        )
      : { rows: [] };

    rows = tRes.rows.map((task) => ({
      taskId: task.id,
      employeeDbId: task.employee_id,
      employeeId: task.e_emp_id || 'N/A',
      employeeName: task.e_name || 'Unknown',
      shop: task.e_shop || '-',
      shopLocation: SHOP_LOCATIONS[task.e_shop] || task.e_shop || '-',
      department: task.e_dept || '-',
      designation: task.e_desig || '-',
      title: task.title,
      description: task.description || '-',
      status: task.status,
      priority: task.priority,
      assignedDate: task.assigned_date,
      dueDate: task.due_date || '-',
      reportStatus: task.r_status || 'Not Submitted',
      employeeRemarks: task.r_emp_rem || '-',
      managerRemarks: task.r_mgr_rem || '-',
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
