const { query, mapEmployee, mapAttendance, mapTask, mapReport } = require('../utils/pgStore');
const { EMPLOYEE_STATUS, ATTENDANCE_STATUS, TASK_STATUS, SHOP_LOCATIONS, SHOP_GPS, SHOPS, ROLES } = require('../config/constants');
const { formatDateISO, addDays, getDateRangeArray, getMonthRange, getWorkingDaysInRange } = require('../utils/dateUtils');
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

    const empParams = [EMPLOYEE_STATUS.ACTIVE];
    const empWhere = scopedShop ? 'WHERE status = $1 AND shop = $2' : 'WHERE status = $1';
    if (scopedShop) empParams.push(scopedShop);

    const empRes = await query(`SELECT * FROM employees ${empWhere} ORDER BY employee_id ASC`, empParams);
    const employees = empRes.rows.map(mapEmployee);
    const empIds = employees.map((e) => e._id);

    const [todayAttRes, todayRepRes, tasks30Res, reports30Res, monthTasksRes, monthRepsRes] = empIds.length
      ? await Promise.all([
          query('SELECT * FROM attendances WHERE employee_id = ANY($1) AND date = $2', [empIds, today]),
          query(
            `SELECT r.*, e.id AS e_id, e.employee_id AS e_emp_id, e.name AS e_name, e.department AS e_dept, e.shop AS e_shop
             FROM daily_work_reports r JOIN employees e ON r.employee_id = e.id
             WHERE r.employee_id = ANY($1) AND r.report_date = $2`,
            [empIds, today]
          ),
          query('SELECT * FROM tasks WHERE employee_id = ANY($1) AND assigned_date >= $2 AND assigned_date <= $3', [
            empIds,
            thirtyDaysAgo,
            today,
          ]),
          query('SELECT * FROM daily_work_reports WHERE employee_id = ANY($1) AND report_date >= $2 AND report_date <= $3', [
            empIds,
            thirtyDaysAgo,
            today,
          ]),
          query('SELECT * FROM tasks WHERE employee_id = ANY($1) AND assigned_date >= $2 AND assigned_date <= $3', [
            empIds,
            monthRange.startDate,
            today,
          ]),
          query('SELECT * FROM daily_work_reports WHERE employee_id = ANY($1) AND report_date >= $2 AND report_date <= $3', [
            empIds,
            monthRange.startDate,
            today,
          ]),
        ])
      : [{ rows: [] }, { rows: [] }, { rows: [] }, { rows: [] }, { rows: [] }, { rows: [] }];

    const activeTodayAtt = todayAttRes.rows.map((a) => mapAttendance(a));
    const activeTodayReps = todayRepRes.rows.map((r) =>
      mapReport(r, { _id: r.e_id, employeeId: r.e_emp_id, name: r.e_name, department: r.e_dept, shop: r.e_shop })
    );
    const tasks30 = tasks30Res.rows.map((t) => mapTask(t));
    const reports30 = reports30Res.rows.map((r) => mapReport(r));
    const monthTasks = monthTasksRes.rows.map((t) => mapTask(t));
    const monthReps = monthRepsRes.rows.map((r) => mapReport(r));

    const presentStatuses = [
      ATTENDANCE_STATUS.PRESENT,
      ATTENDANCE_STATUS.LATE,
      ATTENDANCE_STATUS.ACTIVE,
      ATTENDANCE_STATUS.HALF_DAY,
    ];
    const presentCount = activeTodayAtt.filter((a) => presentStatuses.includes(a.status)).length;
    const lateCount = activeTodayAtt.filter((a) => a.status === ATTENDANCE_STATUS.LATE).length;
    const absentCount = Math.max(0, employees.length - presentCount);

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
      const att = activeTodayAtt.find((a) => a.employee === emp._id);
      if (att && presentStatuses.includes(att.status)) {
        entry.present += 1;
        if (att.status === ATTENDANCE_STATUS.LATE) entry.late += 1;
      } else {
        entry.absent += 1;
      }
      if (activeTodayReps.some((r) => (r.employee?._id || r.employee) === emp._id)) {
        entry.reportsSubmitted += 1;
      }
    });
    const shopBreakdown = Array.from(shopMap.values());

    const submittedEmpIds = new Set(activeTodayReps.map((r) => r.employee?._id || r.employee));
    const notSubmittedEmployees = employees.filter((e) => !submittedEmpIds.has(e._id));

    const completedTasks = monthTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
    const pendingTasks = monthTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
    const inProgressTasks = monthTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;

    const employeeProductivity = employees.map((emp) => {
      const eTasks = monthTasks.filter((t) => t.employee === emp._id);
      const eReps = monthReps.filter((r) => r.employee === emp._id);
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

    const dailyTaskChart = getDateRangeArray(sevenDaysAgo, today).map((d) => {
      const dayTasks = tasks30.filter((t) => t.assignedDate === d);
      const dayReps = reports30.filter((r) => r.reportDate === d);
      return {
        date: d,
        label: d.slice(5),
        completed: dayTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length,
        inProgress: dayTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length,
        pending: dayTasks.filter((t) => t.status === TASK_STATUS.PENDING).length,
        reportsSubmitted: dayReps.length,
      };
    });

    const weeklyPerformance = [];
    for (let w = 3; w >= 0; w -= 1) {
      const wEnd = addDays(today, -w * 7);
      const wStart = addDays(wEnd, -6);
      const wTasks = tasks30.filter((t) => t.assignedDate >= wStart && t.assignedDate <= wEnd);
      const wReps = reports30.filter((r) => r.reportDate >= wStart && r.reportDate <= wEnd);
      const comp = wTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
      const inp = wTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;
      const pend = wTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
      weeklyPerformance.push({
        week: `Wk ${4 - w} (${wStart.slice(5)})`,
        completed: comp,
        inProgress: inp,
        pending: pend,
        reportsSubmitted: wReps.length,
        completionRate: wTasks.length ? Math.round((comp / wTasks.length) * 100) : 0,
      });
    }

    const monthlyPerformance = [];
    const baseDate = new Date();
    for (let m = 5; m >= 0; m -= 1) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - m, 1);
      const start = formatDateISO(new Date(d.getFullYear(), d.getMonth(), 1));
      const end = formatDateISO(new Date(d.getFullYear(), d.getMonth() + 1, 0));
      const label = d.toLocaleString('en-IN', { month: 'short' });
      const [mTasksRes, mRepsRes] = empIds.length
        ? await Promise.all([
            query('SELECT status FROM tasks WHERE employee_id = ANY($1) AND assigned_date >= $2 AND assigned_date <= $3', [
              empIds,
              start,
              end,
            ]),
            query('SELECT COUNT(*)::int AS cnt FROM daily_work_reports WHERE employee_id = ANY($1) AND report_date >= $2 AND report_date <= $3', [
              empIds,
              start,
              end,
            ]),
          ])
        : [{ rows: [] }, { rows: [{ cnt: 0 }] }];

      const mTasks = mTasksRes.rows;
      const comp = mTasks.filter((t) => t.status === TASK_STATUS.COMPLETED).length;
      const pend = mTasks.filter((t) => t.status === TASK_STATUS.PENDING).length;
      const inp = mTasks.filter((t) => t.status === TASK_STATUS.IN_PROGRESS).length;
      monthlyPerformance.push({
        month: label,
        completed: comp,
        inProgress: inp,
        pending: pend,
        reportsSubmitted: mRepsRes.rows[0]?.cnt || 0,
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

    const [empRes, todayAttRes, todayRepRes, monthAttRes, monthTasksRes, recentRepsRes, monthRepCntRes, weekTasksRes] =
      await Promise.all([
        query('SELECT * FROM employees WHERE id = $1', [employeeId]),
        query('SELECT * FROM attendances WHERE employee_id = $1 AND date = $2', [employeeId, today]),
        query('SELECT * FROM daily_work_reports WHERE employee_id = $1 AND report_date = $2', [employeeId, today]),
        query('SELECT * FROM attendances WHERE employee_id = $1 AND date >= $2 AND date <= $3', [
          employeeId,
          monthRange.startDate,
          today,
        ]),
        query('SELECT * FROM tasks WHERE employee_id = $1 AND assigned_date >= $2 AND assigned_date <= $3', [
          employeeId,
          monthRange.startDate,
          today,
        ]),
        query(
          `SELECT r.*, u.full_name AS reviewer_name FROM daily_work_reports r
           LEFT JOIN users u ON r.manager_reviewed_by = u.id
           WHERE r.employee_id = $1 ORDER BY r.report_date DESC LIMIT 7`,
          [employeeId]
        ),
        query('SELECT COUNT(*)::int AS cnt FROM daily_work_reports WHERE employee_id = $1 AND report_date >= $2 AND report_date <= $3', [
          employeeId,
          monthRange.startDate,
          today,
        ]),
        query('SELECT * FROM tasks WHERE employee_id = $1 AND assigned_date >= $2 AND assigned_date <= $3', [
          employeeId,
          sevenDaysAgo,
          today,
        ]),
      ]);

    const employee = mapEmployee(empRes.rows[0]);
    const todayAtt = mapAttendance(todayAttRes.rows[0]);
    const todayReport = mapReport(todayRepRes.rows[0]);
    const monthAtt = monthAttRes.rows.map((a) => mapAttendance(a));
    const monthTasks = monthTasksRes.rows.map((t) => mapTask(t));
    const recentReports = recentRepsRes.rows.map((r) =>
      mapReport(r, null, r.reviewer_name ? { _id: r.manager_reviewed_by, fullName: r.reviewer_name } : null)
    );
    const monthReportCount = monthRepCntRes.rows[0]?.cnt || 0;
    const weekTasks = weekTasksRes.rows.map((t) => mapTask(t));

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
      employee,
      todayAttendance: todayAtt,
      todayReport,
      summary: {
        presentDays: monthAtt.filter(
          (a) => a.status === ATTENDANCE_STATUS.PRESENT || a.status === ATTENDANCE_STATUS.LATE || a.status === ATTENDANCE_STATUS.HALF_DAY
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

    const empParams = [EMPLOYEE_STATUS.ACTIVE];
    const empWhere = !isMD && req.user.shop ? 'WHERE status = $1 AND shop = $2' : 'WHERE status = $1';
    if (!isMD && req.user.shop) empParams.push(req.user.shop);

    const empRes = await query(`SELECT * FROM employees ${empWhere}`, empParams);
    const employees = empRes.rows.map(mapEmployee);
    const empIds = employees.map((e) => e._id);

    const [attRes, repRes] = empIds.length
      ? await Promise.all([
          query('SELECT * FROM attendances WHERE employee_id = ANY($1) AND date = $2', [empIds, today]),
          query('SELECT * FROM daily_work_reports WHERE employee_id = ANY($1) AND report_date = $2', [empIds, today]),
        ])
      : [{ rows: [] }, { rows: [] }];

    const todayAtt = attRes.rows.map((a) => mapAttendance(a));
    const todayReps = repRes.rows.map((r) => mapReport(r));

    const presentStatuses = [
      ATTENDANCE_STATUS.PRESENT,
      ATTENDANCE_STATUS.LATE,
      ATTENDANCE_STATUS.ACTIVE,
      ATTENDANCE_STATUS.HALF_DAY,
    ];

    const list = SHOPS.map((shopName, idx) => {
      const inScope = isMD || targetShops.includes(shopName);
      const shopEmps = inScope ? employees.filter((e) => e.shop === shopName) : [];
      const shopAtt = shopEmps.map((e) => todayAtt.find((a) => a.employee === e._id)).filter(Boolean);
      const present = shopAtt.filter((a) => presentStatuses.includes(a.status)).length;
      const late = shopAtt.filter((a) => a.status === ATTENDANCE_STATUS.LATE).length;
      const absent = Math.max(0, shopEmps.length - present);
      const reportsSubmitted = shopEmps.filter((e) => todayReps.some((r) => r.employee === e._id)).length;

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
