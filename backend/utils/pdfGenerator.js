const PDFDocument = require('pdfkit');
const { COMPANY_INFO, REPORT_TYPES } = require('../config/constants');
const { formatDisplayDate } = require('./dateUtils');

// Corporate NexaShift Color Palette
const COLORS = {
  navy: '#0F2958',
  primary: '#1D4ED8',
  blueLight: '#DBEAFE',
  blueTint: '#EFF6FF',
  slate900: '#0F172A',
  slate700: '#334155',
  slate500: '#64748B',
  slate300: '#CBD5E1',
  slate100: '#F1F5F9',
  white: '#FFFFFF',
  green: '#15803D',
  greenBg: '#DCFCE7',
  amber: '#B45309',
  amberBg: '#FEF3C7',
  red: '#B91C1C',
  redBg: '#FEE2E2',
};

const drawNexaShiftLogo = (doc, x, y, size = 34) => {
  doc.save();
  doc.roundedRect(x, y, size, size, 6).fill(COLORS.white);
  doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(size * 0.44);
  doc.text('NS', x, y + size * 0.27, { width: size, align: 'center', lineBreak: false });
  doc.restore();
};

const drawHeader = (doc, reportData) => {
  const pageWidth = doc.page.width;
  const margin = doc.page.margins.left;
  const headerHeight = 82;

  // Blue corporate header banner
  doc.save();
  doc.rect(0, 0, pageWidth, headerHeight).fill(COLORS.navy);
  doc.rect(0, headerHeight - 4, pageWidth, 4).fill(COLORS.primary);

  drawNexaShiftLogo(doc, margin, 22, 36);

  // Company Title
  doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(18);
  doc.text(COMPANY_INFO.name, margin + 46, 20, { lineBreak: false });
  doc.fillColor('#BFDBFE').font('Helvetica').fontSize(8.5);
  doc.text(COMPANY_INFO.tagline, margin + 46, 42, { lineBreak: false });
  doc.text(`${COMPANY_INFO.website}  |  ${COMPANY_INFO.email}`, margin + 46, 54, { lineBreak: false });

  // Report title on right
  const rightBoxWidth = pageWidth - margin * 2 - 220;
  doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(12);
  doc.text(reportData.title, margin + 220, 22, { width: rightBoxWidth, align: 'right', lineBreak: false });

  const periodText =
    reportData.dateRange.startDate === reportData.dateRange.endDate
      ? `Date: ${formatDisplayDate(reportData.dateRange.startDate)}`
      : `Period: ${formatDisplayDate(reportData.dateRange.startDate)} - ${formatDisplayDate(reportData.dateRange.endDate)}`;
  doc.fillColor('#DBEAFE').font('Helvetica').fontSize(8.5);
  doc.text(`${periodText}  |  Scope: ${reportData.shopScope || 'All Shops'}`, margin + 220, 41, {
    width: rightBoxWidth,
    align: 'right',
    lineBreak: false,
  });
  doc.text(`Generated: ${new Date(reportData.generatedAt).toLocaleString('en-IN')}`, margin + 220, 54, {
    width: rightBoxWidth,
    align: 'right',
    lineBreak: false,
  });

  doc.restore();
  doc.y = headerHeight + 18;
};

const drawSectionTitle = (doc, title) => {
  const margin = doc.page.margins.left;
  const contentWidth = doc.page.width - margin * 2;
  if (doc.y > doc.page.height - 95) {
    doc.addPage();
  }
  doc.save();
  doc.rect(margin, doc.y, 4, 15).fill(COLORS.primary);
  doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(11);
  doc.text(title, margin + 10, doc.y + 2, { width: contentWidth - 10, lineBreak: false });
  doc.restore();
  doc.y += 22;
};

const drawSummaryStrip = (doc, cards) => {
  const margin = doc.page.margins.left;
  const contentWidth = doc.page.width - margin * 2;
  const gap = 8;
  const cardWidth = (contentWidth - gap * (cards.length - 1)) / cards.length;
  const cardHeight = 46;
  const startY = doc.y;

  cards.forEach((card, i) => {
    const x = margin + i * (cardWidth + gap);
    doc.save();
    doc.roundedRect(x, startY, cardWidth, cardHeight, 5).fillAndStroke(COLORS.blueTint, COLORS.blueLight);
    doc.fillColor(COLORS.slate500).font('Helvetica-Bold').fontSize(7);
    doc.text(card.label.toUpperCase(), x + 6, startY + 9, { width: cardWidth - 12, align: 'center', lineBreak: false });
    doc.fillColor(card.color || COLORS.navy).font('Helvetica-Bold').fontSize(14);
    doc.text(String(card.value), x + 6, startY + 23, { width: cardWidth - 12, align: 'center', lineBreak: false });
    doc.restore();
  });

  doc.y = startY + cardHeight + 16;
};

const drawTable = (doc, columns, rows, options = {}) => {
  const margin = doc.page.margins.left;
  const contentWidth = doc.page.width - margin * 2;
  const headerHeight = 22;
  const minRowHeight = 20;
  const cellPadX = 5;
  const cellPadY = 5;

  const totalWeight = columns.reduce((s, c) => s + c.width, 0);
  const colWidths = columns.map((c) => (c.width / totalWeight) * contentWidth);

  const renderHeaderRow = (y) => {
    doc.save();
    doc.rect(margin, y, contentWidth, headerHeight).fill(COLORS.navy);
    let cx = margin;
    doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(7.5);
    columns.forEach((col, i) => {
      doc.text(col.label, cx + cellPadX, y + 7, {
        width: colWidths[i] - cellPadX * 2,
        align: col.align || 'left',
        lineBreak: false,
      });
      cx += colWidths[i];
    });
    doc.restore();
    return y + headerHeight;
  };

  let y = doc.y;
  if (y > doc.page.height - 80) {
    doc.addPage();
    y = doc.y;
  }
  y = renderHeaderRow(y);

  if (!rows.length) {
    doc.save();
    doc.rect(margin, y, contentWidth, 28).fillAndStroke(COLORS.slate100, COLORS.slate300);
    doc.fillColor(COLORS.slate500).font('Helvetica-Oblique').fontSize(8.5);
    doc.text(options.emptyMessage || 'No records found in database for the selected filters.', margin, y + 9, {
      width: contentWidth,
      align: 'center',
      lineBreak: false,
    });
    doc.restore();
    doc.y = y + 36;
    return;
  }

  rows.forEach((row, idx) => {
    doc.font('Helvetica').fontSize(7.5);
    const cellHeights = columns.map((col, i) => {
      const text = String(col.value(row) ?? '-');
      return doc.heightOfString(text, { width: colWidths[i] - cellPadX * 2 });
    });
    const rowHeight = Math.max(minRowHeight, Math.max(...cellHeights) + cellPadY * 2);

    if (y + rowHeight > doc.page.height - 52) {
      doc.addPage();
      y = renderHeaderRow(doc.page.margins.top);
    }

    const bg = idx % 2 === 0 ? COLORS.white : COLORS.slate100;
    doc.save();
    doc.rect(margin, y, contentWidth, rowHeight).fill(bg);
    doc.rect(margin, y + rowHeight, contentWidth, 0.5).fill(COLORS.slate300);

    let cx = margin;
    columns.forEach((col, i) => {
      const val = String(col.value(row) ?? '-');
      let textColor = COLORS.slate900;
      if (col.color) textColor = col.color(val, row) || COLORS.slate900;
      doc.fillColor(textColor).font(col.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5);
      doc.text(val, cx + cellPadX, y + cellPadY, {
        width: colWidths[i] - cellPadX * 2,
        align: col.align || 'left',
      });
      cx += colWidths[i];
    });
    doc.restore();
    y += rowHeight;
  });

  doc.y = y + 14;
};

const drawKeyValueBox = (doc, items) => {
  const margin = doc.page.margins.left;
  const contentWidth = doc.page.width - margin * 2;
  const cols = 2;
  const colW = contentWidth / cols;
  const startY = doc.y;
  const rowH = 18;
  const totalRows = Math.ceil(items.length / cols);
  const boxH = totalRows * rowH + 14;

  if (startY + boxH > doc.page.height - 55) {
    doc.addPage();
  }
  const y0 = doc.y;
  doc.save();
  doc.roundedRect(margin, y0, contentWidth, boxH, 5).fillAndStroke(COLORS.slate100, COLORS.slate300);
  items.forEach((item, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = margin + col * colW + 12;
    const y = y0 + 8 + row * rowH;
    doc.fillColor(COLORS.slate500).font('Helvetica-Bold').fontSize(7.5);
    doc.text(`${item.label}:`, x, y, { width: 95, lineBreak: false });
    doc.fillColor(item.color || COLORS.slate900).font('Helvetica').fontSize(8);
    doc.text(String(item.value ?? '-'), x + 98, y, { width: colW - 114, lineBreak: false });
  });
  doc.restore();
  doc.y = y0 + boxH + 14;
};

const drawParagraphBox = (doc, title, text, accentColor = COLORS.primary) => {
  const margin = doc.page.margins.left;
  const contentWidth = doc.page.width - margin * 2;
  const body = String(text || 'Not Provided');
  doc.font('Helvetica').fontSize(8.5);
  const textH = doc.heightOfString(body, { width: contentWidth - 20 });
  const boxH = Math.max(38, textH + 28);

  if (doc.y + boxH > doc.page.height - 55) {
    doc.addPage();
  }
  const y0 = doc.y;
  doc.save();
  doc.roundedRect(margin, y0, contentWidth, boxH, 4).fillAndStroke(COLORS.white, COLORS.slate300);
  doc.rect(margin, y0, 3.5, boxH).fill(accentColor);
  doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(8);
  doc.text(title, margin + 12, y0 + 7, { lineBreak: false });
  doc.fillColor(COLORS.slate700).font('Helvetica').fontSize(8.5);
  doc.text(body, margin + 12, y0 + 20, { width: contentWidth - 24 });
  doc.restore();
  doc.y = y0 + boxH + 10;
};

const statusColor = (val) => {
  const s = String(val).toLowerCase();
  if (s.includes('not submitted') || s === 'absent' || s === 'high' || s === 'inactive') return COLORS.red;
  if (s === 'completed' || s === 'present' || s === 'active' || s === 'reviewed' || s === 'submitted') return COLORS.green;
  if (s === 'pending' || s === 'in progress' || s === 'late' || s === 'half day' || s === 'medium') return COLORS.amber;
  return COLORS.slate900;
};

const renderAllDailySummary = (doc, reportData) => {
  const s = reportData.summary;
  drawSummaryStrip(doc, [
    { label: 'Total Employees', value: s.totalEmployees, color: COLORS.navy },
    { label: 'Present / Absent', value: `${s.presentEmployees} / ${s.absentEmployees}`, color: COLORS.primary },
    { label: 'Submitted / Missing', value: `${s.submittedReports} / ${s.notSubmittedReports}`, color: s.notSubmittedReports > 0 ? COLORS.red : COLORS.green },
    { label: 'Completed Tasks', value: s.completedTasks, color: COLORS.green },
    { label: 'Pending Tasks', value: s.pendingTasks, color: COLORS.red },
  ]);

  drawSectionTitle(doc, 'Employee-Wise Daily Work & Attendance Summary');
  drawTable(
    doc,
    [
      { label: 'Emp ID', width: 9, bold: true, value: (r) => r.employeeId },
      { label: 'Employee Name', width: 16, bold: true, value: (r) => r.employeeName },
      { label: 'Department', width: 12, value: (r) => r.department },
      { label: 'Attendance', width: 10, align: 'center', value: (r) => r.attendanceStatus, color: statusColor },
      { label: 'In / Out', width: 11, align: 'center', value: (r) => `${r.loginTime}-${r.logoutTime}` },
      { label: 'Done / WIP / Pend', width: 13, align: 'center', value: (r) => `${r.completedCount} / ${r.inProgressCount} / ${r.pendingCount}` },
      { label: 'Report Status', width: 12, align: 'center', value: (r) => r.reportStatus, color: statusColor },
      { label: 'Score', width: 7, align: 'center', bold: true, value: (r) => `${r.productivityScore}%` },
      { label: 'Remarks', width: 10, value: (r) => (r.managerRemarks && r.managerRemarks !== '-' ? r.managerRemarks : r.employeeRemarks) },
    ],
    reportData.rows
  );

  // Add detailed employee & manager remarks for submitted reports
  const withNotes = reportData.rows.filter(
    (r) => r.reportStatus !== 'Not Submitted' && ((r.employeeRemarks && r.employeeRemarks !== '-') || (r.managerRemarks && r.managerRemarks !== '-'))
  );
  if (withNotes.length) {
    drawSectionTitle(doc, 'Employee & Manager Remarks Summary');
    drawTable(
      doc,
      [
        { label: 'Employee', width: 20, bold: true, value: (r) => `${r.employeeName} (${r.employeeId})` },
        { label: 'Work Highlight', width: 32, value: (r) => r.workDescription.slice(0, 140) },
        { label: 'Employee Remarks', width: 24, value: (r) => r.employeeRemarks },
        { label: 'Manager Remarks', width: 24, value: (r) => r.managerRemarks },
      ],
      withNotes
    );
  }
};

const renderPerformanceReport = (doc, reportData) => {
  const s = reportData.summary;
  drawSummaryStrip(doc, [
    { label: 'Employees', value: s.totalEmployees, color: COLORS.navy },
    { label: 'Working Days', value: s.workingDays, color: COLORS.primary },
    { label: 'Reports Submitted', value: s.totalReportsSubmitted, color: COLORS.primary },
    { label: 'Completed Tasks', value: s.completedTasks, color: COLORS.green },
    { label: 'Pending Tasks', value: s.pendingTasks, color: COLORS.red },
    { label: 'Avg Productivity', value: `${s.avgProductivity}%`, color: COLORS.navy },
  ]);

  drawSectionTitle(doc, 'Task-Based Employee Performance Summary');
  doc.fillColor(COLORS.slate500).font('Helvetica-Oblique').fontSize(7.5);
  doc.text('Note: Productivity Score is computed from completed/in-progress tasks (75%) and daily report consistency (25%), not login duration.', {
    lineBreak: true,
  });
  doc.y += 6;

  drawTable(
    doc,
    [
      { label: 'Emp ID', width: 9, bold: true, value: (r) => r.employeeId },
      { label: 'Employee Name', width: 17, bold: true, value: (r) => r.employeeName },
      { label: 'Department', width: 13, value: (r) => r.department },
      { label: 'Pres / Abs', width: 10, align: 'center', value: (r) => `${r.presentDays} / ${r.absentDays}` },
      { label: 'Reports', width: 11, align: 'center', value: (r) => `${r.reportsSubmitted}/${r.workingDays}` },
      { label: 'Done / WIP / Pend', width: 14, align: 'center', value: (r) => `${r.completedCount} / ${r.inProgressCount} / ${r.pendingCount}` },
      { label: 'Completion', width: 9, align: 'center', value: (r) => `${r.taskCompletionRate}%` },
      { label: 'Score', width: 8, align: 'center', bold: true, value: (r) => `${r.productivityScore}%`, color: (v, r) => (r.productivityScore >= 75 ? COLORS.green : r.productivityScore >= 45 ? COLORS.amber : COLORS.red) },
      { label: 'Latest Manager Remarks', width: 14, value: (r) => r.managerRemarks },
    ],
    reportData.rows
  );
};

const renderAttendanceReport = (doc, reportData) => {
  const s = reportData.summary;
  drawSummaryStrip(doc, [
    { label: 'Total Records', value: s.totalRecords, color: COLORS.navy },
    { label: 'Present', value: s.present, color: COLORS.green },
    { label: 'Half Day', value: s.halfDay, color: COLORS.amber },
    { label: 'On Leave', value: s.onLeave, color: COLORS.primary },
    { label: 'Absent', value: s.absent, color: COLORS.red },
  ]);

  drawSectionTitle(doc, 'Detailed Attendance Log');
  drawTable(
    doc,
    [
      { label: 'Date', width: 11, value: (r) => r.date },
      { label: 'Emp ID', width: 9, bold: true, value: (r) => r.employeeId },
      { label: 'Employee Name', width: 17, bold: true, value: (r) => r.employeeName },
      { label: 'Department', width: 13, value: (r) => r.department },
      { label: 'Status', width: 10, align: 'center', value: (r) => r.attendanceStatus, color: statusColor },
      { label: 'Login', width: 8, align: 'center', value: (r) => r.loginTime },
      { label: 'Logout', width: 8, align: 'center', value: (r) => r.logoutTime },
      { label: 'Duration', width: 10, align: 'center', value: (r) => r.workDuration },
      { label: 'Report Status', width: 14, align: 'center', value: (r) => r.reportStatus, color: statusColor },
    ],
    reportData.rows
  );
};

const renderPendingTasksReport = (doc, reportData) => {
  const s = reportData.summary;
  drawSummaryStrip(doc, [
    { label: 'Total Open Tasks', value: s.totalOpenTasks, color: COLORS.navy },
    { label: 'Pending', value: s.pendingCount, color: COLORS.red },
    { label: 'In Progress', value: s.inProgressCount, color: COLORS.amber },
    { label: 'High Priority', value: s.highPriorityCount, color: COLORS.red },
  ]);

  drawSectionTitle(doc, 'Open Pending & In-Progress Tasks');
  drawTable(
    doc,
    [
      { label: 'Emp ID', width: 9, bold: true, value: (r) => r.employeeId },
      { label: 'Employee', width: 15, bold: true, value: (r) => r.employeeName },
      { label: 'Task Title', width: 20, bold: true, value: (r) => r.title },
      { label: 'Description', width: 22, value: (r) => r.description },
      { label: 'Status', width: 11, align: 'center', value: (r) => r.status, color: statusColor },
      { label: 'Priority', width: 8, align: 'center', value: (r) => r.priority, color: statusColor },
      { label: 'Assigned', width: 10, align: 'center', value: (r) => r.assignedDate },
      { label: 'Manager Remarks', width: 13, value: (r) => r.managerRemarks },
    ],
    reportData.rows,
    { emptyMessage: 'Great news! No pending or in-progress tasks found for the selected range.' }
  );
};

const addFootersAndPageNumbers = (doc) => {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    const margin = doc.page.margins.left;
    const footerY = doc.page.height - 34;
    const contentWidth = doc.page.width - margin * 2;

    doc.save();
    doc.moveTo(margin, footerY - 6).lineTo(margin + contentWidth, footerY - 6).lineWidth(0.6).strokeColor(COLORS.slate300).stroke();
    doc.fillColor(COLORS.slate500).font('Helvetica').fontSize(7.5);
    doc.text(
      `CONFIDENTIAL  |  ${COMPANY_INFO.name} HRMS — System-Generated Report from Live MongoDB Records`,
      margin,
      footerY,
      { width: contentWidth - 100, lineBreak: false }
    );
    doc.text(`Page ${i + 1} of ${range.count}`, margin + contentWidth - 95, footerY, {
      width: 95,
      align: 'right',
      lineBreak: false,
    });
    doc.restore();
  }
};

/**
 * Generates a PDF Buffer for any of the 6 GopiTech HRMS report types.
 */
const generateReportPDF = (reportData) =>
  new Promise((resolve, reject) => {
    const isLandscape = reportData.reportType !== REPORT_TYPES.INDIVIDUAL_DAILY;
    const doc = new PDFDocument({
      size: 'A4',
      layout: isLandscape ? 'landscape' : 'portrait',
      margins: { top: 36, bottom: 48, left: 36, right: 36 },
      bufferPages: true,
      info: {
        Title: `${COMPANY_INFO.name} - ${reportData.title}`,
        Author: `${COMPANY_INFO.displayName} HRMS`,
        Subject: reportData.title,
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Fix sequential numbering column in Individual Daily report cleanly
    drawHeader(doc, reportData);

    switch (reportData.reportType) {
      case REPORT_TYPES.INDIVIDUAL_DAILY:
        renderIndividualDailyClean(doc, reportData);
        break;
      case REPORT_TYPES.ALL_DAILY_SUMMARY:
        renderAllDailySummary(doc, reportData);
        break;
      case REPORT_TYPES.WEEKLY_PERFORMANCE:
      case REPORT_TYPES.MONTHLY_PERFORMANCE:
        renderPerformanceReport(doc, reportData);
        break;
      case REPORT_TYPES.ATTENDANCE:
        renderAttendanceReport(doc, reportData);
        break;
      case REPORT_TYPES.PENDING_TASKS:
        renderPendingTasksReport(doc, reportData);
        break;
      default:
        renderAllDailySummary(doc, reportData);
    }

    addFootersAndPageNumbers(doc);
    doc.end();
  });

const renderIndividualDailyClean = (doc, reportData) => {
  const r = reportData.rows[0];
  if (!r) {
    drawParagraphBox(doc, 'No Employee Found', 'No matching employee record was found in MongoDB.');
    return;
  }

  drawSectionTitle(doc, 'Employee & Attendance Details');
  drawKeyValueBox(doc, [
    { label: 'Employee Name', value: r.employeeName },
    { label: 'Employee ID', value: r.employeeId },
    { label: 'Department', value: r.department },
    { label: 'Designation', value: r.designation },
    { label: 'Email', value: r.email },
    { label: 'Phone', value: r.phone },
    { label: 'Report Date', value: formatDisplayDate(r.reportDate) },
    { label: 'Report Status', value: r.reportStatus, color: statusColor(r.reportStatus) },
    { label: 'Attendance Status', value: r.attendanceStatus, color: statusColor(r.attendanceStatus) },
    { label: 'Login / Logout', value: `${r.loginTime} / ${r.logoutTime} (${r.workDuration})` },
  ]);

  drawSummaryStrip(doc, [
    { label: 'Tasks Assigned', value: r.tasksAssigned, color: COLORS.navy },
    { label: 'Completed Tasks', value: r.completedCount, color: COLORS.green },
    { label: 'Work in Progress', value: r.inProgressCount, color: COLORS.amber },
    { label: 'Pending Tasks', value: r.pendingCount, color: COLORS.red },
    { label: 'Productivity Score', value: `${r.productivityScore}%`, color: COLORS.primary },
  ]);

  drawSectionTitle(doc, "Today's Work Description");
  drawParagraphBox(
    doc,
    'Submitted Work Summary',
    r.workDescription,
    r.reportStatus === 'Not Submitted' ? COLORS.red : COLORS.primary
  );

  const taskCols = [
    { label: '#', width: 7, align: 'center', value: (t) => t._num },
    { label: 'Task Title', width: 32, bold: true, value: (t) => t.title },
    { label: 'Description', width: 47, value: (t) => t.description || '-' },
    { label: 'Priority', width: 14, align: 'center', value: (t) => t.priority || 'Medium', color: statusColor },
  ];

  drawSectionTitle(doc, 'Completed Tasks');
  drawTable(
    doc,
    taskCols,
    (r.completedTasks || []).map((t, i) => ({ ...t, _num: i + 1 })),
    { emptyMessage: 'No completed tasks recorded for this date.' }
  );

  drawSectionTitle(doc, 'Work Progress (In Progress Tasks)');
  drawTable(
    doc,
    taskCols,
    (r.inProgressTasks || []).map((t, i) => ({ ...t, _num: i + 1 })),
    { emptyMessage: 'No in-progress tasks recorded for this date.' }
  );

  drawSectionTitle(doc, 'Pending Tasks');
  drawTable(
    doc,
    taskCols,
    (r.pendingTasks || []).map((t, i) => ({ ...t, _num: i + 1 })),
    { emptyMessage: 'No pending tasks recorded for this date.' }
  );

  drawSectionTitle(doc, 'Remarks & Review');
  drawParagraphBox(doc, 'Employee Remarks', r.employeeRemarks, COLORS.primary);
  drawParagraphBox(doc, 'Manager (MD) Remarks', r.managerRemarks, COLORS.navy);
};

module.exports = {
  generateReportPDF,
};
