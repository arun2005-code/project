const express = require('express');
const { body } = require('express-validator');
const {
  submitDailyReport,
  getMyReports,
  getAllReports,
  getReportById,
  addManagerRemarks,
  getNotSubmittedEmployees,
  getReportPreview,
  downloadPDF,
  exportExcel,
  downloadAttachment,
} = require('../controllers/reportController');
const { protect, requireRole } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { ROLES } = require('../config/constants');
const handleValidation = require('../middleware/validate');

const router = express.Router();

router.use(protect);

// Employee personal report endpoints
router.post('/submit', requireRole(ROLES.EMPLOYEE), upload.array('attachments', 5), submitDailyReport);
router.get('/my', requireRole(ROLES.EMPLOYEE), getMyReports);

// MD & Shop Admin report management, preview, PDF & Excel exports (scoped in controller)
router.get('/all', requireRole(ROLES.MD, ROLES.ADMIN), getAllReports);
router.get('/not-submitted', requireRole(ROLES.MD, ROLES.ADMIN), getNotSubmittedEmployees);
router.get('/preview', requireRole(ROLES.MD, ROLES.ADMIN), getReportPreview);
router.get('/export/pdf', requireRole(ROLES.MD, ROLES.ADMIN), downloadPDF);
router.get('/export/excel', requireRole(ROLES.MD, ROLES.ADMIN), exportExcel);

// Shared (ownership/shop-checked in controller)
router.get('/:id/attachments/:filename', downloadAttachment);
router.get('/:id', getReportById);

// MD & Shop Admin manager remarks
router.patch(
  '/:id/remarks',
  requireRole(ROLES.MD, ROLES.ADMIN),
  [body('managerRemarks').trim().notEmpty().withMessage('Manager remarks cannot be empty')],
  handleValidation,
  addManagerRemarks
);

module.exports = router;
