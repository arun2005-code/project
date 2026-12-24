import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  LogIn,
  LogOut,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingUp,
  FilePlus2,
  CalendarCheck,
  Eye,
  MessageSquare,
} from 'lucide-react';
import { dashboardService, attendanceService, requestService } from '../../services/hrmsService';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { ReportDetailModal } from '../../components/common/ReportDetailModal';
import { DailyTaskChart } from '../../components/charts/DailyTaskChart';
import { formatDate, formatMinutes } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function EmployeeDashboardPage() {
  const navigate = useNavigate();
  const [attLoading, setAttLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [leaveForm, setLeaveForm] = useState({
    type: 'Leave Request',
    subject: '',
    startDate: '',
    endDate: '',
    message: '',
  });
  const [sendingLeave, setSendingLeave] = useState(false);

  const { data, loading, refetch } = useAsync(() => dashboardService.getEmployeeDashboard(), []);

  const handleQuickRequest = async (e) => {
    e.preventDefault();
    if (!leaveForm.subject.trim() || !leaveForm.message.trim()) {
      toast.error('Please enter both subject and details.');
      return;
    }
    setSendingLeave(true);
    try {
      const res = await requestService.create({ ...leaveForm, priority: 'Medium' });
      toast.success(res.message);
      setLeaveForm({ type: 'Leave Request', subject: '', startDate: '', endDate: '', message: '' });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSendingLeave(false);
    }
  };

  const handleCheckIn = async () => {
    setAttLoading(true);
    try {
      const res = await attendanceService.checkIn();
      toast.success(res.message);
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setAttLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setAttLoading(true);
    try {
      const res = await attendanceService.checkOut();
      toast.success(res.message);
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setAttLoading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your personal workspace..." />;

  const employee = data?.employee;
  const todayAtt = data?.todayAttendance;
  const s = data?.summary || {};
  const recentReports = data?.recentReports || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${employee?.name?.split(' ')[0] || 'Employee'}`}
        subtitle={`${employee?.employeeId || ''} • ${employee?.designation || ''} • ${employee?.department || ''}`}
        actions={
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/employee/requests')}
              className="btn-secondary"
            >
              <MessageSquare className="h-4 w-4 text-rose-600" />
              Send Request / Leave
            </button>
            <button
              type="button"
              onClick={() => navigate('/employee/daily-report')}
              className="btn-primary"
            >
              <FilePlus2 className="h-4 w-4" />
              {data?.todayReport ? "Update Today's Report" : 'Submit Daily Report'}
            </button>
          </div>
        }
      />

      {/* Attendance Check-In / Out Action Banner */}
      <div className="card bg-gradient-to-r from-brand-900 to-brand-700 p-6 text-white">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-200">
              <CalendarCheck className="h-4 w-4" />
              Today&apos;s Attendance • {formatDate(data?.date)}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <div className="text-sm">
                <span className="text-brand-200">Login Time:</span>{' '}
                <span className="font-mono font-bold text-white">{todayAtt?.loginTime || 'Not Marked'}</span>
              </div>
              <div className="text-sm">
                <span className="text-brand-200">Logout Time:</span>{' '}
                <span className="font-mono font-bold text-white">{todayAtt?.logoutTime || 'Active'}</span>
              </div>
              {todayAtt?.workDurationMinutes > 0 && (
                <div className="text-sm">
                  <span className="text-brand-200">Duration:</span>{' '}
                  <span className="font-bold text-sky-200">{formatMinutes(todayAtt.workDurationMinutes)}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {!todayAtt?.loginTime ? (
              <button
                type="button"
                disabled={attLoading}
                onClick={handleCheckIn}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-brand-900 shadow hover:bg-brand-50 disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" /> Mark Check-In
              </button>
            ) : !todayAtt?.logoutTime ? (
              <button
                type="button"
                disabled={attLoading}
                onClick={handleCheckOut}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-900 shadow hover:bg-amber-300 disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" /> Mark Check-Out
              </button>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/20 px-4 py-2 text-sm font-semibold text-emerald-100 ring-1 ring-emerald-400/30">
                <CheckCircle2 className="h-4 w-4" /> Attendance Completed Today
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Personal KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="My Productivity"
          value={`${s.productivityScore ?? 0}%`}
          subtitle={`Completion Rate: ${s.taskCompletionRate ?? 0}%`}
          icon={TrendingUp}
          color="blue"
        />
        <SummaryCard
          title="Completed Tasks"
          value={s.completedTasks ?? 0}
          subtitle="This month"
          icon={CheckCircle2}
          color="emerald"
          onClick={() => navigate('/employee/tasks')}
        />
        <SummaryCard
          title="In Progress"
          value={s.inProgressTasks ?? 0}
          subtitle="Ongoing work"
          icon={Clock}
          color="amber"
          onClick={() => navigate('/employee/tasks')}
        />
        <SummaryCard
          title="Pending Tasks"
          value={s.pendingTasks ?? 0}
          subtitle={`Today's Report: ${s.todayReportStatus || 'Not Submitted'}`}
          icon={AlertCircle}
          color="rose"
          onClick={() => navigate('/employee/daily-report')}
        />
      </div>

      {/* Quick Leave / Issue Request to Admin */}
      <form onSubmit={handleQuickRequest} className="card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Quick Leave / Issue Request to Admin ({employee?.shop || 'Branch'})
            </h2>
            <p className="text-xs text-slate-500">
              Directly sends your leave application or issue to your Shop Admin &amp; MD
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/employee/requests')}
            className="text-xs font-semibold text-rose-700 hover:underline"
          >
            View All Responses →
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <select
            value={leaveForm.type}
            onChange={(e) => setLeaveForm((p) => ({ ...p, type: e.target.value }))}
            className="input-field py-2"
          >
            <option value="Leave Request">Leave Request</option>
            <option value="Work / Technical Issue">Work / Technical Issue</option>
            <option value="Salary / Fine Query">Salary / Fine Query</option>
            <option value="Shift Change">Shift Change</option>
            <option value="Other">Other</option>
          </select>
          <input
            type="text"
            value={leaveForm.subject}
            onChange={(e) => setLeaveForm((p) => ({ ...p, subject: e.target.value }))}
            placeholder="Subject (e.g. 1 Day Leave)"
            className="input-field py-2 sm:col-span-1"
          />
          <input
            type="date"
            value={leaveForm.startDate}
            onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))}
            className="input-field py-2"
            title="From Date"
          />
          <input
            type="date"
            value={leaveForm.endDate}
            onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))}
            className="input-field py-2"
            title="To Date"
          />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={leaveForm.message}
            onChange={(e) => setLeaveForm((p) => ({ ...p, message: e.target.value }))}
            placeholder="Reason / Issue details..."
            className="input-field py-2 flex-1"
          />
          <button type="submit" disabled={sendingLeave} className="btn-primary py-2 shrink-0">
            <MessageSquare className="h-4 w-4" />
            {sendingLeave ? 'Sending...' : 'Send to Admin'}
          </button>
        </div>
      </form>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-3">
          <h2 className="mb-1 text-base font-bold text-slate-900">My 7-Day Task Performance</h2>
          <p className="mb-4 text-xs text-slate-500">Completed, in-progress, and pending tasks</p>
          <DailyTaskChart data={data?.dailyTrend || []} />
        </div>

        <div className="card p-5 lg:col-span-2 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Work Reports</h2>
            <button
              type="button"
              onClick={() => navigate('/employee/history')}
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              View All
            </button>
          </div>
          {recentReports.length === 0 ? (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
              No reports submitted yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentReports.slice(0, 5).map((rep) => (
                <div
                  key={rep._id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3 hover:border-brand-200 transition"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">
                      {formatDate(rep.reportDate)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {rep.tasksCompleted?.length || 0} Done • {rep.workInProgress?.length || 0} WIP •{' '}
                      {rep.tasksPending?.length || 0} Pending
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={rep.status} />
                    <button
                      type="button"
                      onClick={() => setSelectedReport({ ...rep, employee })}
                      className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-100"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ReportDetailModal
        report={selectedReport}
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        isMD={false}
      />
    </div>
  );
}
