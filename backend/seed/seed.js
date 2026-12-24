require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Task = require('../models/Task');
const DailyWorkReport = require('../models/DailyWorkReport');
const { ROLES, EMPLOYEE_STATUS, ATTENDANCE_STATUS, TASK_STATUS, REPORT_STATUS } = require('../config/constants');
const { formatDateISO, addDays, calculateMinutesBetween, parseLocalDate } = require('../utils/dateUtils');

const EMPLOYEES_SEED = [
  {
    employeeId: 'GT-001',
    name: 'Kumar',
    username: 'kumar',
    email: 'kumar@gopitech.com',
    phone: '+91 98401 11201',
    department: 'Engineering',
    shop: 'Chennai Shop (T. Nagar)',
    designation: 'Senior Full Stack Developer',
    joiningDate: '2024-02-12',
    avatarColor: '#1D4ED8',
  },
  {
    employeeId: 'GT-002',
    name: 'Priya Dharshini',
    username: 'priya.dharshini',
    email: 'priya.dharshini@gopitech.com',
    phone: '+91 98401 11202',
    department: 'Engineering',
    shop: 'Chennai Shop (T. Nagar)',
    designation: 'Frontend Engineer',
    joiningDate: '2024-04-08',
    avatarColor: '#0284C7',
  },
  {
    employeeId: 'GT-003',
    name: 'Suresh Babu',
    username: 'suresh.babu',
    email: 'suresh.babu@gopitech.com',
    phone: '+91 98401 11203',
    department: 'Engineering',
    shop: 'Coimbatore Shop (RS Puram)',
    designation: 'Backend Developer',
    joiningDate: '2024-05-20',
    avatarColor: '#0F766E',
  },
  {
    employeeId: 'GT-004',
    name: 'Kavya Nair',
    username: 'kavya.nair',
    email: 'kavya.nair@gopitech.com',
    phone: '+91 98401 11204',
    department: 'Product & Design',
    shop: 'Coimbatore Shop (RS Puram)',
    designation: 'UI/UX Designer',
    joiningDate: '2024-07-01',
    avatarColor: '#4F46E5',
  },
  {
    employeeId: 'GT-005',
    name: 'Vigneshwaran M',
    username: 'vignesh.m',
    email: 'vignesh.m@gopitech.com',
    phone: '+91 98401 11205',
    department: 'Quality Assurance',
    shop: 'Madurai Shop (KK Nagar)',
    designation: 'QA Automation Engineer',
    joiningDate: '2024-08-19',
    avatarColor: '#0369A1',
  },
  {
    employeeId: 'GT-006',
    name: 'Divya Krishnan',
    username: 'divya.krishnan',
    email: 'divya.krishnan@gopitech.com',
    phone: '+91 98401 11206',
    department: 'Human Resources',
    shop: 'Madurai Shop (KK Nagar)',
    designation: 'HR Executive',
    joiningDate: '2023-11-15',
    avatarColor: '#1E40AF',
  },
  {
    employeeId: 'GT-007',
    name: 'Rajesh Kumar',
    username: 'rajesh.kumar',
    email: 'rajesh.kumar@gopitech.com',
    phone: '+91 98401 11207',
    department: 'Sales & Marketing',
    shop: 'Bengaluru Shop (Indiranagar)',
    designation: 'Business Development Lead',
    joiningDate: '2024-01-10',
    avatarColor: '#0E7490',
  },
  {
    employeeId: 'GT-008',
    name: 'Sneha Reddy',
    username: 'sneha.reddy',
    email: 'sneha.reddy@gopitech.com',
    phone: '+91 98401 11208',
    department: 'Finance & Accounts',
    shop: 'Bengaluru Shop (Indiranagar)',
    designation: 'Accounts Officer',
    joiningDate: '2024-03-04',
    avatarColor: '#2563EB',
  },
  {
    employeeId: 'GT-009',
    name: 'Deepak Sharma',
    username: 'deepak.sharma',
    email: 'deepak.sharma@gopitech.com',
    phone: '+91 98401 11209',
    department: 'Operations',
    shop: 'Salem Shop (Five Roads)',
    designation: 'Operations Coordinator',
    joiningDate: '2024-09-02',
    avatarColor: '#1D4ED8',
  },
  {
    employeeId: 'GT-010',
    name: 'Meena Lakshmi',
    username: 'meena.lakshmi',
    email: 'meena.lakshmi@gopitech.com',
    phone: '+91 98401 11210',
    department: 'Customer Support',
    shop: 'Salem Shop (Five Roads)',
    designation: 'Technical Support Specialist',
    joiningDate: '2024-10-14',
    avatarColor: '#0284C7',
  },
];

const TASK_TEMPLATES = {
  Engineering: [
    'Build REST API endpoint & unit checks',
    'Optimize MongoDB aggregation query',
    'Implement responsive UI module',
    'Review pull requests & fix edge cases',
    'Deploy staging build & verify logs',
  ],
  'Product & Design': [
    'Design dashboard wireframes in Figma',
    'Refine mobile responsive breakpoints',
    'Update corporate component library',
    'Conduct usability review session',
  ],
  'Quality Assurance': [
    'Execute regression suite for latest release',
    'Automate login & report submission flows',
    'Verify bug fixes and update tracker',
    'Prepare test sign-off summary',
  ],
  'Human Resources': [
    'Screen candidate profiles for open roles',
    'Coordinate onboarding documentation',
    'Audit monthly leave & attendance records',
    'Schedule performance review check-ins',
  ],
  'Sales & Marketing': [
    'Follow up with qualified enterprise leads',
    'Prepare client proposal deck',
    'Review weekly campaign analytics',
    'Host product discovery call',
  ],
  'Finance & Accounts': [
    'Reconcile vendor invoices & receipts',
    'Prepare monthly expense summary sheet',
    'Process employee reimbursement batch',
    'Verify GST filing checklist',
  ],
  Operations: [
    'Track project milestone deliveries',
    'Coordinate vendor hardware renewals',
    'Update weekly resource allocation plan',
    'Resolve office logistics requests',
  ],
  'Customer Support': [
    'Resolve tier-2 customer support tickets',
    'Document troubleshooting FAQ articles',
    'Conduct follow-up calls for closed issues',
    'Escalate recurring bugs to engineering',
  ],
};

const pick = (arr, i) => arr[i % arr.length];

const runSeed = async () => {
  await connectDB();
  console.log('Resetting existing GopiTech HRMS collections...');
  await Promise.all([
    User.deleteMany({}),
    Employee.deleteMany({}),
    Attendance.deleteMany({}),
    Task.deleteMany({}),
    DailyWorkReport.deleteMany({}),
  ]);

  const mdUsername = process.env.SEED_MD_USERNAME || 'brandarun';
  const mdEmail = process.env.SEED_MD_EMAIL || 'brandarun@gmail.com';
  const mdPassword = process.env.SEED_MD_PASSWORD || 'GopiTech@MD2026';
  const empPassword = process.env.SEED_EMP_DEFAULT_PASSWORD || 'Employee@2026';

  const mdUser = await User.create({
    username: mdUsername,
    email: mdEmail,
    password: mdPassword,
    fullName: 'Brandarun',
    role: ROLES.MD,
    shop: 'All Shops',
    isActive: true,
  });

  // Create Shop Admin accounts (each scoped strictly to their own shop)
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@2026';
  await User.create([
    {
      username: 'arun',
      email: 'arun.admin@gopitech.com',
      password: process.env.SEED_ADMIN_PASSWORD || 'brand123',
      fullName: 'Arun',
      role: ROLES.ADMIN,
      shop: 'Coimbatore Shop (RS Puram)',
      isActive: true,
    },
    {
      username: 'admin.chennai',
      email: 'admin.chennai@gopitech.com',
      password: adminPassword,
      fullName: 'Chennai Shop Admin',
      role: ROLES.ADMIN,
      shop: 'Chennai Shop (T. Nagar)',
      isActive: true,
    },
  ]);

  const createdEmployees = [];
  const SEED_SALARIES = [65000, 48000, 46000, 42000, 40000, 36000, 52000, 38000, 34000, 30000];
  for (let i = 0; i < EMPLOYEES_SEED.length; i += 1) {
    const data = EMPLOYEES_SEED[i];
    const hasFine = i === 2 || i === 5 || i === 9;
    const emp = await Employee.create({
      employeeId: data.employeeId,
      name: data.name,
      email: data.email,
      phone: data.phone,
      department: data.department,
      shop: data.shop,
      designation: data.designation,
      joiningDate: new Date(data.joiningDate),
      baseSalary: SEED_SALARIES[i] || 35000,
      fineAmount: hasFine ? (i === 9 ? 1000 : 500) : 0,
      fineReason: hasFine ? (i === 9 ? 'Unscheduled absence fine' : 'Late check-in fine') : '',
      status: EMPLOYEE_STATUS.ACTIVE,
      avatarColor: data.avatarColor,
    });

    const user = await User.create({
      username: data.username,
      email: data.email,
      password: data.username === 'kumar' ? 'brand321' : empPassword,
      fullName: data.name,
      role: ROLES.EMPLOYEE,
      shop: data.shop,
      employee: emp._id,
      isActive: true,
    });

    emp.user = user._id;
    await emp.save();
    createdEmployees.push({ emp, user });
  }

  const today = formatDateISO();
  // Seed last 14 calendar days (skip Sundays)
  for (let offset = 13; offset >= 0; offset -= 1) {
    const dateStr = addDays(today, -offset);
    if (parseLocalDate(dateStr).getDay() === 0) continue;

    for (let idx = 0; idx < createdEmployees.length; idx += 1) {
      const { emp, user } = createdEmployees[idx];
      const isToday = offset === 0;

      // Leave GT-009 & GT-010 without a daily report today so MD sees "Not Submitted" live!
      const isMissingReportToday = isToday && idx >= 8;
      // Mark GT-010 absent today, GT-009 present without report
      const isAbsentToday = isToday && idx === 9;
      const isAbsentPast = !isToday && (idx + offset) % 17 === 0;

      if (isAbsentToday || isAbsentPast) {
        await Attendance.create({
          employee: emp._id,
          date: dateStr,
          status: ATTENDANCE_STATUS.ABSENT,
          loginTime: '',
          logoutTime: '',
          workDurationMinutes: 0,
          notes: 'Leave / Unscheduled absence',
          markedBy: mdUser._id,
        });
        continue;
      }

      const isLateToday = isToday && (idx === 2 || idx === 5);
      const loginTime = isLateToday ? '10:25' : idx % 2 === 0 ? '09:05' : '09:20';
      const logoutTime = isToday ? '' : idx % 3 === 0 ? '18:30' : '18:05';
      const duration = logoutTime ? calculateMinutesBetween(loginTime, logoutTime) : 0;

      await Attendance.create({
        employee: emp._id,
        date: dateStr,
        status: isLateToday
          ? ATTENDANCE_STATUS.LATE
          : idx === 7 && offset === 2
          ? ATTENDANCE_STATUS.HALF_DAY
          : ATTENDANCE_STATUS.PRESENT,
        loginTime,
        logoutTime,
        workDurationMinutes: duration,
        notes: '',
        markedBy: user._id,
      });

      if (isMissingReportToday) continue;

      const templates = TASK_TEMPLATES[emp.department] || TASK_TEMPLATES.Engineering;
      const completedCount = (idx + offset) % 3 === 0 ? 3 : 2;
      const inProgressCount = 1;
      const pendingCount = (idx + offset) % 2 === 0 ? 1 : 0;

      const completedItems = Array.from({ length: completedCount }, (_, i) => ({
        title: pick(templates, i + offset),
        description: `Completed milestone deliverable for ${emp.department} sprint on ${dateStr}.`,
        priority: i === 0 ? 'High' : 'Medium',
      }));

      const inProgressItems = Array.from({ length: inProgressCount }, (_, i) => ({
        title: pick(templates, completedCount + i + offset),
        description: `Active work progressing according to timeline; review pending.`,
        priority: 'Medium',
      }));

      const pendingItems = Array.from({ length: pendingCount }, (_, i) => ({
        title: pick(templates, completedCount + inProgressCount + i + offset),
        description: `Queued for completion next working day.`,
        priority: idx < 4 ? 'High' : 'Low',
      }));

      const report = await DailyWorkReport.create({
        employee: emp._id,
        reportDate: dateStr,
        loginTime,
        logoutTime: logoutTime || '18:00',
        workDescription: `Focused on ${emp.department.toLowerCase()} deliverables including ${completedItems[0].title.toLowerCase()} and ongoing team coordination.`,
        tasksAssigned: completedItems.length + inProgressItems.length + pendingItems.length,
        tasksCompleted: completedItems,
        workInProgress: inProgressItems,
        tasksPending: pendingItems,
        employeeRemarks:
          pendingItems.length > 0
            ? 'Pending items require cross-team confirmation; scheduled for tomorrow.'
            : 'All planned tasks completed on schedule.',
        managerRemarks: offset >= 2 ? 'Good progress. Keep up the task completion consistency.' : '',
        managerReviewedBy: offset >= 2 ? mdUser._id : null,
        managerReviewedAt: offset >= 2 ? new Date() : null,
        status: offset >= 2 ? REPORT_STATUS.REVIEWED : REPORT_STATUS.SUBMITTED,
      });

      const taskDocs = [
        ...completedItems.map((t) => ({ ...t, status: TASK_STATUS.COMPLETED, completedAt: new Date() })),
        ...inProgressItems.map((t) => ({ ...t, status: TASK_STATUS.IN_PROGRESS, completedAt: null })),
        ...pendingItems.map((t) => ({ ...t, status: TASK_STATUS.PENDING, completedAt: null })),
      ];

      for (const td of taskDocs) {
        await Task.create({
          employee: emp._id,
          report: report._id,
          title: td.title,
          description: td.description,
          priority: td.priority,
          status: td.status,
          assignedDate: dateStr,
          completedAt: td.completedAt,
          createdBy: user._id,
        });
      }
    }
  }

  console.log('Seed completed successfully!');
  console.log('-------------------------------------------');
  console.log(`MD Login       : ${mdUsername}  |  ${mdEmail}`);
  console.log(`MD Password    : ${mdPassword}`);
  console.log(`Shop Admins    : admin.chennai (Chennai Shop) | admin.coimbatore (Coimbatore Shop)`);
  console.log(`Admin Password : ${adminPassword}`);
  console.log(`Employees      : 10 accounts created (GT-001 to GT-010)`);
  console.log(`Sample Emp     : arjun.karthik  |  arjun.karthik@gopitech.com`);
  console.log(`Emp Password   : ${empPassword}`);
  console.log('-------------------------------------------');
  await mongoose.connection.close();
  process.exit(0);
};

runSeed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.connection.close();
  process.exit(1);
});
