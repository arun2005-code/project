import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FileDown, UserCheck, UserX, Clock, CalendarOff, Edit3 } from 'lucide-react';
import { attendanceService, reportService } from '../../services/hrmsService';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Modal } from '../../components/common/Modal';
import { ATTENDANCE_STATUS_OPTIONS, SHOPS, todayISO, formatDate, formatMinutes } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function MDAttendancePage() {
  const { isMD, userShop } = useAuth();
  const [date, setDate] = useState(todayISO());
  const [shopFilter, setShopFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editRecord, setEditRecord] = useState(null);
  const [form, setForm] = useState({ status: 'Present', loginTime: '', logoutTime: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const effectiveShop = isMD ? shopFilter : userShop;

  const { data, loading, refetch } = useAsync(
    () => attendanceService.getAll({ date, status: statusFilter, shop: effectiveShop }),
    [date, statusFilter, effectiveShop]
  );

  const rows = data?.data || [];
  const summary = data?.summary || {};

  const openEdit = (row) => {
    setEditRecord(row);
    setForm({
      status: row.status || 'Present',
      loginTime: row.loginTime || '',
      logoutTime: row.logoutTime || '',
      notes: row.notes || '',
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await attendanceService.markByMD({
        employeeId: editRecord.employee._id,
        date,
        status: form.status,
        loginTime: form.loginTime,
        logoutTime: form.logoutTime,
        notes: form.notes,
      });
      toast.success('Attendance updated.');
      setEditRecord(null);
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleExportPDF = async () => {
    try {
      await reportService.downloadPDF({
        reportType: 'attendance',
        startDate: date,
        endDate: date,
        shop: effectiveShop,
      });
      toast.success('Attendance PDF downloaded.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Monitoring"
        subtitle={`Track and manage daily login, logout, and attendance status (${formatDate(date)})`}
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
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="input-field w-auto py-2"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field w-auto py-2"
            >
              <option value="all">All Statuses</option>
              {ATTENDANCE_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button type="button" onClick={handleExportPDF} className="btn-primary py-2">
              <FileDown className="h-4 w-4" /> Attendance PDF
            </button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <SummaryCard title="Present" value={summary.present ?? 0} icon={UserCheck} color="emerald" />
        <SummaryCard title="Late" value={summary.late ?? 0} icon={Clock} color="amber" />
        <SummaryCard title="Half Day" value={summary.halfDay ?? 0} icon={Clock} color="cyan" />
        <SummaryCard title="On Leave" value={summary.onLeave ?? 0} icon={CalendarOff} color="blue" />
        <SummaryCard title="Absent / Inactive" value={(summary.absent ?? 0) + (summary.inactive ?? 0)} icon={UserX} color="rose" />
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading attendance logs..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Employee</th>
                  <th className="table-th">Shop / Location</th>
                  <th className="table-th">Department</th>
                  <th className="table-th">Status</th>
                  <th className="table-th">Login Time</th>
                  <th className="table-th">Logout Time</th>
                  <th className="table-th">Work Duration</th>
                  <th className="table-th">Notes</th>
                  <th className="table-th text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50 transition">
                    <td className="table-td">
                      <div className="font-semibold text-slate-900">{row.employee?.name}</div>
                      <div className="text-xs font-mono text-brand-700">{row.employee?.employeeId}</div>
                    </td>
                    <td className="table-td text-xs font-medium text-slate-700">
                      {row.employee?.shop || '—'}
                    </td>
                    <td className="table-td">{row.employee?.department}</td>
                    <td className="table-td">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="table-td font-mono text-xs">{row.loginTime || '—'}</td>
                    <td className="table-td font-mono text-xs">{row.logoutTime || '—'}</td>
                    <td className="table-td text-xs">{formatMinutes(row.workDurationMinutes)}</td>
                    <td className="table-td max-w-[200px] truncate text-xs text-slate-500">
                      {row.notes || '—'}
                    </td>
                    <td className="table-td text-right">
                      <button
                        type="button"
                        onClick={() => openEdit(row)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Mark / Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(editRecord)}
        onClose={() => setEditRecord(null)}
        title="Update Attendance Record"
        subtitle={editRecord ? `${editRecord.employee?.name} • ${formatDate(date)}` : ''}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label-text">Attendance Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              className="input-field"
            >
              {ATTENDANCE_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Login Time</label>
              <input
                type="time"
                value={form.loginTime}
                onChange={(e) => setForm((p) => ({ ...p, loginTime: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Logout Time</label>
              <input
                type="time"
                value={form.logoutTime}
                onChange={(e) => setForm((p) => ({ ...p, logoutTime: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-text">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              className="input-field"
              placeholder="Optional attendance remarks..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditRecord(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
