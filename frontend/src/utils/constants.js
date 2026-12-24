export const DEPARTMENTS = [
  'Engineering',
  'Product & Design',
  'Quality Assurance',
  'Human Resources',
  'Sales & Marketing',
  'Finance & Accounts',
  'Operations',
  'Customer Support',
];

export const SHOPS = [
  'Chennai Shop (T. Nagar)',
  'Coimbatore Shop (RS Puram)',
  'Madurai Shop (KK Nagar)',
  'Bengaluru Shop (Indiranagar)',
  'Salem Shop (Five Roads)',
];

export const SHOP_LOCATIONS = {
  'Chennai Shop (T. Nagar)': 'No. 42, Usman Road, T. Nagar, Chennai - 600017',
  'Coimbatore Shop (RS Puram)': 'No. 118, DB Road, RS Puram, Coimbatore - 641002',
  'Madurai Shop (KK Nagar)': 'No. 24, 80 Feet Road, KK Nagar, Madurai - 625020',
  'Bengaluru Shop (Indiranagar)': 'No. 76, 100 Feet Road, Indiranagar, Bengaluru - 560038',
  'Salem Shop (Five Roads)': 'No. 15, Omalur Main Road, Five Roads, Salem - 636004',
};

export const SHOP_GPS = {
  'Chennai Shop (T. Nagar)': { lat: 13.0418, lng: 80.2341 },
  'Coimbatore Shop (RS Puram)': { lat: 11.0085, lng: 76.9510 },
  'Madurai Shop (KK Nagar)': { lat: 9.9391, lng: 78.1444 },
  'Bengaluru Shop (Indiranagar)': { lat: 12.9784, lng: 77.6408 },
  'Salem Shop (Five Roads)': { lat: 11.6744, lng: 78.1337 },
};

export const ATTENDANCE_STATUS_OPTIONS = [
  'Present',
  'Late',
  'Active',
  'Inactive',
  'Absent',
  'Half Day',
  'On Leave',
];

export const REPORT_TYPES = [
  { value: 'individual_daily', label: 'Individual Employee Daily Report', needsEmployee: true },
  { value: 'all_daily_summary', label: 'All Employees Daily Summary', needsEmployee: false },
  { value: 'weekly_performance', label: 'Weekly Employee Performance', needsEmployee: false },
  { value: 'monthly_performance', label: 'Monthly Employee Performance', needsEmployee: false },
  { value: 'attendance', label: 'Attendance Report', needsEmployee: false },
  { value: 'pending_tasks', label: 'Pending Tasks Report', needsEmployee: false },
];

export const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const formatDate = (val) => {
  if (!val) return '—';
  const d = typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)
    ? new Date(`${val}T00:00:00`)
    : new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatMinutes = (minutes) => {
  if (!minutes || minutes <= 0) return '0h 0m';
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
};

export const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
