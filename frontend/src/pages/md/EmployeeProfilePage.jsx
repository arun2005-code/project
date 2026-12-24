import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Calendar,
  FileDown,
  CheckCircle2,
  Clock,
  AlertCircle,
  TrendingUp,
  Eye,
} from 'lucide-react';
import { employeeService, reportService } from '../../services/hrmsService';
import { useAsync } from '../../hooks/useAsync';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { SummaryCard } from '../../components/common/SummaryCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ReportDetailModal } from '../../components/common/ReportDetailModal';
import { formatDate, formatMinutes, todayISO } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function EmployeeProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [selectedReport, setSelectedReport] = useState(null);
  const [tab, setTab] = useState('reports');
  const [downloading, setDownloading] = useState(false);

  const { data, loading, error, refetch } = useAsync(() => employeeService.getById(id), [id]);

  const handleDownloadPDF = async (reportType) => {
    setDownloading(true);
    try {
      await reportService.downloadPDF({
        reportType,
        employeeId: id,
        startDate: todayISO(),
        endDate: todayISO(),
      });
      toast.success('PDF downloaded successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setDownloading(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading employee profile..." />;
  if (error || !data?.data) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold text-rose-600">{error || 'Employee not found.'}</p>
        <button type="button" onClick={() => navigate('/md/employees')} className="btn-secondary mt-4">
          <ArrowLeft className="h-4 w-4" /> Back to Employees
        </button>
      </div>
    );
  }

  const { employee, stats, attendance, reports, tasks } = data.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate('/md/employees')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Employees
        </button>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={() => handleDownloadPDF('individual_daily')}
            className="btn-primary text-xs py-2"
          >
            <FileDown className="h-4 w-4" /> Daily Report PDF
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => handleDownloadPDF('monthly_performance')}
            className="btn-secondary text-xs py-2"
          >
            <FileDown className="h-4 w-4" /> Monthly Performance PDF
          </button>
        </div>
      </div>

      {/* Header Profile Card */}
      <div className="card p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl text-2xl font-extrabold text-white shadow-sm"
            style={{ backgroundColor: employee.avatarColor || '#1D4ED8' }}
          >
            {employee.name
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-slate-900">{employee.name}</h1>
              <span className="rounded-md bg-brand-50 px-2.5 py-0.5 font-mono text-xs font-bold text-brand-700">
                {employee.employeeId}
              </span>
              <StatusBadge status={employee.status} />
            </div>
            <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-slate-400" /> {employee.designation}
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-slate-400" /> {employee.department}
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-400" /> Joined {formatDate(employee.joiningDate)}
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-slate-400" /> {employee.email}
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-slate-400" /> {employee.phone}
              </div>
              <div className="flex items-center gap-2 font-mono text-slate-500">
                Username: {employee.user?.username || '—'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Productivity Score"
          value={`${stats.productivityScore}%`}
          subtitle={`Task Completion: ${stats.taskCompletionRate}%`}
          icon={TrendingUp}
          color="blue"
        />
        <SummaryCard
          title="Completed Tasks"
          value={stats.completed}
          subtitle={`${stats.reportsSubmitted} reports submitted`}
          icon={CheckCircle2}
          color="emerald"
        />
        <SummaryCard
          title="In Progress"
          value={stats.inProgress}
          subtitle="Active ongoing work"
          icon={Clock}
          color="amber"
        />
        <SummaryCard
          title="Pending Tasks"
          value={stats.pending}
          subtitle={`Present: ${stats.presentDays}d | Absent: ${stats.absentDays}d`}
          icon={AlertCircle}
          color="rose"
        />
      </div>

      {/* Tabs */}
      <div className="card overflow-hidden">
        <div className="flex border-b border-slate-200 px-4 pt-3 gap-2">
          {[
            { key: 'reports', label: `Daily Reports (${reports.length})` },
            { key: 'tasks', label: `Tasks (${tasks.length})` },
            { key: 'attendance', label: `Attendance (${attendance.length})` },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                tab === t.key
                  ? 'border-brand-700 text-brand-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          {tab === 'reports' && (
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Report Date</th>
                  <th className="table-th">In / Out</th>
                  <th className="table-th">Work Description</th>
                  <th className="table-th">D / W / P</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                      No daily work reports submitted yet.
                    </td>
                  </tr>
                ) : (
                  reports.map((rep) => (
                    <tr key={rep._id} className="hover:bg-slate-50">
                      <td className="table-td font-semibold">{formatDate(rep.reportDate)}</td>
                      <td className="table-td font-mono text-xs">
                        {rep.loginTime || '—'} / {rep.logoutTime || '—'}
                      </td>
                      <td className="table-td max-w-xs truncate">{rep.workDescription}</td>
                      <td className="table-td text-xs font-bold">
                        <span className="text-emerald-700">{rep.tasksCompleted?.length || 0}</span> /{' '}
                        <span className="text-amber-600">{rep.workInProgress?.length || 0}</span> /{' '}
                        <span className="text-rose-600">{rep.tasksPending?.length || 0}</span>
                      </td>
                      <td className="table-td">
                        <StatusBadge status={rep.status} />
                      </td>
                      <td className="table-td text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedReport({ ...rep, employee })}
                          className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === 'tasks' && (
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Assigned Date</th>
                  <th className="table-th">Task Title</th>
                  <th className="table-th">Priority</th>
                  <th className="table-th">Status</th>
                </tr>
              </thead>
              <tbody>
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-slate-400">
                      No tasks found.
                    </td>
                  </tr>
                ) : (
                  tasks.map((t) => (
                    <tr key={t._id} className="hover:bg-slate-50">
                      <td className="table-td text-xs">{formatDate(t.assignedDate)}</td>
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{t.title}</div>
                        {t.description && <div className="text-xs text-slate-500 max-w-md truncate">{t.description}</div>}
                      </td>
                      <td className="table-td">
                        <StatusBadge status={t.priority} />
                      </td>
                      <td className="table-td">
                        <StatusBadge status={t.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === 'attendance' && (
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Date</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Login Time</th>
                  <th className="table-th">Logout Time</th>
                  <th className="table-th">Duration</th>
                  <th className="table-th">Notes</th>
                </tr>
              </thead>
              <tbody>
                {attendance.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                      No attendance history found.
                    </td>
                  </tr>
                ) : (
                  attendance.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-50">
                      <td className="table-td font-semibold">{formatDate(a.date)}</td>
                      <td className="table-td">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="table-td font-mono text-xs">{a.loginTime || '—'}</td>
                      <td className="table-td font-mono text-xs">{a.logoutTime || '—'}</td>
                      <td className="table-td text-xs">{formatMinutes(a.workDurationMinutes)}</td>
                      <td className="table-td text-xs text-slate-500">{a.notes || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <ReportDetailModal
        report={selectedReport}
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        isMD
        onUpdated={refetch}
      />
    </div>
  );
}
