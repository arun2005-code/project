const ROLES = {
  MD: 'md',
  ADMIN: 'admin',
  EMPLOYEE: 'employee',
};

const SHOPS = [
  'Chennai Shop (T. Nagar)',
  'Coimbatore Shop (RS Puram)',
  'Madurai Shop (KK Nagar)',
  'Bengaluru Shop (Indiranagar)',
  'Salem Shop (Five Roads)',
];

const SHOP_LOCATIONS = {
  'Chennai Shop (T. Nagar)': 'No. 42, Usman Road, T. Nagar, Chennai - 600017',
  'Coimbatore Shop (RS Puram)': 'No. 118, DB Road, RS Puram, Coimbatore - 641002',
  'Madurai Shop (KK Nagar)': 'No. 24, 80 Feet Road, KK Nagar, Madurai - 625020',
  'Bengaluru Shop (Indiranagar)': 'No. 76, 100 Feet Road, Indiranagar, Bengaluru - 560038',
  'Salem Shop (Five Roads)': 'No. 15, Omalur Main Road, Five Roads, Salem - 636004',
};

const SHOP_GPS = {
  'Chennai Shop (T. Nagar)': { lat: 13.0418, lng: 80.2341 },
  'Coimbatore Shop (RS Puram)': { lat: 11.0085, lng: 76.9510 },
  'Madurai Shop (KK Nagar)': { lat: 9.9391, lng: 78.1444 },
  'Bengaluru Shop (Indiranagar)': { lat: 12.9784, lng: 77.6408 },
  'Salem Shop (Five Roads)': { lat: 11.6744, lng: 78.1337 },
};

const EMPLOYEE_STATUS = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

const ATTENDANCE_STATUS = {
  PRESENT: 'Present',
  LATE: 'Late',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  ABSENT: 'Absent',
  HALF_DAY: 'Half Day',
  ON_LEAVE: 'On Leave',
};

const TASK_STATUS = {
  COMPLETED: 'Completed',
  PENDING: 'Pending',
  IN_PROGRESS: 'In Progress',
};

const TASK_PRIORITY = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
};

const REPORT_STATUS = {
  SUBMITTED: 'Submitted',
  REVIEWED: 'Reviewed',
};

const REPORT_TYPES = {
  INDIVIDUAL_DAILY: 'individual_daily',
  ALL_DAILY_SUMMARY: 'all_daily_summary',
  WEEKLY_PERFORMANCE: 'weekly_performance',
  MONTHLY_PERFORMANCE: 'monthly_performance',
  ATTENDANCE: 'attendance',
  PENDING_TASKS: 'pending_tasks',
};

const REPORT_TYPE_LABELS = {
  [REPORT_TYPES.INDIVIDUAL_DAILY]: 'Individual Employee Daily Report',
  [REPORT_TYPES.ALL_DAILY_SUMMARY]: 'All Employees Daily Summary Report',
  [REPORT_TYPES.WEEKLY_PERFORMANCE]: 'Weekly Employee Performance Report',
  [REPORT_TYPES.MONTHLY_PERFORMANCE]: 'Monthly Employee Performance Report',
  [REPORT_TYPES.ATTENDANCE]: 'Attendance Report',
  [REPORT_TYPES.PENDING_TASKS]: 'Pending Tasks Report',
};

const DEPARTMENTS = [
  'Engineering',
  'Product & Design',
  'Quality Assurance',
  'Human Resources',
  'Sales & Marketing',
  'Finance & Accounts',
  'Operations',
  'Customer Support',
];

const COMPANY_INFO = {
  name: 'NEXASHIFT',
  displayName: 'NexaShift',
  tagline: 'Employee Work Tracking & Reporting System',
  website: 'www.nexashift.com',
  email: 'hr@nexashift.com',
};

module.exports = {
  ROLES,
  SHOPS,
  SHOP_LOCATIONS,
  SHOP_GPS,
  EMPLOYEE_STATUS,
  ATTENDANCE_STATUS,
  TASK_STATUS,
  TASK_PRIORITY,
  REPORT_STATUS,
  REPORT_TYPES,
  REPORT_TYPE_LABELS,
  DEPARTMENTS,
  COMPANY_INFO,
};
