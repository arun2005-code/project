import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Mail, Phone, Building2, Briefcase, Calendar, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/hrmsService';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatDate, formatINR } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function EmployeeSelfProfilePage() {
  const { user } = useAuth();
  const emp = user?.employee;
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await authService.changePassword(form.currentPassword, form.newPassword);
      toast.success(res.message);
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader title="My Profile" subtitle="View your GopiTech employee details and update your password." />

      <div className="card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center border-b border-slate-100 pb-6 mb-6">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold text-white"
            style={{ backgroundColor: emp?.avatarColor || '#1D4ED8' }}
          >
            {(user?.fullName || 'EM').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{emp?.name || user?.fullName}</h2>
              {emp?.employeeId && (
                <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-bold text-brand-700">
                  {emp.employeeId}
                </span>
              )}
              <StatusBadge status={emp?.status || 'Active'} />
            </div>
            <div className="mt-2 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
              <div className="flex items-center gap-2">
                <Briefcase className="h-3.5 w-3.5 text-slate-400" /> {emp?.designation || '—'}
              </div>
              <div className="flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5 text-slate-400" /> {emp?.department || '—'}
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-slate-400" /> {emp?.email || user?.email}
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-slate-400" /> {emp?.phone || '—'}
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-3.5 w-3.5 text-slate-400" /> Joined {formatDate(emp?.joiningDate)}
              </div>
            </div>
          </div>
        </div>

        {/* Employee Personal Salary & Fine Breakdown */}
        {emp && (
          <div className="mb-6 rounded-2xl border border-pink-200/80 bg-gradient-to-r from-pink-50/70 via-rose-50/50 to-white p-4">
            <div className="grid gap-3 sm:grid-cols-3 text-center">
              <div className="rounded-xl bg-white/90 p-3 border border-pink-100 shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Base Salary</p>
                <p className="mt-1 text-lg font-extrabold text-slate-900">{formatINR(emp.baseSalary ?? 35000)}</p>
              </div>
              <div className="rounded-xl bg-white/90 p-3 border border-rose-100 shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Fine Deduction</p>
                <p className="mt-1 text-lg font-extrabold text-rose-700">-{formatINR(emp.fineAmount ?? 0)}</p>
                {emp.fineReason && <p className="text-[10px] text-slate-500 truncate">{emp.fineReason}</p>}
              </div>
              <div className="rounded-xl bg-white/90 p-3 border border-emerald-200 shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Net Payable</p>
                <p className="mt-1 text-lg font-extrabold text-emerald-700">
                  {formatINR(Math.max(0, (emp.baseSalary ?? 35000) - (emp.fineAmount ?? 0)))}
                </p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <KeyRound className="h-4 w-4 text-brand-700" /> Change Login Password
          </h3>
          <div>
            <label className="label-text">Current Password</label>
            <input
              type="password"
              required
              value={form.currentPassword}
              onChange={(e) => setForm((p) => ({ ...p, currentPassword: e.target.value }))}
              className="input-field"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.newPassword}
                onChange={(e) => setForm((p) => ({ ...p, newPassword: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.confirmPassword}
                onChange={(e) => setForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
