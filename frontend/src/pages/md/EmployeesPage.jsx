import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  UserPlus,
  Search,
  Eye,
  Edit3,
  Power,
  KeyRound,
  Mail,
  Phone,
  Users,
} from 'lucide-react';
import { employeeService } from '../../services/hrmsService';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { EmployeeFormModal } from '../../components/employees/EmployeeFormModal';
import { DEPARTMENTS, SHOPS, formatDate, formatINR } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

export function EmployeesPage() {
  const navigate = useNavigate();
  const { isMD, userShop } = useAuth();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [shop, setShop] = useState('all');
  const [status, setStatus] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);

  const debouncedSearch = useDebounce(search, 250);
  const effectiveShop = isMD ? shop : userShop;

  const { data, loading, refetch } = useAsync(
    () =>
      employeeService.getAll({
        search: debouncedSearch,
        department,
        shop: effectiveShop,
        status,
      }),
    [debouncedSearch, department, effectiveShop, status]
  );

  const employees = data?.data || [];
  const totalBaseSalary = employees.reduce((s, e) => s + (e.baseSalary || 0), 0);
  const totalFines = employees.reduce((s, e) => s + (e.fineAmount || 0), 0);
  const totalNetPay = Math.max(0, totalBaseSalary - totalFines);

  const handleToggleStatus = async (emp) => {
    const actionLabel = emp.status === 'Active' ? 'deactivate' : 'activate';
    if (!window.confirm(`Are you sure you want to ${actionLabel} ${emp.name} (${emp.employeeId})?`)) {
      return;
    }
    try {
      const res = await employeeService.toggleStatus(emp._id);
      toast.success(res.message);
      refetch();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    setResetting(true);
    try {
      const res = await employeeService.resetPassword(resetTarget._id, newPassword);
      toast.success(res.message);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Management"
        subtitle="Manage all GopiTech employee accounts, profiles, departments, and access status."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingEmployee(null);
              setFormOpen(true);
            }}
            className="btn-primary"
          >
            <UserPlus className="h-4 w-4" /> Add Employee
          </button>
        }
      />

      {/* Search & Filters */}
      <div className="card p-4">
        <div className={`grid gap-3 ${isMD ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ID, name, email, or designation..."
              className="input-field pl-10"
            />
          </div>
          {isMD && (
            <select value={shop} onChange={(e) => setShop(e.target.value)} className="input-field">
              <option value="all">All Shops</option>
              {SHOPS.map((sh) => (
                <option key={sh} value={sh}>
                  {sh}
                </option>
              ))}
            </select>
          )}
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="input-field"
          >
            <option value="all">All Departments</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field">
            <option value="all">All Account Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Salary & Fine Glowing Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-4 border-pink-200/80 bg-gradient-to-br from-white to-pink-50/50">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Base Payroll</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{formatINR(totalBaseSalary)}</p>
          <p className="text-xs text-slate-500">{employees.length} employee(s) in view</p>
        </div>
        <div className="card p-4 border-rose-200/80 bg-gradient-to-br from-white to-rose-50/60">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Total Fine Deductions</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-700">{formatINR(totalFines)}</p>
          <p className="text-xs text-rose-600">Late / absence penalties</p>
        </div>
        <div className="card p-4 border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/50">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Net Payable Salary</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{formatINR(totalNetPay)}</p>
          <p className="text-xs text-emerald-600">After fine deductions</p>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading employees..." />
        ) : employees.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No employees match your filters"
              description="Try clearing your search query or add a new employee account."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="table-th">Employee</th>
                  <th className="table-th">Contact</th>
                  <th className="table-th">Department &amp; Role</th>
                  <th className="table-th">Salary &amp; Fine</th>
                  <th className="table-th">Joining Date</th>
                  <th className="table-th">Today</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp._id} className="hover:bg-slate-50/80 transition">
                    <td className="table-td">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: emp.avatarColor || '#1D4ED8' }}
                        >
                          {emp.name
                            .split(' ')
                            .map((n) => n[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">{emp.name}</div>
                          <div className="text-xs font-mono text-brand-700">{emp.employeeId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <div className="flex items-center gap-1.5 text-xs text-slate-700">
                        <Mail className="h-3.5 w-3.5 text-slate-400" /> {emp.email}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Phone className="h-3.5 w-3.5 text-slate-400" /> {emp.phone}
                      </div>
                    </td>
                    <td className="table-td">
                      <div className="font-medium text-slate-900">{emp.department}</div>
                      <div className="text-xs text-slate-500">{emp.designation}</div>
                      {emp.shop && (
                        <div className="mt-0.5 inline-block rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                          {emp.shop}
                        </div>
                      )}
                    </td>
                    <td className="table-td">
                      <div className="text-xs font-bold text-slate-900">
                        Net: <span className="text-emerald-700">{formatINR(Math.max(0, (emp.baseSalary ?? 35000) - (emp.fineAmount ?? 0)))}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">Base: {formatINR(emp.baseSalary ?? 35000)}</div>
                      {(emp.fineAmount ?? 0) > 0 ? (
                        <span className="mt-0.5 inline-block rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                          Fine: -{formatINR(emp.fineAmount)}
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-600 font-medium">No Fines</span>
                      )}
                    </td>
                    <td className="table-td text-xs">{formatDate(emp.joiningDate)}</td>
                    <td className="table-td">
                      <div className="flex flex-col gap-1 items-start">
                        <StatusBadge status={emp.todayAttendance} />
                        <StatusBadge status={emp.todayReportStatus} />
                      </div>
                    </td>
                    <td className="table-td">
                      <StatusBadge status={emp.status} />
                    </td>
                    <td className="table-td text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => navigate(`/md/employees/${emp._id}`)}
                          title="View Profile"
                          className="rounded-lg p-2 text-brand-700 hover:bg-brand-50"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmployee(emp);
                            setFormOpen(true);
                          }}
                          title="Edit Employee"
                          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(emp);
                            setNewPassword('');
                          }}
                          title="Reset Password"
                          className="rounded-lg p-2 text-amber-600 hover:bg-amber-50"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(emp)}
                          title={emp.status === 'Active' ? 'Deactivate Account' : 'Activate Account'}
                          className={`rounded-lg p-2 ${
                            emp.status === 'Active'
                              ? 'text-rose-600 hover:bg-rose-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <EmployeeFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        employee={editingEmployee}
        onSaved={refetch}
      />

      <Modal
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset Employee Password"
        subtitle={resetTarget ? `${resetTarget.name} (${resetTarget.employeeId})` : ''}
        size="sm"
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="label-text">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={6}
              placeholder="Enter minimum 6 characters"
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetTarget(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={resetting} className="btn-primary">
              {resetting ? 'Updating...' : 'Reset Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
