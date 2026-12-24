import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Users,
  UserCheck,
  UserX,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileCheck2,
  FileDown,
  AlertTriangle,
  RefreshCw,
  Eye,
  MessageSquare,
  Send,
} from 'lucide-react';
import { dashboardService, reportService, requestService } from '../../services/hrmsService';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ReportDetailModal } from '../../components/common/ReportDetailModal';
import { ShopMapModal } from '../../components/common/ShopMapModal';
import { Modal } from '../../components/common/Modal';
import { ProductivityChart } from '../../components/charts/ProductivityChart';
import { DailyTaskChart } from '../../components/charts/DailyTaskChart';
import { PerformanceTrendChart } from '../../components/charts/PerformanceTrendChart';
import { SHOPS, todayISO, formatDate } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function MDDashboardPage() {
  const navigate = useNavigate();
  const { isMD, userShop } = useAuth();
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [selectedShop, setSelectedShop] = useState('all');
  const [selectedReport, setSelectedReport] = useState(null);
  const [mapShop, setMapShop] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [activeReq, setActiveReq] = useState(null);
  const [respForm, setRespForm] = useState({ status: 'Approved', adminResponse: '' });
  const [savingResp, setSavingResp] = useState(false);

  const effectiveShop = isMD ? selectedShop : userShop;

  const { data, loading, error, refetch } = useAsync(
    () => dashboardService.getMDDashboard(selectedDate, effectiveShop),
    [selectedDate, effectiveShop]
  );

  const { data: reqRes, refetch: refetchReqs } = useAsync(
    () => requestService.getAll({ shop: effectiveShop }),
    [effectiveShop]
  );
  const empRequests = reqRes?.data || [];

  const handleRespondReq = async (e) => {
    e.preventDefault();
    if (!respForm.adminResponse.trim()) {
      toast.error('Please write a response message.');
      return;
    }
    setSavingResp(true);
    try {
      const res = await requestService.respond(activeReq._id, respForm);
      toast.success(res.message);
      setActiveReq(null);
      refetchReqs();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSavingResp(false);
    }
  };

  const handleQuickDailyPDF = async () => {
    setDownloading(true);
    try {
      await reportService.downloadPDF({
        reportType: 'all_daily_summary',
        startDate: selectedDate,
        endDate: selectedDate,
        shop: effectiveShop,
      });
      toast.success('Daily summary PDF downloaded.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not generate PDF.'));
    } finally {
      setDownloading(false);
    }
  };

  const s = data?.summary || {};
  const charts = data?.charts || {};
  const shopBreakdown = data?.shopBreakdown || [];
  const notSubmitted = data?.notSubmittedEmployees || [];
  const recentReports = data?.recentReports || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={isMD ? 'MD Executive Dashboard' : `${userShop} — Admin Dashboard`}
        subtitle={`Live overview of ${data?.shopScope || 'GopiTech'} workforce & task-based performance (${formatDate(selectedDate)})`}
        actions={
          <>
            {isMD && (
              <select
                value={selectedShop}
                onChange={(e) => setSelectedShop(e.target.value)}
                className="input-field w-auto py-2"
              >
                <option value="all">All Shops</option>
                {SHOPS.map((sh) => (
                  <option key={sh} value={sh}>
                    {sh}
                  </option>
                ))}
              </select>
            )}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="input-field w-auto py-2"
            />
            <button type="button" onClick={refetch} className="btn-secondary py-2">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            <button
              type="button"
              onClick={() => navigate('/md/requests')}
              className="btn-secondary py-2"
            >
              <MessageSquare className="h-4 w-4 text-rose-600" />
              Requests ({reqRes?.summary?.pending ?? 0})
            </button>
            <button
              type="button"
              onClick={handleQuickDailyPDF}
              disabled={downloading}
              className="btn-primary py-2"
            >
              <FileDown className="h-4 w-4" />
              {downloading ? 'Generating...' : 'Daily Summary PDF'}
            </button>
          </>
        }
      />

      {loading ? (
        <LoadingSpinner label="Loading live dashboard metrics from MongoDB..." />
      ) : error ? (
        <div className="card p-6 text-center text-rose-600">
          <p className="font-semibold">{error}</p>
          <button type="button" onClick={refetch} className="btn-secondary mt-3">
            Try Again
          </button>
        </div>
      ) : (
        <>
          {/* 7 Required Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              title="Total Employees"
              value={s.totalEmployees ?? 0}
              subtitle="Active GopiTech staff"
              icon={Users}
              color="blue"
              onClick={() => navigate('/md/employees')}
            />
            <SummaryCard
              title="Present Employees"
              value={s.presentEmployees ?? 0}
              subtitle={`Attendance for ${formatDate(selectedDate)}`}
              icon={UserCheck}
              color="emerald"
              onClick={() => navigate('/md/attendance')}
            />
            <SummaryCard
              title="Absent Employees"
              value={s.absentEmployees ?? 0}
              subtitle="Absent or unmarked today"
              icon={UserX}
              color="rose"
              onClick={() => navigate('/md/attendance')}
            />
            <SummaryCard
              title="Daily Report Status"
              value={`${s.dailyReportSubmitted ?? 0} / ${s.dailyReportTotal ?? 0}`}
              subtitle={`${s.dailyReportNotSubmitted ?? 0} Not Submitted`}
              icon={FileCheck2}
              color={s.dailyReportNotSubmitted > 0 ? 'amber' : 'emerald'}
              onClick={() => navigate('/md/reports')}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryCard
              title="Completed Tasks"
              value={s.completedTasks ?? 0}
              subtitle="Current month verified tasks"
              icon={CheckCircle2}
              color="emerald"
              onClick={() => navigate('/md/tasks')}
            />
            <SummaryCard
              title="In-Progress Tasks"
              value={s.inProgressTasks ?? 0}
              subtitle="Active tasks currently underway"
              icon={Clock}
              color="amber"
              onClick={() => navigate('/md/tasks')}
            />
            <SummaryCard
              title="Pending Tasks"
              value={s.pendingTasks ?? 0}
              subtitle="Tasks awaiting completion"
              icon={AlertCircle}
              color="rose"
              onClick={() => navigate('/md/tasks')}
            />
          </div>

          {/* All Shops & Locations Overview */}
          {shopBreakdown.length > 0 && (
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    All Shops &amp; Branch Locations ({shopBreakdown.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Live attendance (Present, Late, Absent) and report submission across every shop location
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {shopBreakdown.map((sb) => (
                  <button
                    key={sb.shop}
                    type="button"
                    onClick={() => setMapShop(sb)}
                    className="rounded-xl border border-pink-200/70 bg-pink-50/40 p-3.5 text-left hover:border-pink-400 hover:bg-pink-50 transition"
                  >
                    <p className="text-xs font-extrabold text-brand-900 truncate">{sb.shop}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">{sb.location}</p>
                    {sb.gps && (
                      <p className="mt-1 font-mono text-[10px] text-rose-600">
                        GPS: {sb.gps.lat.toFixed(4)}, {sb.gps.lng.toFixed(4)} • View Map
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800">
                        {sb.present} Pres
                      </span>
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">
                        {sb.late} Late
                      </span>
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 text-rose-800">
                        {sb.absent} Abs
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] font-medium text-slate-600">
                      Reports: <strong>{sb.reportsSubmitted}/{sb.totalEmployees}</strong>
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Not Submitted Alert Banner */}
          {notSubmitted.length > 0 && (
            <div className="card border-amber-200 bg-amber-50/70 p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-amber-900">
                      {notSubmitted.length} Employee{notSubmitted.length > 1 ? 's' : ''} Have Not Submitted Daily Report
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {notSubmitted.map((emp) => (
                        <button
                          key={emp._id}
                          type="button"
                          onClick={() => navigate(`/md/employees/${emp._id}`)}
                          className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-amber-800 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100"
                        >
                          {emp.employeeId} • {emp.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/md/reports')}
                  className="btn-secondary shrink-0 border-amber-300 text-amber-900 hover:bg-amber-100"
                >
                  Open Reports
                </button>
              </div>
            </div>
          )}

          {/* 4 Required Charts */}
          <div className="grid gap-6 xl:grid-cols-2">
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Employee-Wise Productivity</h2>
                  <p className="text-xs text-slate-500">
                    Based on task completion (75%) &amp; report consistency (25%) — not login duration
                  </p>
                </div>
              </div>
              <ProductivityChart data={charts.employeeProductivity || []} />
            </div>

            <div className="card p-5">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">Daily Task Completion</h2>
                <p className="text-xs text-slate-500">Last 7 days breakdown across all employees</p>
              </div>
              <DailyTaskChart data={charts.dailyTaskChart || []} />
            </div>

            <div className="card p-5">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">Weekly Performance Trend</h2>
                <p className="text-xs text-slate-500">Completed tasks vs reports submitted (last 4 weeks)</p>
              </div>
              <PerformanceTrendChart
                data={charts.weeklyPerformance || []}
                xKey="week"
                color="#1d4ed8"
                gradId="weeklyGrad"
              />
            </div>

            <div className="card p-5">
              <div className="mb-4">
                <h2 className="text-base font-bold text-slate-900">Monthly Performance Trend</h2>
                <p className="text-xs text-slate-500">6-month task output &amp; reporting consistency</p>
              </div>
              <PerformanceTrendChart
                data={charts.monthlyPerformance || []}
                xKey="month"
                color="#0284c7"
                gradId="monthlyGrad"
              />
            </div>
          </div>

          {/* Employee Requests & Leave Approvals Widget */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-pink-100 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Employee Requests &amp; Leave Approvals ({empRequests.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Leave applications, work issues, and queries sent by employees in your scope
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/md/requests')}
                className="text-xs font-semibold text-rose-700 hover:underline"
              >
                Open All Requests →
              </button>
            </div>
            <div className="divide-y divide-pink-100/80">
              {empRequests.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-400">
                  No employee requests in this scope yet.
                </div>
              ) : (
                empRequests.slice(0, 5).map((req) => (
                  <div key={req._id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-pink-50/30 transition">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">
                          {req.employee?.name} ({req.employee?.employeeId})
                        </span>
                        <span className="rounded bg-pink-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                          {req.type}
                        </span>
                        <StatusBadge status={req.status} />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">{req.subject}</p>
                      <p className="text-xs text-slate-600 line-clamp-1">{req.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveReq(req);
                        setRespForm({
                          status: req.status === 'Pending' ? 'Approved' : req.status,
                          adminResponse: req.adminResponse || '',
                        });
                      }}
                      className="btn-primary py-1.5 px-3 text-xs shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" /> {req.adminResponse ? 'Update' : 'Respond'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Today's Submitted Reports Table */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Daily Reports Submitted ({formatDate(selectedDate)})
                </h2>
                <p className="text-xs text-slate-500">Click review to inspect tasks, attachments, or add MD remarks</p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/md/reports')}
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                View All Reports →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th className="table-th">Employee</th>
                    <th className="table-th">Department</th>
                    <th className="table-th">In / Out</th>
                    <th className="table-th">Tasks (D / W / P)</th>
                    <th className="table-th">Status</th>
                    <th className="table-th text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentReports.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                        No daily reports submitted for {formatDate(selectedDate)} yet.
                      </td>
                    </tr>
                  ) : (
                    recentReports.map((rep) => (
                      <tr key={rep._id} className="hover:bg-slate-50/80 transition">
                        <td className="table-td">
                          <div className="font-semibold text-slate-900">{rep.employee?.name}</div>
                          <div className="text-xs text-slate-500">{rep.employee?.employeeId}</div>
                        </td>
                        <td className="table-td">{rep.employee?.department}</td>
                        <td className="table-td text-xs font-mono">
                          {rep.loginTime || '—'} / {rep.logoutTime || '—'}
                        </td>
                        <td className="table-td">
                          <span className="font-semibold text-emerald-700">{rep.tasksCompleted?.length || 0}</span>
                          {' / '}
                          <span className="font-semibold text-amber-600">{rep.workInProgress?.length || 0}</span>
                          {' / '}
                          <span className="font-semibold text-rose-600">{rep.tasksPending?.length || 0}</span>
                        </td>
                        <td className="table-td">
                          <StatusBadge status={rep.status} />
                        </td>
                        <td className="table-td text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedReport(rep)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                          >
                            <Eye className="h-3.5 w-3.5" /> Review
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ReportDetailModal
        report={selectedReport}
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        isMD
        onUpdated={refetch}
      />

      <ShopMapModal
        shop={mapShop}
        isOpen={Boolean(mapShop)}
        onClose={() => setMapShop(null)}
      />

      <Modal
        isOpen={Boolean(activeReq)}
        onClose={() => setActiveReq(null)}
        title="Respond to Employee Request"
        subtitle={activeReq ? `${activeReq.employee?.name} (${activeReq.employee?.employeeId}) • ${activeReq.type}` : ''}
        size="md"
      >
        <form onSubmit={handleRespondReq} className="space-y-4">
          <div>
            <label className="label-text">Decision / Status</label>
            <select
              value={respForm.status}
              onChange={(e) => setRespForm((p) => ({ ...p, status: e.target.value }))}
              className="input-field"
            >
              <option value="Approved">Approved</option>
              <option value="Resolved">Resolved</option>
              <option value="In Review">In Review</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
          <div>
            <label className="label-text">Response Message *</label>
            <textarea
              rows={3}
              required
              value={respForm.adminResponse}
              onChange={(e) => setRespForm((p) => ({ ...p, adminResponse: e.target.value }))}
              placeholder="Write your approval or resolution note..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActiveReq(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={savingResp} className="btn-primary">
              {savingResp ? 'Sending...' : 'Send Response'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
