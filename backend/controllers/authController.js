const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { query, findUserWithEmployee } = require('../utils/pgStore');

const generateToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      role: user.role,
      employeeId: user.employee ? (user.employee._id || user.employee) : null,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

const login = async (req, res, next) => {
  try {
    const { identifier, password, portal } = req.body;
    const lookup = String(identifier || '').trim().toLowerCase();

    const user = await findUserWithEmployee({ identifier: lookup });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact the MD.',
      });
    }

    if (user.role === 'employee' && user.employee && user.employee.status === 'Inactive') {
      return res.status(403).json({
        success: false,
        message: 'Your employee account is currently inactive. Please contact the MD.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username/email or password.',
      });
    }

    if (portal === 'admin' && user.role === 'employee') {
      return res.status(403).json({
        success: false,
        message: 'Employee accounts must sign in using the Employee Login tab.',
      });
    }

    if (portal === 'employee' && (user.role === 'md' || user.role === 'admin')) {
      return res.status(403).json({
        success: false,
        message: 'MD / Admin accounts must sign in using the Admin / MD Login tab.',
      });
    }

    await query('UPDATE users SET last_login = NOW(), updated_at = NOW() WHERE id = $1', [user._id]);
    user.lastLogin = new Date();
    delete user.password;

    const token = generateToken(user);

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user,
    });
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await findUserWithEmployee({ id: req.user._id });
    if (user) delete user.password;
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const resUser = await query('SELECT id, password FROM users WHERE id = $1', [req.user._id]);
    const row = resUser.rows[0];
    if (!row) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(currentPassword, row.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const salt = await bcrypt.genSalt(12);
    const hashed = await bcrypt.hash(newPassword, salt);
    await query('UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2', [hashed, req.user._id]);

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res) => {
  res.json({ success: true, message: 'Logged out successfully.' });
};

module.exports = {
  login,
  getMe,
  changePassword,
  logout,
};
