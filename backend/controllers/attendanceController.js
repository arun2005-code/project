const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const { ATTENDANCE_STATUS, EMPLOYEE_STATUS } = require('../config/constants');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');
const {
  formatDateISO,
  formatTimeHHMM,
  calculateMinutesBetween,
  isValidDateString,
} = require('../utils/dateUtils');

const checkIn = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const today = isValidDateString(req.body.date) ? req.body.date : formatDateISO();
    const loginTime = req.body.loginTime || formatTimeHHMM();
    const notes = req.body.notes || '';

    let record = await Attendance.findOne({ employee: employeeId, date: today });
    if (record && record.loginTime) {
      return res.status(409).json({
        success: false,
        message: `You have already marked check-in for ${today} at ${record.loginTime}.`,
        data: record,
      });
    }

    if (record) {
      record.loginTime = loginTime;
      record.status = ATTENDANCE_STATUS.PRESENT;
      if (notes) record.notes = notes;
      await record.save();
    } else {
      record = await Attendance.create({
        employee: employeeId,
        date: today,
        loginTime,
        status: ATTENDANCE_STATUS.PRESENT,
        notes,
        markedBy: req.user._id,
      });
    }

    res.status(201).json({
      success: true,
      message: `Check-in recorded at ${loginTime}.`,
      data: record,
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

    const record = await Attendance.findOne({ employee: employeeId, date: today });
    if (!record) {
      return res.status(404).json({
        success: false,
        message: `Please mark check-in before checking out for ${today}.`,
      });
    }

    record.logoutTime = logoutTime;
    record.workDurationMinutes = calculateMinutesBetween(record.loginTime, logoutTime);
    if (req.body.notes !== undefined) record.notes = req.body.notes;
    await record.save();

    res.json({
      success: true,
      message: `Check-out recorded at ${logoutTime}.`,
      data: record,
    });
  } catch (err) {
    next(err);
  }
};

const getTodayStatus = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    const today = formatDateISO();
    const record = employeeId ? await Attendance.findOne({ employee: employeeId, date: today }).lean() : null;
    res.json({
      success: true,
      date: today,
      data: record,
    });
  } catch (err) {
    next(err);
  }
};

const getMyAttendance = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    const { startDate, endDate } = req.query;
    const filter = { employee: employeeId };
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = startDate;
      if (endDate) filter.date.$lte = endDate;
    }

    const records = await Attendance.find(filter).sort({ date: -1 }).lean();
    res.json({
      success: true,
      count: records.length,
      summary: {
        present: records.filter((r) => r.status === ATTENDANCE_STATUS.PRESENT).length,
        halfDay: records.filter((r) => r.status === ATTENDANCE_STATUS.HALF_DAY).length,
        onLeave: records.filter((r) => r.status === ATTENDANCE_STATUS.ON_LEAVE).length,
        absent: records.filter((r) => r.status === ATTENDANCE_STATUS.ABSENT).length,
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

    // If querying a single day (default today), include all active employees so Absent/Unmarked show accurately
    if (date || (!startDate && !endDate)) {
      const targetDate = isValidDateString(date) ? date : today;
      const empFilter = { status: EMPLOYEE_STATUS.ACTIVE };
      if (scopedShop) empFilter.shop = scopedShop;
      if (employeeId && employeeId !== 'all') empFilter._id = employeeId;

      const employees = await Employee.find(empFilter).sort({ employeeId: 1 }).lean();
      const empIds = employees.map((e) => e._id);
      const records = await Attendance.find({ employee: { $in: empIds }, date: targetDate })
        .populate('employee', 'employeeId name department shop designation')
        .lean();

      const byEmp = new Map(records.map((r) => [String(r.employee?._id || r.employee), r]));
      let merged = employees.map((emp) => {
        const rec = byEmp.get(String(emp._id));
        return rec
          ? { ...rec, employee: emp, isMarked: true }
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

    const filter = {};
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
    if (status && status !== 'all') filter.status = status;
    filter.date = {};
    if (startDate) filter.date.$gte = startDate;
    if (endDate) filter.date.$lte = endDate;

    const records = await Attendance.find(filter)
      .populate('employee', 'employeeId name department shop designation')
      .sort({ date: -1 })
      .lean();

    res.json({
      success: true,
      summary: {
        total: records.length,
        present: records.filter((r) => r.status === ATTENDANCE_STATUS.PRESENT).length,
        late: records.filter((r) => r.status === ATTENDANCE_STATUS.LATE).length,
        active: records.filter((r) => r.status === ATTENDANCE_STATUS.ACTIVE).length,
        inactive: records.filter((r) => r.status === ATTENDANCE_STATUS.INACTIVE).length,
        halfDay: records.filter((r) => r.status === ATTENDANCE_STATUS.HALF_DAY).length,
        onLeave: records.filter((r) => r.status === ATTENDANCE_STATUS.ON_LEAVE).length,
        absent: records.filter((r) => r.status === ATTENDANCE_STATUS.ABSENT).length,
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

    const employee = await Employee.findById(employeeId);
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
    const record = await Attendance.findOneAndUpdate(
      { employee: employeeId, date: targetDate },
      {
        employee: employeeId,
        date: targetDate,
        status: status || ATTENDANCE_STATUS.PRESENT,
        loginTime: loginTime || '',
        logoutTime: logoutTime || '',
        workDurationMinutes: duration,
        notes: notes || '',
        markedBy: req.user._id,
      },
      { upsert: true, new: true, runValidators: true }
    ).populate('employee', 'employeeId name department designation');

    res.json({
      success: true,
      message: `Attendance updated for ${employee.name} on ${targetDate}.`,
      data: record,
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
