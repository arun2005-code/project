const { newId, query, mapRequest } = require('../utils/pgStore');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');

const createRequest = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const empRes = await query('SELECT * FROM employees WHERE id = $1', [employeeId]);
    const emp = empRes.rows[0];
    if (!emp) {
      return res.status(404).json({ success: false, message: 'Employee profile not found.' });
    }

    const { type, subject, message, startDate, endDate, priority } = req.body;
    const ins = await query(
      `INSERT INTO employee_requests (id, employee_id, shop, type, subject, message, start_date, end_date, priority, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Pending') RETURNING *`,
      [
        newId(),
        emp.id,
        emp.shop,
        type || 'Leave Request',
        String(subject || '').trim(),
        String(message || '').trim(),
        startDate || '',
        endDate || '',
        ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium',
      ]
    );

    res.status(201).json({
      success: true,
      message: `Request sent to ${emp.shop} Admin & MD.`,
      data: mapRequest(ins.rows[0], {
        _id: emp.id,
        employeeId: emp.employee_id,
        name: emp.name,
        shop: emp.shop,
        department: emp.department,
        designation: emp.designation,
      }),
    });
  } catch (err) {
    next(err);
  }
};

const getMyRequests = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    const r = await query(
      `SELECT req.*, u.id AS u_id, u.full_name AS u_full_name, u.role AS u_role
       FROM employee_requests req LEFT JOIN users u ON req.responded_by = u.id
       WHERE req.employee_id = $1 ORDER BY req.created_at DESC`,
      [employeeId]
    );
    const items = r.rows.map((row) =>
      mapRequest(row, null, row.u_id ? { _id: row.u_id, fullName: row.u_full_name, role: row.u_role } : null)
    );
    res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    next(err);
  }
};

const getAllRequests = async (req, res, next) => {
  try {
    const { status, type, shop } = req.query;
    const conds = [];
    const params = [];
    const scopedShop = getScopedShop(req.user, shop);
    if (scopedShop) {
      params.push(scopedShop);
      conds.push(`req.shop = $${params.length}`);
    }
    if (status && status !== 'all') {
      params.push(status);
      conds.push(`req.status = $${params.length}`);
    }
    if (type && type !== 'all') {
      params.push(type);
      conds.push(`req.type = $${params.length}`);
    }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const r = await query(
      `SELECT req.*, e.id AS e_id, e.employee_id AS e_employee_id, e.name AS e_name, e.shop AS e_shop, e.department AS e_department, e.designation AS e_designation,
              u.id AS u_id, u.full_name AS u_full_name, u.role AS u_role
       FROM employee_requests req
       JOIN employees e ON req.employee_id = e.id
       LEFT JOIN users u ON req.responded_by = u.id
       ${where}
       ORDER BY req.created_at DESC`,
      params
    );

    const items = r.rows.map((row) =>
      mapRequest(
        row,
        {
          _id: row.e_id,
          employeeId: row.e_employee_id,
          name: row.e_name,
          shop: row.e_shop,
          department: row.e_department,
          designation: row.e_designation,
        },
        row.u_id ? { _id: row.u_id, fullName: row.u_full_name, role: row.u_role } : null
      )
    );

    res.json({
      success: true,
      count: items.length,
      summary: {
        total: items.length,
        pending: items.filter((i) => i.status === 'Pending').length,
        inReview: items.filter((i) => i.status === 'In Review').length,
        approved: items.filter((i) => i.status === 'Approved' || i.status === 'Resolved').length,
        rejected: items.filter((i) => i.status === 'Rejected').length,
      },
      data: items,
    });
  } catch (err) {
    next(err);
  }
};

const respondToRequest = async (req, res, next) => {
  try {
    const { status, adminResponse } = req.body;
    const r = await query(
      `SELECT req.*, e.id AS e_id, e.shop AS e_shop, e.name AS e_name, e.employee_id AS e_employee_id, e.department AS e_department, e.designation AS e_designation
       FROM employee_requests req JOIN employees e ON req.employee_id = e.id WHERE req.id = $1`,
      [req.params.id]
    );
    const existing = r.rows[0];
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }
    if (!assertEmployeeInScope(req.user, { _id: existing.e_id, shop: existing.e_shop })) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only respond to requests from your own shop.',
      });
    }

    const upd = await query(
      `UPDATE employee_requests SET status=$1, admin_response=$2, responded_by=$3, responded_at=NOW(), updated_at=NOW()
       WHERE id=$4 RETURNING *`,
      [status || existing.status, adminResponse !== undefined ? String(adminResponse).trim() : existing.admin_response, req.user._id, req.params.id]
    );

    const populated = mapRequest(
      upd.rows[0],
      {
        _id: existing.e_id,
        employeeId: existing.e_employee_id,
        name: existing.e_name,
        shop: existing.e_shop,
        department: existing.e_department,
        designation: existing.e_designation,
      },
      { _id: req.user._id, fullName: req.user.fullName, role: req.user.role }
    );

    res.json({
      success: true,
      message: `Response sent to ${populated.employee?.name || 'employee'}.`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createRequest,
  getMyRequests,
  getAllRequests,
  respondToRequest,
};
