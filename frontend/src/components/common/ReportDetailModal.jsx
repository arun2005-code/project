import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Download, FileText, MessageSquare, CheckCircle2, Clock, AlertCircle, Paperclip } from 'lucide-react';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';
import { reportService } from '../../services/hrmsService';
import { extractErrorMessage } from '../../services/api';
import { formatDate, formatFileSize } from '../../utils/constants';

export function ReportDetailModal({ report, isOpen, onClose, isMD = false, onUpdated }) {
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRemarks(report?.managerRemarks || '');
  }, [report]);

  if (!report) return null;

  const handleSaveRemarks = async (e) => {
    e.preventDefault();
    if (!remarks.trim()) {
      toast.error('Please enter manager remarks before saving.');
      return;
    }
    setSaving(true);
    try {
      const res = await reportService.addManagerRemarks(report._id, remarks.trim());
      toast.success('Manager remarks saved & report marked Reviewed.');
      onUpdated?.(res.data);
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPDF = async () => {
    try {
      const empDbId = report.employee?._id || report.employee;
      await reportService.downloadPDF({
        reportType: 'individual_daily',
        employeeId: empDbId,
        startDate: report.reportDate,
        endDate: report.reportDate,
      });
      toast.success('PDF downloaded.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to download PDF.'));
    }
  };

  const handleDownloadFile = async (att) => {
    try {
      await reportService.downloadAttachment(report._id, att.filename, att.originalName);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to download attachment.'));
    }
  };

  const TaskList = ({ title, items, icon: Icon, colorClass }) => (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className={`mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide ${colorClass}`}>
        <Icon className="h-4 w-4" />
        {title} ({items?.length || 0})
      </div>
      {items?.length ? (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li key={idx} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{item.title}</span>
                <StatusBadge status={item.priority || 'Medium'} />
              </div>
              {item.description && <p className="mt-1 text-xs text-slate-600">{item.description}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs italic text-slate-400">None recorded.</p>
      )}
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={`Daily Work Report — ${formatDate(report.reportDate)}`}
      subtitle={`${report.employee?.name || 'Employee'} (${report.employee?.employeeId || '-'}) • ${report.employee?.department || ''}`}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50/70 p-4 border border-brand-100">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div>
              <span className="text-xs font-semibold uppercase text-slate-500 block">Status</span>
              <StatusBadge status={report.status} />
            </div>
            <div>
              <span className="text-xs font-semibold uppercase text-slate-500 block">Login / Logout</span>
              <span className="font-semibold text-slate-800">
                {report.loginTime || '—'} / {report.logoutTime || '—'}
              </span>
            </div>
            <div>
              <span className="text-xs font-semibold uppercase text-slate-500 block">Tasks Assigned</span>
              <span className="font-bold text-slate-900">{report.tasksAssigned}</span>
            </div>
          </div>
          {isMD && (
            <button type="button" onClick={handleDownloadPDF} className="btn-primary text-xs py-2 px-3">
              <Download className="h-3.5 w-3.5" /> Download PDF
            </button>
          )}
        </div>

        <div>
          <h4 className="mb-1.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            <FileText className="h-4 w-4 text-brand-600" /> Work Description
          </h4>
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
            {report.workDescription}
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <TaskList title="Completed" items={report.tasksCompleted} icon={CheckCircle2} colorClass="text-emerald-700" />
          <TaskList title="In Progress" items={report.workInProgress} icon={Clock} colorClass="text-amber-700" />
          <TaskList title="Pending" items={report.tasksPending} icon={AlertCircle} colorClass="text-rose-700" />
        </div>

        {report.attachments?.length > 0 && (
          <div>
            <h4 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <Paperclip className="h-4 w-4 text-brand-600" /> Supporting Documents ({report.attachments.length})
            </h4>
            <div className="flex flex-wrap gap-2">
              {report.attachments.map((att) => (
                <button
                  key={att.filename}
                  type="button"
                  onClick={() => handleDownloadFile(att)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{att.originalName}</span>
                  <span className="text-slate-400">({formatFileSize(att.size)})</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Employee Remarks</h4>
          <p className="text-sm text-slate-700">{report.employeeRemarks || 'No remarks provided.'}</p>
        </div>

        {isMD ? (
          <form onSubmit={handleSaveRemarks} className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/40 p-4">
            <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand-900">
              <MessageSquare className="h-4 w-4 text-brand-700" /> Manager (MD) Remarks
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Add feedback, approval notes, or action items for this employee..."
              className="input-field"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="btn-secondary">
                Close
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Saving...' : 'Save Remarks & Mark Reviewed'}
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4">
            <h4 className="mb-1 text-xs font-bold uppercase tracking-wide text-brand-900">Manager Remarks</h4>
            <p className="text-sm text-slate-700">
              {report.managerRemarks || 'Pending MD review.'}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
