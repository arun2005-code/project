const ExcelJS = require('exceljs');
const { COMPANY_INFO, REPORT_TYPES } = require('../config/constants');
const { formatDisplayDate } = require('./dateUtils');

const styleHeaderBanner = (sheet, reportData, colCount) => {
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = `${COMPANY_INFO.name} — ${reportData.title}`;
  titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2958' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(1).height = 32;

  sheet.mergeCells(2, 1, 2, colCount);
  const metaCell = sheet.getCell(2, 1);
  const period =
    reportData.dateRange.startDate === reportData.dateRange.endDate
      ? `Date: ${formatDisplayDate(reportData.dateRange.startDate)}`
      : `Period: ${formatDisplayDate(reportData.dateRange.startDate)} to ${formatDisplayDate(reportData.dateRange.endDate)}`;
  metaCell.value = `${period}   |   Scope: ${reportData.shopScope || 'All Shops'}   |   Generated: ${new Date(reportData.generatedAt).toLocaleString('en-IN')}   |   Source: Live MongoDB Database`;
  metaCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFDBEAFE' } };
  metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
  metaCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  sheet.getRow(2).height = 22;

  sheet.addRow([]);
};

const styleTableRows = (sheet, headerRowIndex, colCount) => {
  const headerRow = sheet.getRow(headerRowIndex);
  headerRow.height = 24;
  for (let c = 1; c <= colCount; c += 1) {
    const cell = headerRow.getCell(c);
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  }

  for (let r = headerRowIndex + 1; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r);
    const isEven = (r - headerRowIndex) % 2 === 0;
    for (let c = 1; c <= colCount; c += 1) {
      const cell = row.getCell(c);
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      if (isEven) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      }
      if (String(cell.value).toLowerCase() === 'not submitted' || String(cell.value).toLowerCase() === 'absent') {
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFB91C1C' } };
      }
      cell.alignment = { vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    }
  }
};

const getColumnsForType = (reportType) => {
  switch (reportType) {
    case REPORT_TYPES.INDIVIDUAL_DAILY:
    case REPORT_TYPES.ALL_DAILY_SUMMARY:
      return [
        { header: 'Emp ID', key: 'employeeId', width: 12 },
        { header: 'Employee Name', key: 'employeeName', width: 22 },
        { header: 'Department', key: 'department', width: 18 },
        { header: 'Designation', key: 'designation', width: 20 },
        { header: 'Report Date', key: 'reportDate', width: 13 },
        { header: 'Attendance', key: 'attendanceStatus', width: 14 },
        { header: 'Login Time', key: 'loginTime', width: 12 },
        { header: 'Logout Time', key: 'logoutTime', width: 12 },
        { header: 'Report Status', key: 'reportStatus', width: 16 },
        { header: 'Tasks Assigned', key: 'tasksAssigned', width: 14 },
        { header: 'Completed', key: 'completedCount', width: 12 },
        { header: 'In Progress', key: 'inProgressCount', width: 12 },
        { header: 'Pending', key: 'pendingCount', width: 12 },
        { header: 'Productivity (%)', key: 'productivityScore', width: 16 },
        { header: 'Work Description', key: 'workDescription', width: 38 },
        { header: 'Employee Remarks', key: 'employeeRemarks', width: 28 },
        { header: 'Manager Remarks', key: 'managerRemarks', width: 28 },
      ];
    case REPORT_TYPES.WEEKLY_PERFORMANCE:
    case REPORT_TYPES.MONTHLY_PERFORMANCE:
      return [
        { header: 'Emp ID', key: 'employeeId', width: 12 },
        { header: 'Employee Name', key: 'employeeName', width: 22 },
        { header: 'Department', key: 'department', width: 18 },
        { header: 'Designation', key: 'designation', width: 20 },
        { header: 'Working Days', key: 'workingDays', width: 14 },
        { header: 'Present Days', key: 'presentDays', width: 14 },
        { header: 'Absent Days', key: 'absentDays', width: 13 },
        { header: 'Leave Days', key: 'leaveDays', width: 12 },
        { header: 'Work Hours', key: 'totalWorkHours', width: 14 },
        { header: 'Reports Submitted', key: 'reportsSubmitted', width: 16 },
        { header: 'Reports Missed', key: 'reportsMissed', width: 14 },
        { header: 'Tasks Assigned', key: 'tasksAssigned', width: 14 },
        { header: 'Completed', key: 'completedCount', width: 12 },
        { header: 'In Progress', key: 'inProgressCount', width: 12 },
        { header: 'Pending', key: 'pendingCount', width: 12 },
        { header: 'Completion Rate (%)', key: 'taskCompletionRate', width: 18 },
        { header: 'Productivity Score (%)', key: 'productivityScore', width: 20 },
        { header: 'Latest Manager Remarks', key: 'managerRemarks', width: 28 },
      ];
    case REPORT_TYPES.ATTENDANCE:
      return [
        { header: 'Date', key: 'date', width: 13 },
        { header: 'Emp ID', key: 'employeeId', width: 12 },
        { header: 'Employee Name', key: 'employeeName', width: 22 },
        { header: 'Department', key: 'department', width: 18 },
        { header: 'Designation', key: 'designation', width: 20 },
        { header: 'Attendance Status', key: 'attendanceStatus', width: 18 },
        { header: 'Login Time', key: 'loginTime', width: 12 },
        { header: 'Logout Time', key: 'logoutTime', width: 12 },
        { header: 'Work Duration', key: 'workDuration', width: 15 },
        { header: 'Report Status', key: 'reportStatus', width: 16 },
        { header: 'Notes', key: 'notes', width: 28 },
      ];
    case REPORT_TYPES.PENDING_TASKS:
      return [
        { header: 'Emp ID', key: 'employeeId', width: 12 },
        { header: 'Employee Name', key: 'employeeName', width: 22 },
        { header: 'Department', key: 'department', width: 18 },
        { header: 'Task Title', key: 'title', width: 28 },
        { header: 'Description', key: 'description', width: 38 },
        { header: 'Status', key: 'status', width: 14 },
        { header: 'Priority', key: 'priority', width: 12 },
        { header: 'Assigned Date', key: 'assignedDate', width: 14 },
        { header: 'Due Date', key: 'dueDate', width: 14 },
        { header: 'Manager Remarks', key: 'managerRemarks', width: 28 },
      ];
    default:
      return [];
  }
};

const generateReportExcel = async (reportData) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = `${COMPANY_INFO.displayName} HRMS`;
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Report Data', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  const columns = getColumnsForType(reportData.reportType);
  sheet.columns = columns.map((col) => ({ key: col.key, width: col.width }));

  styleHeaderBanner(sheet, reportData, columns.length);

  // Header row at row 4
  const headerRow = sheet.addRow(columns.map((c) => c.header));
  const headerRowIndex = headerRow.number;

  reportData.rows.forEach((row) => {
    const obj = {};
    columns.forEach((col) => {
      obj[col.key] = row[col.key] ?? '-';
    });
    sheet.addRow(obj);
  });

  styleTableRows(sheet, headerRowIndex, columns.length);

  // Add second sheet with Summary KPIs
  const summarySheet = workbook.addWorksheet('Summary');
  summarySheet.columns = [
    { key: 'metric', width: 32 },
    { key: 'value', width: 22 },
  ];
  summarySheet.mergeCells('A1:B1');
  const sTitle = summarySheet.getCell('A1');
  sTitle.value = `${COMPANY_INFO.name} — Report Summary`;
  sTitle.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  sTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2958' } };
  sTitle.alignment = { vertical: 'middle', indent: 1 };
  summarySheet.getRow(1).height = 28;
  summarySheet.addRow([]);
  const sHeader = summarySheet.addRow(['Metric', 'Value']);
  sHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sHeader.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
    cell.alignment = { horizontal: 'center' };
  });

  Object.entries(reportData.summary || {}).forEach(([k, v]) => {
    const label = k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
    summarySheet.addRow([label, v]);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
};

module.exports = {
  generateReportExcel,
};
