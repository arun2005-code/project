const { newId, query, mapAttendance, mapEmployee } = require('../utils/pgStore');
const { ATTENDANCE_STATUS, EMPLOYEE_STATUS } = require('../config/constants');
const { formatDateISO, formatTimeHHMM, calculateMinutesBetween, isValidDateString } = require('../utils/dateUtils');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');

const checkIn = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const today = isValidDateString(req.body.date) ? req.body.date : formatDateISO();
    const loginTime = req.body.loginTime || formatTimeHHMM();
    const notes = req.body.notes || '';

    const existingRes = await query('SELECT * FROM attendances WHERE employee_id = $1 AND date = $2', [employeeId, today]);
    const existing = existingRes.rows[0];
    if (existing && existing.login_time) {
      return res.status(409).json({
        success: false,
        message: `You have already marked check-in for ${today} at ${existing.login_time}.`,
        data: mapAttendance(existing),
      });
    }

    let row;
    if (existing) {
      const upd = await query(
        `UPDATE attendances SET login_time=$1, status=$2, notes=COALESCE(NULLIF($3,''), notes), updated_at=NOW()
         WHERE id=$4 RETURNING *`,
        [loginTime, ATTENDANCE_STATUS.PRESENT, notes, existing.id]
      );
      row = upd.rows[0];
    } else {
      const ins = await query(
        `INSERT INTO attendances (id, employee_id, date, login_time, status, notes, marked_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [newId(), employeeId, today, loginTime, ATTENDANCE_STATUS.PRESENT, notes, req.user._id]
      );
      row = ins.rows[0];
    }

    res.status(201).json({
      success: true,
      message: `Check-in recorded at ${loginTime}.`,
      data: mapAttendance(row),
    });
  } catch (err) {
    next(err);
  }
};

const checkOut = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const today = isValidDateString(req.body.date) ? req.body.date : formatDateISO();
    const logoutTime = req.body.logoutTime || formatTimeHHMM();

    const existingRes = await query('SELECT * FROM attendances WHERE employee_id = $1 AND date = $2', [employeeId, today]);
    const record = existingRes.rows[0];
    if (!record) {
      return res.status(404).json({
        success: false,
        message: `Please mark check-in before checking out for ${today}.`,
      });
    }

    const duration = calculateMinutesBetween(record.login_time, logoutTime);
    const nextNotes = req.body.notes !== undefined ? req.body.notes : record.notes;
    const upd = await query(
      `UPDATE attendances SET logout_time=$1, work_duration_minutes=$2, notes=$3, updated_at=NOW()
       WHERE id=$4 RETURNING *`,
      [logoutTime, duration, nextNotes, record.id]
    );

    res.json({
      success: true,
      message: `Check-out recorded at ${logoutTime}.`,
      data: mapAttendance(upd.rows[0]),
    });
  } catch (err) {
    next(err);
  }
};

const getTodayStatus = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    const today = formatDateISO();
    if (!employeeId) return res.json({ success: true, date: today, data: null });
    const r = await query('SELECT * FROM attendances WHERE employee_id = $1 AND date = $2', [employeeId, today]);
    res.json({ success: true, date: today, data: r.rows[0] ? mapAttendance(r.rows[0]) : null });
  } catch (err) {
    next(err);
  }
};

const getMyAttendance = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    const { startDate, endDate } = req.query;
    const params = [employeeId];
    const conds = ['employee_id = $1'];
    if (startDate) {
      params.push(startDate);
      conds.push(`date >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      conds.push(`date <= $${params.length}`);
    }
    const r = await query(`SELECT * FROM attendances WHERE ${conds.join(' AND ')} ORDER BY date DESC`, params);
    const records = r.rows.map((row) => mapAttendance(row));
    res.json({
      success: true,
      count: records.length,
      summary: {
        present: records.filter((x) => x.status === ATTENDANCE_STATUS.PRESENT).length,
        late: records.filter((x) => x.status === ATTENDANCE_STATUS.LATE).length,
        halfDay: records.filter((x) => x.status === ATTENDANCE_STATUS.HALF_DAY).length,
        onLeave: records.filter((x) => x.status === ATTENDANCE_STATUS.ON_LEAVE).length,
        absent: records.filter((x) => x.status === ATTENDANCE_STATUS.ABSENT).length,
      },
      data: records,
    });
  } catch (err) {
    next(err);
  }
};

const getAllAttendance = async (req, res, next) => {
  try {
    const { date, startDate, endDate, employeeId, status, shop } = req.query;
    const scopedShop = getScopedShop(req.user, shop);
    const today = formatDateISO();

    if (date || (!startDate && !endDate)) {
      const targetDate = isValidDateString(date) ? date : today;
      const conds = ['status = $1'];
      const params = [EMPLOYEE_STATUS.ACTIVE];
      if (scopedShop) {
        params.push(scopedShop);
        conds.push(`shop = $${params.length}`);
      }
      if (employeeId && employeeId !== 'all') {
        params.push(employeeId);
        conds.push(`id = $${params.length}`);
      }

      const empRes = await query(`SELECT * FROM employees WHERE ${conds.join(' AND ')} ORDER BY employee_id ASC`, params);
      const employees = empRes.rows.map(mapEmployee);
      const empIds = employees.map((e) => e._id);

      const attRes = empIds.length
        ? await query('SELECT * FROM attendances WHERE employee_id = ANY($1) AND date = $2', [empIds, targetDate])
        : { rows: [] };
      const byEmp = new Map(attRes.rows.map((a) => [a.employee_id, a]));

      let merged = employees.map((emp) => {
        const rec = byEmp.get(emp._id);
        return rec
          ? { ...mapAttendance(rec, emp), isMarked: true }
          : {
              _id: `absent-${emp._id}-${targetDate}`,
              employee: emp,
              date: targetDate,
              status: ATTENDANCE_STATUS.ABSENT,
              loginTime: '',
              logoutTime: '',
              workDurationMinutes: 0,
              notes: '',
              isMarked: false,
            };
      });

      if (status && status !== 'all') {
        merged = merged.filter((m) => m.status === status);
      }

      return res.json({
        success: true,
        date: targetDate,
        summary: {
          total: employees.length,
          present: merged.filter((m) => m.status === ATTENDANCE_STATUS.PRESENT).length,
          late: merged.filter((m) => m.status === ATTENDANCE_STATUS.LATE).length,
          active: merged.filter((m) => m.status === ATTENDANCE_STATUS.ACTIVE).length,
          inactive: merged.filter((m) => m.status === ATTENDANCE_STATUS.INACTIVE).length,
          halfDay: merged.filter((m) => m.status === ATTENDANCE_STATUS.HALF_DAY).length,
          onLeave: merged.filter((m) => m.status === ATTENDANCE_STATUS.ON_LEAVE).length,
          absent: merged.filter((m) => m.status === ATTENDANCE_STATUS.ABSENT).length,
        },
        data: merged,
      });
    }

    const conds = [];
    const params = [];
    if (scopedShop) {
      params.push(scopedShop);
      conds.push(`e.shop = $${params.length}`);
    }
    if (employeeId && employeeId !== 'all') {
      params.push(employeeId);
      conds.push(`a.employee_id = $${params.length}`);
    }
    if (status && status !== 'all') {
      params.push(status);
      conds.push(`a.status = $${params.length}`);
    }
    if (startDate) {
      params.push(startDate);
      conds.push(`a.date >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      conds.push(`a.date <= $${params.length}`);
    }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const r = await query(
      `SELECT a.*, e.id AS e_id, e.employee_id AS e_employee_id, e.name AS e_name, e.department AS e_department, e.shop AS e_shop, e.designation AS e_designation
       FROM attendances a JOIN employees e ON a.employee_id = e.id ${where} ORDER BY a.date DESC`,
      params
    );

    const records = r.rows.map((row) =>
      mapAttendance(row, {
        _id: row.e_id,
        employeeId: row.e_employee_id,
        name: row.e_name,
        department: row.e_department,
        shop: row.e_shop,
        designation: row.e_designation,
      })
    );

    res.json({
      success: true,
      summary: {
        total: records.length,
        present: records.filter((x) => x.status === ATTENDANCE_STATUS.PRESENT).length,
        late: records.filter((x) => x.status === ATTENDANCE_STATUS.LATE).length,
        active: records.filter((x) => x.status === ATTENDANCE_STATUS.ACTIVE).length,
        inactive: records.filter((x) => x.status === ATTENDANCE_STATUS.INACTIVE).length,
        halfDay: records.filter((x) => x.status === ATTENDANCE_STATUS.HALF_DAY).length,
        onLeave: records.filter((x) => x.status === ATTENDANCE_STATUS.ON_LEAVE).length,
        absent: records.filter((x) => x.status === ATTENDANCE_STATUS.ABSENT).length,
      },
      data: records,
    });
  } catch (err) {
    next(err);
  }
};

const markAttendanceByMD = async (req, res, next) => {
  try {
    const { employeeId, date, status, loginTime, logoutTime, notes } = req.body;
    const targetDate = isValidDateString(date) ? date : formatDateISO();

    const empRes = await query('SELECT * FROM employees WHERE id = $1', [employeeId]);
    const employee = mapEmployee(empRes.rows[0]);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }
    if (!assertEmployeeInScope(req.user, employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only mark attendance for employees in your own shop.',
      });
    }

    const duration = calculateMinutesBetween(loginTime, logoutTime);
    const upRes = await query(
      `INSERT INTO attendances (id, employee_id, date, status, login_time, logout_time, work_duration_minutes, notes, marked_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       ON CONFLICT (employee_id, date) DO UPDATE SET
         status=EXCLUDED.status, login_time=EXCLUDED.login_time, logout_time=EXCLUDED.logout_time,
         work_duration_minutes=EXCLUDED.work_duration_minutes, notes=EXCLUDED.notes, marked_by=EXCLUDED.marked_by, updated_at=NOW()
       RETURNING *`,
      [newId(), employeeId, targetDate, status || ATTENDANCE_STATUS.PRESENT, loginTime || '', logoutTime || '', duration, notes || '', req.user._id]
    );

    res.json({
      success: true,
      message: `Attendance updated for ${employee.name} on ${targetDate}.`,
      data: mapAttendance(upRes.rows[0], employee),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  checkIn,
  checkOut,
  getTodayStatus,
  getMyAttendance,
  getAllAttendance,
  markAttendanceByMD,
};
