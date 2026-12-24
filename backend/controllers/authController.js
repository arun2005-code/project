const jwt = require('jsonwebtoken');
const User = require('../models/User');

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

    const user = await User.findOne({
      $or: [{ username: lookup }, { email: lookup }],
    })
      .select('+password')
      .populate('employee');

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

    const isMatch = await user.comparePassword(password);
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

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user);

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('employee');
    res.json({
      success: true,
      user,
    });
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = newPassword;
    await user.save();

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
