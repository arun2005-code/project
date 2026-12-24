import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { LogIn, LogOut, CheckCircle2, CalendarClock } from 'lucide-react';
import { attendanceService } from '../../services/hrmsService';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { formatDate, formatMinutes } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function EmployeeAttendancePage() {
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: todayRes, refetch: refetchToday } = useAsync(() => attendanceService.getToday(), []);
  const { data: listRes, loading, refetch: refetchList } = useAsync(() => attendanceService.getMy(), []);

  const todayAtt = todayRes?.data;
  const records = listRes?.data || [];
  const summary = listRes?.summary || {};

  const refreshAll = () => {
    refetchToday();
    refetchList();
  };

  const handleCheckIn = async () => {
    setSubmitting(true);
    try {
      const res = await attendanceService.checkIn({ notes });
      toast.success(res.message);
      setNotes('');
      refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async () => {
    setSubmitting(true);
    try {
      const res = await attendanceService.checkOut({ notes });
      toast.success(res.message);
      setNotes('');
      refreshAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        subtitle="Mark daily check-in and check-out times and review your attendance history."
      />

      <div className="card p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 max-w-lg space-y-2">
            <h2 className="text-base font-bold text-slate-900">
              Today: {formatDate(todayRes?.date)}
            </h2>
            <div className="flex flex-wrap gap-4 text-sm text-slate-600">
              <span>
                Status: <StatusBadge status={todayAtt?.status || 'Not Marked'} />
              </span>
              <span>
                Login: <strong className="font-mono">{todayAtt?.loginTime || '—'}</strong>
              </span>
              <span>
                Logout: <strong className="font-mono">{todayAtt?.logoutTime || '—'}</strong>
              </span>
            </div>
            {(!todayAtt?.loginTime || !todayAtt?.logoutTime) && (
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note (e.g. Working from office / client site)"
                className="input-field mt-2"
              />
            )}
          </div>
          <div>
            {!todayAtt?.loginTime ? (
              <button type="button" onClick={handleCheckIn} disabled={submitting} className="btn-primary">
                <LogIn className="h-4 w-4" /> Mark Check-In Now
              </button>
            ) : !todayAtt?.logoutTime ? (
              <button type="button" onClick={handleCheckOut} disabled={submitting} className="btn-danger">
                <LogOut className="h-4 w-4" /> Mark Check-Out Now
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-4 w-4" /> Completed ({formatMinutes(todayAtt.workDurationMinutes)})
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Present Days" value={summary.present ?? 0} icon={CheckCircle2} color="emerald" />
        <SummaryCard title="Half Days" value={summary.halfDay ?? 0} icon={CalendarClock} color="amber" />
        <SummaryCard title="On Leave" value={summary.onLeave ?? 0} icon={CalendarClock} color="cyan" />
        <SummaryCard title="Absent Days" value={summary.absent ?? 0} icon={CalendarClock} color="rose" />
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">Attendance History</h2>
        </div>
        {loading ? (
          <LoadingSpinner label="Loading attendance history..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Date</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Login Time</th>
                  <th className="table-th">Logout Time</th>
                  <th className="table-th">Work Duration</th>
                  <th className="table-th">Notes</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                      No attendance records found.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50">
                      <td className="table-td font-semibold">{formatDate(r.date)}</td>
                      <td className="table-td">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="table-td font-mono text-xs">{r.loginTime || '—'}</td>
                      <td className="table-td font-mono text-xs">{r.logoutTime || '—'}</td>
                      <td className="table-td text-xs">{formatMinutes(r.workDurationMinutes)}</td>
                      <td className="table-td text-xs text-slate-500">{r.notes || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
