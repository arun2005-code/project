const jwt = require('jsonwebtoken');
const { findUserWithEmployee } = require('../utils/pgStore');
const { ROLES } = require('../config/constants');

const protect = async (req, res, next) => {
  try {
    let token = null;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await findUserWithEmployee({ id: decoded.id });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account associated with this token no longer exists.',
      });
    }

    delete user.password;

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact the Managing Director.',
      });
    }

    if (user.role === ROLES.EMPLOYEE && user.employee && user.employee.status === 'Inactive') {
      return res.status(403).json({
        success: false,
        message: 'Your employee profile is inactive. Contact the Managing Director.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ success: false, message: 'Invalid authentication token.' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You do not have permission to perform this action.',
    });
  }
  next();
};

const requireSelfOrMD = (paramKey = 'employeeId') => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.user.role === ROLES.MD) return next();

  const targetId = req.params[paramKey] || req.query[paramKey] || req.body[paramKey];
  const ownId = req.user.employee ? String(req.user.employee._id) : null;

  if (!targetId || (ownId && String(targetId) === ownId)) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: 'Access denied. Employees can only access their own records.',
  });
};

const getScopedShop = (user, requestedShop) => {
  if (!user) return null;
  if (user.role === ROLES.ADMIN) {
    return user.shop || '__UNASSIGNED_SHOP__';
  }
  if (user.role === ROLES.MD) {
    return requestedShop && requestedShop !== 'all' ? requestedShop : null;
  }
  return user.employee?.shop || user.shop || null;
};

const assertEmployeeInScope = (user, employeeDoc) => {
  if (!user || !employeeDoc) return false;
  if (user.role === ROLES.MD) return true;
  if (user.role === ROLES.ADMIN) {
    return Boolean(user.shop && employeeDoc.shop === user.shop);
  }
  const ownId = user.employee ? String(user.employee._id || user.employee) : null;
  return Boolean(ownId && String(employeeDoc._id || employeeDoc) === ownId);
};

module.exports = {
  protect,
  requireRole,
  requireSelfOrMD,
  getScopedShop,
  assertEmployeeInScope,
};
