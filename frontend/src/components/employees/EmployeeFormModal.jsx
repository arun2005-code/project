import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Modal } from '../common/Modal';
import { DEPARTMENTS, SHOPS, todayISO, formatINR } from '../../utils/constants';
import { useAuth } from '../../context/AuthContext';
import { employeeService } from '../../services/hrmsService';
import { extractErrorMessage } from '../../services/api';

const EMPTY_FORM = {
  employeeId: '',
  name: '',
  email: '',
  phone: '',
  department: 'Engineering',
  shop: 'Chennai Shop (T. Nagar)',
  designation: '',
  joiningDate: todayISO(),
  baseSalary: 35000,
  fineAmount: 0,
  fineReason: '',
  username: '',
  password: '',
  status: 'Active',
};

export function EmployeeFormModal({ isOpen, onClose, employee, onSaved }) {
  const { isMD, userShop } = useAuth();
  const isEditing = Boolean(employee);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (employee) {
      setForm({
        employeeId: employee.employeeId || '',
        name: employee.name || '',
        email: employee.email || '',
        phone: employee.phone || '',
        department: employee.department || 'Engineering',
        shop: employee.shop || userShop || 'Chennai Shop (T. Nagar)',
        designation: employee.designation || '',
        joiningDate: employee.joiningDate ? String(employee.joiningDate).slice(0, 10) : todayISO(),
        baseSalary: employee.baseSalary ?? 35000,
        fineAmount: employee.fineAmount ?? 0,
        fineReason: employee.fineReason || '',
        username: employee.user?.username || '',
        password: '',
        status: employee.status || 'Active',
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        shop: !isMD && userShop ? userShop : 'Chennai Shop (T. Nagar)',
        joiningDate: todayISO(),
      });
    }
  }, [employee, isOpen, isMD, userShop]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isEditing) {
        await employeeService.update(employee._id, {
          name: form.name,
          email: form.email,
          phone: form.phone,
          department: form.department,
          shop: isMD ? form.shop : undefined,
          designation: form.designation,
          joiningDate: form.joiningDate,
          baseSalary: Number(form.baseSalary) || 0,
          fineAmount: Number(form.fineAmount) || 0,
          fineReason: form.fineReason || '',
          status: form.status,
          username: form.username,
        });
        toast.success('Employee updated successfully.');
      } else {
        await employeeService.create({
          employeeId: form.employeeId,
          name: form.name,
          email: form.email,
          phone: form.phone,
          department: form.department,
          shop: isMD ? form.shop : userShop,
          designation: form.designation,
          joiningDate: form.joiningDate,
          baseSalary: Number(form.baseSalary) || 0,
          fineAmount: Number(form.fineAmount) || 0,
          fineReason: form.fineReason || '',
          username: form.username || form.email.split('@')[0],
          password: form.password || 'Employee@2026',
        });
        toast.success('Employee account created successfully.');
      }
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Employee Details' : 'Add New Employee'}
      subtitle={
        isEditing
          ? `Updating profile for ${employee.employeeId}`
          : 'Creates both the employee profile and their login account.'
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Employee ID *</label>
            <input
              type="text"
              name="employeeId"
              value={form.employeeId}
              onChange={handleChange}
              disabled={isEditing}
              required
              placeholder="e.g. GT-011"
              className="input-field uppercase disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="label-text">Full Name *</label>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              placeholder="e.g. Karthik Sundar"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Email Address *</label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              required
              placeholder="name@gopitech.com"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Phone Number *</label>
            <input
              type="text"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              required
              placeholder="+91 98400 00000"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Department *</label>
            <select
              name="department"
              value={form.department}
              onChange={handleChange}
              required
              className="input-field"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Shop / Branch *</label>
            <select
              name="shop"
              value={form.shop}
              onChange={handleChange}
              disabled={!isMD}
              required
              className="input-field disabled:bg-slate-100"
            >
              {SHOPS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Designation *</label>
            <input
              type="text"
              name="designation"
              value={form.designation}
              onChange={handleChange}
              required
              placeholder="e.g. Software Engineer"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Joining Date *</label>
            <input
              type="date"
              name="joiningDate"
              value={form.joiningDate}
              onChange={handleChange}
              required
              className="input-field"
            />
          </div>
          {isEditing ? (
            <div>
              <label className="label-text">Account Status</label>
              <select name="status" value={form.status} onChange={handleChange} className="input-field">
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          ) : (
            <div>
              <label className="label-text">Login Username</label>
              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                placeholder="Auto-generated from email if blank"
                className="input-field"
              />
            </div>
          )}
        </div>

        {!isEditing && (
          <div>
            <label className="label-text">Initial Password *</label>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              className="input-field"
            />
          </div>
        )}

        {/* Salary & Fine Breakdown Section */}
        <div className="rounded-2xl border border-pink-200/80 bg-pink-50/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-rose-800">
              Salary &amp; Fine Details
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-emerald-700 border border-emerald-200 shadow-sm">
              Net Pay: {formatINR(Math.max(0, (Number(form.baseSalary) || 0) - (Number(form.fineAmount) || 0)))}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label-text">Base Salary (₹)</label>
              <input
                type="number"
                min={0}
                name="baseSalary"
                value={form.baseSalary}
                onChange={handleChange}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Fine Amount (₹)</label>
              <input
                type="number"
                min={0}
                name="fineAmount"
                value={form.fineAmount}
                onChange={handleChange}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Fine Reason</label>
              <input
                type="text"
                name="fineReason"
                value={form.fineReason}
                onChange={handleChange}
                placeholder="e.g. Late arrival fine"
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Employee'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
