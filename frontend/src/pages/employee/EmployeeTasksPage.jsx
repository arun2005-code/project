import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { taskService } from '../../services/hrmsService';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Modal } from '../../components/common/Modal';
import { todayISO, formatDate } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function EmployeeTasksPage() {
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    status: 'In Progress',
    priority: 'Medium',
    assignedDate: todayISO(),
  });

  const { data, loading, refetch } = useAsync(
    () => taskService.getAll({ status: statusFilter }),
    [statusFilter]
  );

  const tasks = data?.data || [];
  const summary = data?.summary || {};

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await taskService.create(form);
      toast.success('Task added.');
      setModalOpen(false);
      setForm({ title: '', description: '', status: 'In Progress', priority: 'Medium', assignedDate: todayISO() });
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    try {
      await taskService.update(id, { status: nextStatus });
      toast.success('Task status updated.');
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await taskService.remove(id);
      toast.success('Task deleted.');
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Tasks"
        subtitle="Track your completed, in-progress, and pending tasks."
        actions={
          <>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field w-auto py-2"
            >
              <option value="all">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="In Progress">In Progress</option>
              <option value="Pending">Pending</option>
            </select>
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary py-2">
              <Plus className="h-4 w-4" /> Add Task
            </button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Completed" value={summary.completed ?? 0} icon={CheckCircle2} color="emerald" />
        <SummaryCard title="In Progress" value={summary.inProgress ?? 0} icon={Clock} color="amber" />
        <SummaryCard title="Pending" value={summary.pending ?? 0} icon={AlertCircle} color="rose" />
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading your tasks..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Date</th>
                  <th className="table-th">Task Title &amp; Description</th>
                  <th className="table-th">Priority</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-slate-400">
                      No tasks found.
                    </td>
                  </tr>
                ) : (
                  tasks.map((t) => (
                    <tr key={t._id} className="hover:bg-slate-50">
                      <td className="table-td text-xs">{formatDate(t.assignedDate)}</td>
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{t.title}</div>
                        {t.description && (
                          <div className="text-xs text-slate-500 max-w-md truncate">{t.description}</div>
                        )}
                      </td>
                      <td className="table-td">
                        <StatusBadge status={t.priority} />
                      </td>
                      <td className="table-td">
                        <select
                          value={t.status}
                          onChange={(e) => handleStatusChange(t._id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                        >
                          <option value="Completed">Completed</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Pending">Pending</option>
                        </select>
                      </td>
                      <td className="table-td text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(t._id)}
                          className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Personal Task" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Task Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="input-field"
              placeholder="e.g. Fix responsive alignment on mobile menu"
            />
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="input-field"
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Pending">Pending</option>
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
              <label className="label-text">Date</label>
              <input
                type="date"
                value={form.assignedDate}
                onChange={(e) => setForm((p) => ({ ...p, assignedDate: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
