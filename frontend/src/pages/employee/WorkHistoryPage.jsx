import React, { useState } from 'react';
import { Eye, History, Paperclip } from 'lucide-react';
import { reportService } from '../../services/hrmsService';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { ReportDetailModal } from '../../components/common/ReportDetailModal';
import { formatDate } from '../../utils/constants';

export function WorkHistoryPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedReport, setSelectedReport] = useState(null);

  const { data, loading } = useAsync(
    () => reportService.getMy({ startDate: startDate || undefined, endDate: endDate || undefined }),
    [startDate, endDate]
  );

  const reports = data?.data || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Previous Work History"
        subtitle="Review your previously submitted daily work reports, attachments, and MD remarks."
      />

      <div className="card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label-text">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-field py-2"
            />
          </div>
          <div>
            <label className="label-text">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-field py-2"
            />
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="btn-secondary py-2"
            >
              Clear Filter
            </button>
          )}
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading your work history..." />
        ) : reports.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={History}
              title="No work reports found"
              description="Submit your daily work report to start building your history."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Report Date</th>
                  <th className="table-th">Work Summary</th>
                  <th className="table-th">In / Out</th>
                  <th className="table-th">D / W / P</th>
                  <th className="table-th">Files</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((rep) => (
                  <tr key={rep._id} className="hover:bg-slate-50">
                    <td className="table-td font-semibold">{formatDate(rep.reportDate)}</td>
                    <td className="table-td max-w-sm truncate">{rep.workDescription}</td>
                    <td className="table-td font-mono text-xs">
                      {rep.loginTime || '—'} / {rep.logoutTime || '—'}
                    </td>
                    <td className="table-td text-xs font-bold">
                      <span className="text-emerald-700">{rep.tasksCompleted?.length || 0}</span> /{' '}
                      <span className="text-amber-600">{rep.workInProgress?.length || 0}</span> /{' '}
                      <span className="text-rose-600">{rep.tasksPending?.length || 0}</span>
                    </td>
                    <td className="table-td">
                      {rep.attachments?.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                          <Paperclip className="h-3.5 w-3.5" /> {rep.attachments.length}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="table-td">
                      <StatusBadge status={rep.status} />
                    </td>
                    <td className="table-td text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedReport(rep)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
