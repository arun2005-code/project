import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { MessageSquare, Clock, CheckCircle2, XCircle, Send, Calendar } from 'lucide-react';
import { requestService } from '../../services/hrmsService';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { SHOPS, formatDate } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function MDRequestsPage() {
  const { isMD, userShop } = useAuth();
  const [shopFilter, setShopFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeReq, setActiveReq] = useState(null);
  const [respForm, setRespForm] = useState({ status: 'Approved', adminResponse: '' });
  const [saving, setSaving] = useState(false);

  const effectiveShop = isMD ? shopFilter : userShop;

  const { data, loading, refetch } = useAsync(
    () => requestService.getAll({ shop: effectiveShop, status: statusFilter }),
    [effectiveShop, statusFilter]
  );

  const requests = data?.data || [];
  const summary = data?.summary || {};

  const openRespond = (req) => {
    setActiveReq(req);
    setRespForm({
      status: req.status === 'Pending' ? 'Approved' : req.status,
      adminResponse: req.adminResponse || '',
    });
  };

  const handleRespond = async (e) => {
    e.preventDefault();
    if (!respForm.adminResponse.trim()) {
      toast.error('Please write a response message for the employee.');
      return;
    }
    setSaving(true);
    try {
      const res = await requestService.respond(activeReq._id, respForm);
      toast.success(res.message);
      setActiveReq(null);
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Requests & Leave Approvals"
        subtitle={
          isMD
            ? 'Review and respond to employee leave requests, work issues, and queries across all shops.'
            : `Review and respond to employee requests strictly for ${userShop}.`
        }
        actions={
          <>
            {isMD && (
              <select
                value={shopFilter}
                onChange={(e) => setShopFilter(e.target.value)}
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
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field w-auto py-2"
            >
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Review">In Review</option>
              <option value="Approved">Approved</option>
              <option value="Resolved">Resolved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Total Requests" value={summary.total ?? 0} icon={MessageSquare} color="blue" />
        <SummaryCard title="Pending" value={summary.pending ?? 0} icon={Clock} color="amber" />
        <SummaryCard title="Approved / Resolved" value={summary.approved ?? 0} icon={CheckCircle2} color="emerald" />
        <SummaryCard title="Rejected" value={summary.rejected ?? 0} icon={XCircle} color="rose" />
      </div>

      {loading ? (
        <LoadingSpinner label="Loading employee requests..." />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No employee requests found"
          description="Requests submitted by employees (leave, issues, salary queries) will appear here."
        />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div key={req._id} className="card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">
                      {req.employee?.name} ({req.employee?.employeeId})
                    </span>
                    <span className="rounded bg-pink-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                      {req.shop}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {req.type}
                    </span>
                    <StatusBadge status={req.priority} />
                    <StatusBadge status={req.status} />
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-900">{req.subject}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">{formatDate(req.createdAt)}</span>
                  <button
                    type="button"
                    onClick={() => openRespond(req)}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    <Send className="h-3.5 w-3.5" /> {req.adminResponse ? 'Update Response' : 'Respond'}
                  </button>
                </div>
              </div>

              {(req.startDate || req.endDate) && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg">
                  <Calendar className="h-3.5 w-3.5 text-pink-600" />
                  {formatDate(req.startDate)} {req.endDate ? `→ ${formatDate(req.endDate)}` : ''}
                </div>
              )}

              <p className="text-sm text-slate-700 whitespace-pre-wrap">{req.message}</p>

              {req.adminResponse && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-slate-800">
                  <span className="text-xs font-bold text-emerald-800 block mb-0.5">
                    Response ({req.respondedBy?.fullName || 'Admin'}):
                  </span>
                  {req.adminResponse}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(activeReq)}
        onClose={() => setActiveReq(null)}
        title="Respond to Employee Request"
        subtitle={activeReq ? `${activeReq.employee?.name} (${activeReq.employee?.employeeId}) • ${activeReq.type}` : ''}
        size="md"
      >
        <form onSubmit={handleRespond} className="space-y-4">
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
              placeholder="Write your approval note, instructions, or resolution for the employee..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActiveReq(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Sending...' : 'Send Response'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
