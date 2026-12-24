import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Send, MessageSquare, Calendar, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { requestService } from '../../services/hrmsService';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { formatDate } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

const REQUEST_TYPES = [
  'Leave Request',
  'Work / Technical Issue',
  'Salary / Fine Query',
  'Shift Change',
  'Other',
];

export function EmployeeRequestsPage() {
  const [form, setForm] = useState({
    type: 'Leave Request',
    subject: '',
    message: '',
    startDate: '',
    endDate: '',
    priority: 'Medium',
  });
  const [submitting, setSubmitting] = useState(false);

  const { data, loading, refetch } = useAsync(() => requestService.getMy(), []);
  const requests = data?.data || [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      toast.error('Please enter both a subject and details.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await requestService.create(form);
      toast.success(res.message);
      setForm({
        type: 'Leave Request',
        subject: '',
        message: '',
        startDate: '',
        endDate: '',
        priority: 'Medium',
      });
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="Requests & Leave / Issues"
        subtitle="Send leave applications, work issues, or salary/fine queries directly to your Shop Admin & MD."
      />

      {/* New Request Form */}
      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-800">
          Send New Request to Admin / MD
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label-text">Request Type *</label>
            <select
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              className="input-field"
            >
              {REQUEST_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
              className="input-field"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>
          <div>
            <label className="label-text">Subject *</label>
            <input
              type="text"
              required
              value={form.subject}
              onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
              placeholder="e.g. 2 days medical leave / System issue"
              className="input-field"
            />
          </div>
        </div>

        {form.type === 'Leave Request' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">From Date</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">To Date</label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
        )}

        <div>
          <label className="label-text">Message / Issue Details *</label>
          <textarea
            rows={3}
            required
            value={form.message}
            onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
            placeholder="Explain your leave dates, issue, or request clearly..."
            className="input-field"
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="h-4 w-4" />
            {submitting ? 'Sending...' : 'Send Request to Admin'}
          </button>
        </div>
      </form>

      {/* Sent Requests & Responses List */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          My Sent Requests &amp; Admin Responses ({requests.length})
        </h2>

        {loading ? (
          <LoadingSpinner label="Loading your requests..." />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No requests sent yet"
            description="Use the form above to submit a leave request or report any issue to your Shop Admin."
          />
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div key={req._id} className="card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-pink-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                        {req.type}
                      </span>
                      <StatusBadge status={req.priority} />
                      <StatusBadge status={req.status} />
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-slate-900">{req.subject}</h3>
                  </div>
                  <span className="text-xs text-slate-500">
                    Sent {formatDate(req.createdAt)}
                  </span>
                </div>

                {(req.startDate || req.endDate) && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg">
                    <Calendar className="h-3.5 w-3.5 text-pink-600" />
                    {formatDate(req.startDate)} {req.endDate ? `→ ${formatDate(req.endDate)}` : ''}
                  </div>
                )}

                <p className="text-sm text-slate-700 whitespace-pre-wrap">{req.message}</p>

                {req.adminResponse ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-800 mb-1">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" />
                        Admin / MD Response ({req.respondedBy?.fullName || 'Admin'})
                      </span>
                      {req.respondedAt && (
                        <span className="font-normal text-emerald-700">{formatDate(req.respondedAt)}</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-800">{req.adminResponse}</p>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                    <Clock className="h-3.5 w-3.5" /> Awaiting response from your Shop Admin / MD...
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
