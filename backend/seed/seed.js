require('dotenv').config({ path: require('path').resolve(__dirname, '../.env.local') });
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const { newId, query } = require('../utils/pgStore');
const { ROLES, EMPLOYEE_STATUS, ATTENDANCE_STATUS, TASK_STATUS, REPORT_STATUS } = require('../config/constants');
const { formatDateISO, addDays, calculateMinutesBetween, parseLocalDate } = require('../utils/dateUtils');

const EMPLOYEES_SEED = [
  { employeeId: 'GT-001', name: 'Kumar', username: 'kumar', email: 'kumar@gopitech.com', phone: '+91 98401 11201', department: 'Engineering', shop: 'Chennai Shop (T. Nagar)', designation: 'Senior Full Stack Developer', joiningDate: '2024-02-12', avatarColor: '#1D4ED8', baseSalary: 65000, fineAmount: 0, fineReason: '' },
  { employeeId: 'GT-002', name: 'Priya Dharshini', username: 'priya.dharshini', email: 'priya.dharshini@gopitech.com', phone: '+91 98401 11202', department: 'Engineering', shop: 'Chennai Shop (T. Nagar)', designation: 'Frontend Engineer', joiningDate: '2024-04-08', avatarColor: '#0284C7', baseSalary: 48000, fineAmount: 0, fineReason: '' },
  { employeeId: 'GT-003', name: 'Suresh Babu', username: 'suresh.babu', email: 'suresh.babu@gopitech.com', phone: '+91 98401 11203', department: 'Engineering', shop: 'Coimbatore Shop (RS Puram)', designation: 'Backend Developer', joiningDate: '2024-05-20', avatarColor: '#0F766E', baseSalary: 46000, fineAmount: 500, fineReason: 'Late check-in fine' },
  { employeeId: 'GT-004', name: 'Kavya Nair', username: 'kavya.nair', email: 'kavya.nair@gopitech.com', phone: '+91 98401 11204', department: 'Product & Design', shop: 'Coimbatore Shop (RS Puram)', designation: 'UI/UX Designer', joiningDate: '2024-07-01', avatarColor: '#4F46E5', baseSalary: 42000, fineAmount: 0, fineReason: '' },
  { employeeId: 'GT-005', name: 'Vigneshwaran M', username: 'vignesh.m', email: 'vignesh.m@gopitech.com', phone: '+91 98401 11205', department: 'Quality Assurance', shop: 'Madurai Shop (KK Nagar)', designation: 'QA Automation Engineer', joiningDate: '2024-08-19', avatarColor: '#0369A1', baseSalary: 40000, fineAmount: 0, fineReason: '' },
  { employeeId: 'GT-006', name: 'Divya Krishnan', username: 'divya.krishnan', email: 'divya.krishnan@gopitech.com', phone: '+91 98401 11206', department: 'Human Resources', shop: 'Madurai Shop (KK Nagar)', designation: 'HR Executive', joiningDate: '2023-11-15', avatarColor: '#1E40AF', baseSalary: 36000, fineAmount: 500, fineReason: 'Late check-in fine' },
  { employeeId: 'GT-007', name: 'Rajesh Kumar', username: 'rajesh.kumar', email: 'rajesh.kumar@gopitech.com', phone: '+91 98401 11207', department: 'Sales & Marketing', shop: 'Bengaluru Shop (Indiranagar)', designation: 'Business Development Lead', joiningDate: '2024-01-10', avatarColor: '#0E7490', baseSalary: 52000, fineAmount: 0, fineReason: '' },
  { employeeId: 'GT-008', name: 'Sneha Reddy', username: 'sneha.reddy', email: 'sneha.reddy@gopitech.com', phone: '+91 98401 11208', department: 'Finance & Accounts', shop: 'Bengaluru Shop (Indiranagar)', designation: 'Accounts Officer', joiningDate: '2024-03-04', avatarColor: '#2563EB', baseSalary: 38000, fineAmount: 0, fineReason: '' },
  { employeeId: 'GT-009', name: 'Deepak Sharma', username: 'deepak.sharma', email: 'deepak.sharma@gopitech.com', phone: '+91 98401 11209', department: 'Operations', shop: 'Salem Shop (Five Roads)', designation: 'Operations Coordinator', joiningDate: '2024-09-02', avatarColor: '#1D4ED8', baseSalary: 34000, fineAmount: 0, fineReason: '' },
  { employeeId: 'GT-010', name: 'Meena Lakshmi', username: 'meena.lakshmi', email: 'meena.lakshmi@gopitech.com', phone: '+91 98401 11210', department: 'Customer Support', shop: 'Salem Shop (Five Roads)', designation: 'Technical Support Specialist', joiningDate: '2024-10-14', avatarColor: '#0284C7', baseSalary: 30000, fineAmount: 1000, fineReason: 'Unscheduled absence fine' },
];

const TASK_TEMPLATES = {
  Engineering: ['Build REST API endpoint & unit checks', 'Optimize database query', 'Implement responsive UI module', 'Review pull requests & fix edge cases'],
  'Product & Design': ['Design dashboard wireframes in Figma', 'Refine mobile responsive breakpoints', 'Update corporate component library', 'Conduct usability review session'],
  'Quality Assurance': ['Execute regression suite for latest release', 'Automate login & report submission flows', 'Verify bug fixes and update tracker', 'Prepare test sign-off summary'],
  'Human Resources': ['Screen candidate profiles for open roles', 'Coordinate onboarding documentation', 'Audit monthly leave & attendance records', 'Schedule performance review check-ins'],
  'Sales & Marketing': ['Follow up with qualified enterprise leads', 'Prepare client proposal deck', 'Review weekly campaign analytics', 'Host product discovery call'],
  'Finance & Accounts': ['Reconcile vendor invoices & receipts', 'Prepare monthly expense summary sheet', 'Process employee reimbursement batch', 'Verify GST filing checklist'],
  Operations: ['Track project milestone deliveries', 'Coordinate vendor hardware renewals', 'Update weekly resource allocation plan', 'Resolve office logistics requests'],
  'Customer Support': ['Resolve tier-2 customer support tickets', 'Document troubleshooting FAQ articles', 'Conduct follow-up calls for closed issues', 'Escalate recurring bugs to engineering'],
};

const pick = (arr, i) => arr[i % arr.length];

const runSeed = async () => {
  await connectDB();
  console.log('Connected to Neon PostgreSQL. Resetting tables...');
  await query('TRUNCATE TABLE employee_requests, tasks, daily_work_reports, attendances, users, employees RESTART IDENTITY CASCADE');

  const mdHash = await bcrypt.hash(process.env.SEED_MD_PASSWORD || 'GopiTech@MD2026', 12);
  const arunHash = await bcrypt.hash('brand123', 12);
  const adminHash = await bcrypt.hash('Admin@2026', 12);
  const kumarHash = await bcrypt.hash('brand321', 12);
  const empHash = await bcrypt.hash(process.env.SEED_EMP_DEFAULT_PASSWORD || 'Employee@2026', 12);

  const mdId = newId();
  await query(
    `INSERT INTO users (id, username, email, password, full_name, role, shop, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,true)`,
    [mdId, 'brandarun', 'brandarun@gmail.com', mdHash, 'Brandarun', ROLES.MD, 'All Shops']
  );

  await query(
    `INSERT INTO users (id, username, email, password, full_name, role, shop, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,$7,true), ($8,$9,$10,$11,$12,$13,$14,true)`,
    [
      newId(), 'arun', 'arun.admin@gopitech.com', arunHash, 'Arun', ROLES.ADMIN, 'Coimbatore Shop (RS Puram)',
      newId(), 'admin.chennai', 'admin.chennai@gopitech.com', adminHash, 'Chennai Shop Admin', ROLES.ADMIN, 'Chennai Shop (T. Nagar)',
    ]
  );

  const createdEmployees = [];
  for (const data of EMPLOYEES_SEED) {
    const empId = newId();
    const userId = newId();
    await query(
      `INSERT INTO employees (id, employee_id, name, email, phone, department, shop, designation, joining_date, base_salary, fine_amount, fine_reason, status, avatar_color)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        empId, data.employeeId, data.name, data.email, data.phone, data.department, data.shop,
        data.designation, new Date(data.joiningDate), data.baseSalary, data.fineAmount, data.fineReason,
        EMPLOYEE_STATUS.ACTIVE, data.avatarColor,
      ]
    );
    await query(
      `INSERT INTO users (id, username, email, password, full_name, role, shop, employee_id, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true)`,
      [userId, data.username, data.email, data.username === 'kumar' ? kumarHash : empHash, data.name, ROLES.EMPLOYEE, data.shop, empId]
    );
    createdEmployees.push({ ...data, id: empId, userId });
  }

  // Seed sample EmployeeRequest for Coimbatore Shop (Arun)
  const coimbatoreEmp = createdEmployees.find((e) => e.shop === 'Coimbatore Shop (RS Puram)');
  if (coimbatoreEmp) {
    await query(
      `INSERT INTO employee_requests (id, employee_id, shop, type, subject, message, start_date, end_date, priority, status)
       VALUES ($1,$2,$3,'Leave Request','Medical Leave Request (1 Day)','Feeling unwell today, requesting 1 day leave for medical checkup.','2026-12-25','2026-12-25','High','Pending')`,
      [newId(), coimbatoreEmp.id, coimbatoreEmp.shop]
    );
  }

  const today = formatDateISO();
  for (let offset = 7; offset >= 0; offset -= 1) {
    const dateStr = addDays(today, -offset);
    if (parseLocalDate(dateStr).getDay() === 0) continue;

    for (let idx = 0; idx < createdEmployees.length; idx += 1) {
      const emp = createdEmployees[idx];
      const isToday = offset === 0;
      const isMissingReportToday = isToday && idx >= 8;
      const isAbsentToday = isToday && idx === 9;
      const isAbsentPast = !isToday && (idx + offset) % 17 === 0;

      if (isAbsentToday || isAbsentPast) {
        await query(
          `INSERT INTO attendances (id, employee_id, date, status, notes, marked_by)
           VALUES ($1,$2,$3,$4,'Leave / Unscheduled absence',$5)`,
          [newId(), emp.id, dateStr, ATTENDANCE_STATUS.ABSENT, mdId]
        );
        continue;
      }

      const isLateToday = isToday && (idx === 2 || idx === 5);
      const loginTime = isLateToday ? '10:25' : idx % 2 === 0 ? '09:05' : '09:20';
      const logoutTime = isToday ? '' : idx % 3 === 0 ? '18:30' : '18:05';
      const duration = logoutTime ? calculateMinutesBetween(loginTime, logoutTime) : 0;
      const attStatus = isLateToday ? ATTENDANCE_STATUS.LATE : idx === 7 && offset === 2 ? ATTENDANCE_STATUS.HALF_DAY : ATTENDANCE_STATUS.PRESENT;

      await query(
        `INSERT INTO attendances (id, employee_id, date, login_time, logout_time, work_duration_minutes, status, marked_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [newId(), emp.id, dateStr, loginTime, logoutTime, duration, attStatus, emp.userId]
      );

      if (isMissingReportToday) continue;

      const templates = TASK_TEMPLATES[emp.department] || TASK_TEMPLATES.Engineering;
      const completedItems = Array.from({ length: (idx + offset) % 3 === 0 ? 3 : 2 }, (_, i) => ({
        title: pick(templates, i + offset),
        description: `Completed deliverable for ${emp.department} on ${dateStr}.`,
        priority: i === 0 ? 'High' : 'Medium',
      }));
      const inProgressItems = [{ title: pick(templates, completedItems.length + offset), description: 'Active work progressing on schedule.', priority: 'Medium' }];
      const pendingItems = (idx + offset) % 2 === 0 ? [{ title: pick(templates, completedItems.length + 1 + offset), description: 'Queued for next working day.', priority: idx < 4 ? 'High' : 'Low' }] : [];

      const reportId = newId();
      await query(
        `INSERT INTO daily_work_reports (id, employee_id, report_date, login_time, logout_time, work_description, tasks_assigned,
         tasks_completed, work_in_progress, tasks_pending, employee_remarks, manager_remarks, manager_reviewed_by, manager_reviewed_at, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
        [
          reportId, emp.id, dateStr, loginTime, logoutTime || '18:00',
          `Focused on ${emp.department.toLowerCase()} deliverables including ${completedItems[0].title.toLowerCase()}.`,
          completedItems.length + inProgressItems.length + pendingItems.length,
          JSON.stringify(completedItems), JSON.stringify(inProgressItems), JSON.stringify(pendingItems),
          pendingItems.length ? 'Pending items scheduled for tomorrow.' : 'All planned tasks completed on schedule.',
          offset >= 2 ? 'Good progress. Keep up the task completion consistency.' : '',
          offset >= 2 ? mdId : null,
          offset >= 2 ? new Date() : null,
          offset >= 2 ? REPORT_STATUS.REVIEWED : REPORT_STATUS.SUBMITTED,
        ]
      );

      const allTasks = [
        ...completedItems.map((t) => ({ ...t, status: TASK_STATUS.COMPLETED, completedAt: new Date() })),
        ...inProgressItems.map((t) => ({ ...t, status: TASK_STATUS.IN_PROGRESS, completedAt: null })),
        ...pendingItems.map((t) => ({ ...t, status: TASK_STATUS.PENDING, completedAt: null })),
      ];
      for (const td of allTasks) {
        await query(
          `INSERT INTO tasks (id, employee_id, report_id, title, description, priority, status, assigned_date, completed_at, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [newId(), emp.id, reportId, td.title, td.description, td.priority, td.status, dateStr, td.completedAt, emp.userId]
        );
      }
    }
  }

  console.log('Neon PostgreSQL seed completed successfully!');
  await connectDB.getPool().end();
  process.exit(0);
};

runSeed().catch(async (err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
