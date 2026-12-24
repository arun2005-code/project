import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  FileDown,
  FileSpreadsheet,
  Play,
  AlertTriangle,
  Eye,
  FileBarChart2,
  MessageSquare,
  MapPin,
} from 'lucide-react';
import { employeeService, reportService } from '../../services/hrmsService';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { ReportDetailModal } from '../../components/common/ReportDetailModal';
import { ShopMapModal } from '../../components/common/ShopMapModal';
import { REPORT_TYPES, SHOPS, SHOP_LOCATIONS, SHOP_GPS, todayISO, formatDate } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function ReportsPage() {
  const { isMD, userShop } = useAuth();
  const today = todayISO();
  const [reportType, setReportType] = useState('all_daily_summary');
  const [shop, setShop] = useState('all');
  const [employeeId, setEmployeeId] = useState('all');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);

  const [previewData, setPreviewData] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [downloadingPDF, setDownloadingPDF] = useState(false);
  const [downloadingExcel, setDownloadingExcel] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [mapShop, setMapShop] = useState(null);

  const effectiveShop = isMD ? shop : userShop;

  const { data: empRes } = useAsync(
    () => employeeService.getAll({ status: 'Active', shop: effectiveShop }),
    [effectiveShop]
  );
  const employees = empRes?.data || [];

  const { data: notSubRes, refetch: refetchNotSub } = useAsync(
    () => reportService.getNotSubmitted(startDate, effectiveShop),
    [startDate, effectiveShop]
  );

  // When switching to Individual Daily report, default to the first employee if 'all'
  useEffect(() => {
    if (reportType === 'individual_daily' && employeeId === 'all' && employees.length > 0) {
      setEmployeeId(employees[0]._id);
    }
  }, [reportType, employeeId, employees]);

  const buildParams = () => ({
    reportType,
    employeeId,
    startDate,
    endDate,
    shop: effectiveShop,
  });

  const handleGenerate = async () => {
    if (reportType === 'individual_daily' && (!employeeId || employeeId === 'all')) {
      toast.error('Please select a specific employee for the Individual Daily Report.');
      return;
    }
    setGenerating(true);
    try {
      const res = await reportService.preview(buildParams());
      setPreviewData(res.data);
      toast.success('Report generated from live MongoDB records.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  // Auto-generate initial daily summary once mounted
  useEffect(() => {
    handleGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadPDF = async () => {
    if (reportType === 'individual_daily' && (!employeeId || employeeId === 'all')) {
      toast.error('Please select an employee first.');
      return;
    }
    setDownloadingPDF(true);
    try {
      await reportService.downloadPDF(buildParams());
      toast.success('Corporate PDF report downloaded.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to generate PDF report.'));
    } finally {
      setDownloadingPDF(false);
    }
  };

  const handleExportExcel = async () => {
    if (reportType === 'individual_daily' && (!employeeId || employeeId === 'all')) {
      toast.error('Please select an employee first.');
      return;
    }
    setDownloadingExcel(true);
    try {
      await reportService.exportExcel(buildParams());
      toast.success('Excel workbook exported successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to export Excel report.'));
    } finally {
      setDownloadingExcel(false);
    }
  };

  const handleOpenReport = async (reportId) => {
    if (!reportId) return;
    try {
      const res = await reportService.getById(reportId);
      setSelectedReport(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const notSubmittedList = notSubRes?.data || [];
  const rows = previewData?.rows || [];
  const summaryEntries = Object.entries(previewData?.summary || {});

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Automatic PDF Generation"
        subtitle="Filter live MongoDB work records, preview results, and export branded PDF or Excel reports."
      />

      {/* All Shops & Different Locations Strip */}
      <div className="card p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            All Shops &amp; Different Locations ({SHOPS.length})
          </h2>
          {!isMD && (
            <span className="text-xs font-semibold text-brand-700">
              Active Scope: {userShop}
            </span>
          )}
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {SHOPS.map((sh) => {
            const isSelected = effectiveShop === sh;
            const gps = SHOP_GPS[sh];
            return (
              <div
                key={sh}
                className={`rounded-xl border p-3 text-left transition ${
                  isSelected
                    ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-500'
                    : 'border-slate-200 bg-slate-50/70 hover:border-brand-300'
                }`}
              >
                <button
                  type="button"
                  disabled={!isMD && sh !== userShop}
                  onClick={() => {
                    if (isMD) {
                      setShop(isSelected ? 'all' : sh);
                      setEmployeeId('all');
                    }
                  }}
                  className="w-full text-left disabled:opacity-55 disabled:cursor-not-allowed"
                >
                  <p className="text-xs font-bold text-brand-900 truncate">{sh}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                    {SHOP_LOCATIONS[sh]}
                  </p>
                </button>
                {gps && (
                  <button
                    type="button"
                    onClick={() => setMapShop(sh)}
                    className="mt-2 inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-700 border border-pink-200 hover:bg-pink-600 hover:text-white transition"
                  >
                    <MapPin className="h-3 w-3" /> {gps.lat.toFixed(3)}, {gps.lng.toFixed(3)} • Map
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter Panel */}
      <div className="card p-5 space-y-4">
        <div className={`grid gap-4 sm:grid-cols-2 ${isMD ? 'lg:grid-cols-5' : 'lg:grid-cols-4'}`}>
          <div>
            <label className="label-text">Report Type</label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="input-field"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.value} value={rt.value}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>
          {isMD && (
            <div>
              <label className="label-text">Shop / Branch</label>
              <select
                value={shop}
                onChange={(e) => {
                  setShop(e.target.value);
                  setEmployeeId('all');
                }}
                className="input-field"
              >
                <option value="all">All Shops</option>
                {SHOPS.map((sh) => (
                  <option key={sh} value={sh}>
                    {sh}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="label-text">Select Employee</label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="input-field"
            >
              {reportType !== 'individual_daily' && <option value="all">All Active Employees</option>}
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.employeeId} — {e.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (reportType === 'all_daily_summary' || reportType === 'individual_daily') {
                  setEndDate(e.target.value);
                }
              }}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">End Date</label>
            <input
              type="date"
              value={endDate}
              disabled={reportType === 'all_daily_summary' || reportType === 'individual_daily'}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field disabled:bg-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            All PDF &amp; Excel reports are generated dynamically from real MongoDB records — zero hardcoded data.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="btn-secondary"
            >
              <Play className="h-4 w-4 text-brand-700" />
              {generating ? 'Generating...' : 'Generate Report'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={downloadingPDF}
              className="btn-primary"
            >
              <FileDown className="h-4 w-4" />
              {downloadingPDF ? 'Building PDF...' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={downloadingExcel}
              className="btn-success"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {downloadingExcel ? 'Exporting...' : 'Export Excel'}
            </button>
          </div>
        </div>
      </div>

      {/* Not Submitted Employees Alert */}
      {notSubmittedList.length > 0 && (
        <div className="card border-rose-200 bg-rose-50/60 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-rose-900">
                Not Submitted on {formatDate(startDate)} ({notSubmittedList.length} Employee
                {notSubmittedList.length > 1 ? 's' : ''})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {notSubmittedList.map((e) => (
                  <span
                    key={e._id}
                    className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200"
                  >
                    {e.employeeId} • {e.name} — Not Submitted
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Summary Metrics Strip */}
      {summaryEntries.length > 0 && (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          {summaryEntries.map(([key, value]) => (
            <div key={key} className="card px-4 py-3.5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {key.replace(/([A-Z])/g, ' $1')}
              </p>
              <p className="mt-1 text-lg font-extrabold text-brand-900">{String(value)}</p>
            </div>
          ))}
        </div>
      )}

      {/* Preview Table */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {previewData?.title || 'Report Preview'}
            </h2>
            {previewData?.dateRange && (
              <p className="text-xs text-slate-500">
                Period: {formatDate(previewData.dateRange.startDate)}
                {previewData.dateRange.startDate !== previewData.dateRange.endDate
                  ? ` — ${formatDate(previewData.dateRange.endDate)}`
                  : ''}
                {' • '}
                {rows.length} record{rows.length !== 1 ? 's' : ''}
              </p>
            )}
          </div>
        </div>

        {generating ? (
          <LoadingSpinner label="Querying MongoDB and building report..." />
        ) : rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={FileBarChart2}
              title="No matching records found"
              description="Adjust your date range, employee filter, or report type and click Generate Report."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            {(previewData.reportType === 'all_daily_summary' ||
              previewData.reportType === 'individual_daily') && (
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th className="table-th">Employee</th>
                    <th className="table-th">Shop / Location</th>
                    <th className="table-th">Department</th>
                    <th className="table-th">Attendance</th>
                    <th className="table-th">In / Out</th>
                    <th className="table-th">D / W / P</th>
                    <th className="table-th">Productivity</th>
                    <th className="table-th">Report Status</th>
                    <th className="table-th text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={`${r.employeeId}-${i}`} className="hover:bg-slate-50">
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{r.employeeName}</div>
                        <div className="text-xs font-mono text-brand-700">{r.employeeId}</div>
                      </td>
                      <td className="table-td">
                        <div className="text-xs font-semibold text-slate-800">{r.shop || '—'}</div>
                        <div className="text-[11px] text-slate-500 max-w-[170px] truncate">{r.shopLocation || ''}</div>
                      </td>
                      <td className="table-td">{r.department}</td>
                      <td className="table-td">
                        <StatusBadge status={r.attendanceStatus} />
                      </td>
                      <td className="table-td font-mono text-xs">
                        {r.loginTime} / {r.logoutTime}
                      </td>
                      <td className="table-td text-xs font-bold">
                        <span className="text-emerald-700">{r.completedCount}</span> /{' '}
                        <span className="text-amber-600">{r.inProgressCount}</span> /{' '}
                        <span className="text-rose-600">{r.pendingCount}</span>
                      </td>
                      <td className="table-td font-bold text-brand-800">{r.productivityScore}%</td>
                      <td className="table-td">
                        <StatusBadge status={r.reportStatus} />
                      </td>
                      <td className="table-td text-right">
                        {r.reportId ? (
                          <button
                            type="button"
                            onClick={() => handleOpenReport(r.reportId)}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                          >
                            <MessageSquare className="h-3.5 w-3.5" /> Review
                          </button>
                        ) : (
                          <span className="text-xs italic text-rose-500">Not Submitted</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {(previewData.reportType === 'weekly_performance' ||
              previewData.reportType === 'monthly_performance') && (
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th className="table-th">Employee</th>
                    <th className="table-th">Shop / Location</th>
                    <th className="table-th">Department</th>
                    <th className="table-th">Present / Abs</th>
                    <th className="table-th">Reports</th>
                    <th className="table-th">Done / WIP / Pend</th>
                    <th className="table-th">Completion</th>
                    <th className="table-th">Productivity</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.employeeId} className="hover:bg-slate-50">
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{r.employeeName}</div>
                        <div className="text-xs font-mono text-brand-700">{r.employeeId}</div>
                      </td>
                      <td className="table-td">
                        <div className="text-xs font-semibold text-slate-800">{r.shop || '—'}</div>
                        <div className="text-[11px] text-slate-500 max-w-[170px] truncate">{r.shopLocation || ''}</div>
                      </td>
                      <td className="table-td">{r.department}</td>
                      <td className="table-td text-xs">
                        <span className="font-semibold text-emerald-700">{r.presentDays}</span> /{' '}
                        <span className="font-semibold text-rose-600">{r.absentDays}</span>
                      </td>
                      <td className="table-td text-xs font-semibold">
                        {r.reportsSubmitted}/{r.workingDays}
                      </td>
                      <td className="table-td text-xs font-bold">
                        <span className="text-emerald-700">{r.completedCount}</span> /{' '}
                        <span className="text-amber-600">{r.inProgressCount}</span> /{' '}
                        <span className="text-rose-600">{r.pendingCount}</span>
                      </td>
                      <td className="table-td font-semibold">{r.taskCompletionRate}%</td>
                      <td className="table-td">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                            r.productivityScore >= 75
                              ? 'bg-emerald-50 text-emerald-700'
                              : r.productivityScore >= 50
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {r.productivityScore}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {previewData.reportType === 'attendance' && (
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th className="table-th">Date</th>
                    <th className="table-th">Employee</th>
                    <th className="table-th">Shop / Location</th>
                    <th className="table-th">Department</th>
                    <th className="table-th">Attendance</th>
                    <th className="table-th">Login / Logout</th>
                    <th className="table-th">Duration</th>
                    <th className="table-th">Report</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={`${r.employeeId}-${r.date}-${i}`} className="hover:bg-slate-50">
                      <td className="table-td text-xs font-semibold">{formatDate(r.date)}</td>
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{r.employeeName}</div>
                        <div className="text-xs font-mono text-brand-700">{r.employeeId}</div>
                      </td>
                      <td className="table-td">
                        <div className="text-xs font-semibold text-slate-800">{r.shop || '—'}</div>
                        <div className="text-[11px] text-slate-500 max-w-[170px] truncate">{r.shopLocation || ''}</div>
                      </td>
                      <td className="table-td">{r.department}</td>
                      <td className="table-td">
                        <StatusBadge status={r.attendanceStatus} />
                      </td>
                      <td className="table-td font-mono text-xs">
                        {r.loginTime} / {r.logoutTime}
                      </td>
                      <td className="table-td text-xs">{r.workDuration}</td>
                      <td className="table-td">
                        <StatusBadge status={r.reportStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {previewData.reportType === 'pending_tasks' && (
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th className="table-th">Employee</th>
                    <th className="table-th">Task Title</th>
                    <th className="table-th">Assigned Date</th>
                    <th className="table-th">Priority</th>
                    <th className="table-th">Status</th>
                    <th className="table-th">Manager Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={`${r.taskId}-${i}`} className="hover:bg-slate-50">
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{r.employeeName}</div>
                        <div className="text-xs font-mono text-brand-700">{r.employeeId}</div>
                      </td>
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{r.title}</div>
                        <div className="text-xs text-slate-500 max-w-sm truncate">{r.description}</div>
                      </td>
                      <td className="table-td text-xs">{formatDate(r.assignedDate)}</td>
                      <td className="table-td">
                        <StatusBadge status={r.priority} />
                      </td>
                      <td className="table-td">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="table-td text-xs text-slate-500 max-w-[180px] truncate">
                        {r.managerRemarks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      <ReportDetailModal
        report={selectedReport}
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        isMD
        onUpdated={() => {
          handleGenerate();
          refetchNotSub();
        }}
      />

      <ShopMapModal
        shop={mapShop}
        isOpen={Boolean(mapShop)}
        onClose={() => setMapShop(null)}
      />
    </div>
  );
}
