/**
 * Date utility helpers for consistent YYYY-MM-DD formatting and range calculations.
 */

const pad2 = (n) => String(n).padStart(2, '0');

const formatDateISO = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

const formatTimeHHMM = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const isValidDateString = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));

const parseLocalDate = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const addDays = (dateStr, days) => {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return formatDateISO(d);
};

const getDateRangeArray = (startStr, endStr) => {
  const dates = [];
  if (!isValidDateString(startStr) || !isValidDateString(endStr)) return dates;
  let current = startStr;
  let safety = 0;
  while (current <= endStr && safety < 366) {
    dates.push(current);
    current = addDays(current, 1);
    safety += 1;
  }
  return dates;
};

const getWorkingDaysInRange = (startStr, endStr) => {
  return getDateRangeArray(startStr, endStr).filter((ds) => {
    const day = parseLocalDate(ds).getDay();
    return day !== 0; // Exclude Sundays (Mon–Sat working calendar)
  });
};

const getWeekRange = (refDateStr = formatDateISO()) => {
  const d = parseLocalDate(refDateStr);
  const day = d.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = addDays(refDateStr, diffToMonday);
  const sunday = addDays(monday, 6);
  return { startDate: monday, endDate: sunday };
};

const getMonthRange = (refDateStr = formatDateISO()) => {
  const d = parseLocalDate(refDateStr);
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { startDate: formatDateISO(start), endDate: formatDateISO(end) };
};

const calculateMinutesBetween = (startTime, endTime) => {
  if (!startTime || !endTime) return 0;
  const [sh, sm] = String(startTime).split(':').map(Number);
  const [eh, em] = String(endTime).split(':').map(Number);
  if ([sh, sm, eh, em].some((v) => Number.isNaN(v))) return 0;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff : 0;
};

const formatMinutesToHours = (minutes) => {
  if (!minutes || minutes <= 0) return '0h 0m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs}h ${mins}m`;
};

const formatDisplayDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  const d = isValidDateString(dateStr) ? parseLocalDate(dateStr) : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

module.exports = {
  formatDateISO,
  formatTimeHHMM,
  isValidDateString,
  parseLocalDate,
  addDays,
  getDateRangeArray,
  getWorkingDaysInRange,
  getWeekRange,
  getMonthRange,
  calculateMinutesBetween,
  formatMinutesToHours,
  formatDisplayDate,
};
