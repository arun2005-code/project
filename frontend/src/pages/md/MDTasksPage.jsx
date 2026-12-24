import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2, FileDown, CheckCircle2, Clock, AlertCircle, Search } from 'lucide-react';
import { taskService, employeeService, reportService } from '../../services/hrmsService';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Modal } from '../../components/common/Modal';
import { todayISO, formatDate } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function MDTasksPage() {
  const [employeeId, setEmployeeId] = useState('all');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    title: '',
    description: '',
    priority: 'Medium',
    status: 'Pending',
    assignedDate: todayISO(),
    dueDate: '',
  });

  const debouncedSearch = useDebounce(search, 250);
  const { data: empRes } = useAsync(() => employeeService.getAll({ status: 'Active' }), []);
  const employees = empRes?.data || [];

  const { data, loading, refetch } = useAsync(
    () => taskService.getAll({ employeeId, status, search: debouncedSearch }),
    [employeeId, status, debouncedSearch]
  );

  const tasks = data?.data || [];
  const summary = data?.summary || {};

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.employeeId) {
      toast.error('Please select an employee.');
      return;
    }
    setSaving(true);
    try {
      await taskService.create(form);
      toast.success('Task assigned successfully.');
      setModalOpen(false);
      setForm({
        employeeId: '',
        title: '',
        description: '',
        priority: 'Medium',
        status: 'Pending',
        assignedDate: todayISO(),
        dueDate: '',
      });
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (taskId, nextStatus) => {
    try {
      await taskService.update(taskId, { status: nextStatus });
      toast.success('Task status updated.');
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (taskId) => {
    if (!window.confirm('Delete this task?')) return;
    try {
      await taskService.remove(taskId);
      toast.success('Task deleted.');
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handlePendingPDF = async () => {
    try {
      await reportService.downloadPDF({ reportType: 'pending_tasks', employeeId });
      toast.success('Pending Tasks PDF downloaded.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks Tracker"
        subtitle="Assign tasks, monitor completion progress, and export pending tasks reports."
        actions={
          <>
            <button type="button" onClick={handlePendingPDF} className="btn-secondary">
              <FileDown className="h-4 w-4" /> Pending Tasks PDF
            </button>
            <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" /> Assign Task
            </button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard title="Completed Tasks" value={summary.completed ?? 0} icon={CheckCircle2} color="emerald" />
        <SummaryCard title="In Progress" value={summary.inProgress ?? 0} icon={Clock} color="amber" />
        <SummaryCard title="Pending Tasks" value={summary.pending ?? 0} icon={AlertCircle} color="rose" />
      </div>

      <div className="card p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="input-field pl-10"
            />
          </div>
          <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="input-field">
            <option value="all">All Employees</option>
            {employees.map((e) => (
              <option key={e._id} value={e._id}>
                {e.employeeId} — {e.name}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field">
            <option value="all">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Pending">Pending</option>
          </select>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading tasks..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Employee</th>
                  <th className="table-th">Task</th>
                  <th className="table-th">Assigned Date</th>
                  <th className="table-th">Priority</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tasks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-slate-400">
                      No tasks found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  tasks.map((t) => (
                    <tr key={t._id} className="hover:bg-slate-50">
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{t.employee?.name}</div>
                        <div className="text-xs font-mono text-brand-700">{t.employee?.employeeId}</div>
                      </td>
                      <td className="table-td">
                        <div className="font-semibold text-slate-900">{t.title}</div>
                        {t.description && (
                          <div className="text-xs text-slate-500 max-w-sm truncate">{t.description}</div>
                        )}
                      </td>
                      <td className="table-td text-xs">{formatDate(t.assignedDate)}</td>
                      <td className="table-td">
                        <StatusBadge status={t.priority} />
                      </td>
                      <td className="table-td">
                        <select
                          value={t.status}
                          onChange={(e) => handleStatusChange(t._id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-brand-600 focus:outline-none"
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
                          className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                          title="Delete task"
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Assign New Task" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label-text">Assign To Employee *</label>
            <select
              value={form.employeeId}
              onChange={(e) => setForm((p) => ({ ...p, employeeId: e.target.value }))}
              required
              className="input-field"
            >
              <option value="">Select Employee</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.employeeId} — {e.name} ({e.department})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Task Title *</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              required
              placeholder="e.g. Complete API documentation"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="input-field"
              placeholder="Detailed task requirements..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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
              <label className="label-text">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="input-field"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="label-text">Assigned</label>
              <input
                type="date"
                value={form.assignedDate}
                onChange={(e) => setForm((p) => ({ ...p, assignedDate: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Assigning...' : 'Assign Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
