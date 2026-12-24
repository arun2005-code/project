const EmployeeRequest = require('../models/EmployeeRequest');
const Employee = require('../models/Employee');
const { ROLES } = require('../config/constants');
const { getScopedShop, assertEmployeeInScope } = require('../middleware/auth');

const createRequest = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    if (!employeeId) {
      return res.status(400).json({ success: false, message: 'No employee profile linked to this account.' });
    }

    const emp = await Employee.findById(employeeId).lean();
    if (!emp) {
      return res.status(404).json({ success: false, message: 'Employee profile not found.' });
    }

    const { type, subject, message, startDate, endDate, priority } = req.body;
    const doc = await EmployeeRequest.create({
      employee: emp._id,
      shop: emp.shop,
      type: type || 'Leave Request',
      subject: String(subject || '').trim(),
      message: String(message || '').trim(),
      startDate: startDate || '',
      endDate: endDate || '',
      priority: ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium',
      status: 'Pending',
    });

    const populated = await EmployeeRequest.findById(doc._id)
      .populate('employee', 'employeeId name shop department designation')
      .lean();

    res.status(201).json({
      success: true,
      message: `Request sent to ${emp.shop} Admin & MD.`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
};

const getMyRequests = async (req, res, next) => {
  try {
    const employeeId = req.user.employee?._id || req.user.employee;
    const items = await EmployeeRequest.find({ employee: employeeId })
      .populate('respondedBy', 'fullName role')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    next(err);
  }
};

const getAllRequests = async (req, res, next) => {
  try {
    const { status, type, shop } = req.query;
    const filter = {};
    const scopedShop = getScopedShop(req.user, shop);
    if (scopedShop) filter.shop = scopedShop;
    if (status && status !== 'all') filter.status = status;
    if (type && type !== 'all') filter.type = type;

    const items = await EmployeeRequest.find(filter)
      .populate('employee', 'employeeId name shop department designation')
      .populate('respondedBy', 'fullName role')
      .sort({ createdAt: -1 })
      .lean();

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
    const item = await EmployeeRequest.findById(req.params.id).populate('employee', 'shop name employeeId');
    if (!item) {
      return res.status(404).json({ success: false, message: 'Request not found.' });
    }

    if (!assertEmployeeInScope(req.user, item.employee)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only respond to requests from your own shop.',
      });
    }

    if (status) item.status = status;
    if (adminResponse !== undefined) item.adminResponse = String(adminResponse).trim();
    item.respondedBy = req.user._id;
    item.respondedAt = new Date();
    await item.save();

    const populated = await EmployeeRequest.findById(item._id)
      .populate('employee', 'employeeId name shop department designation')
      .populate('respondedBy', 'fullName role')
      .lean();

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
