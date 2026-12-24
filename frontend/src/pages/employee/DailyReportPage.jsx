import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  Clock,
  AlertCircle,
  Send,
  Paperclip,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { reportService, attendanceService } from '../../services/hrmsService';
import { PageHeader } from '../../components/common/PageHeader';
import { todayISO, formatFileSize } from '../../utils/constants';
import { extractErrorMessage } from '../../services/api';

const blankTask = () => ({ title: '', description: '', priority: 'Medium' });

function TaskListEditor({ title, icon: Icon, colorClass, badgeBg, items, onChange }) {
  const updateItem = (idx, field, val) => {
    const next = items.map((item, i) => (i === idx ? { ...item, [field]: val } : item));
    onChange(next);
  };

  const addItem = () => onChange([...items, blankTask()]);
  const removeItem = (idx) => onChange(items.filter((_, i) => i !== idx));

  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${badgeBg}`}>
            <Icon className={`h-4 w-4 ${colorClass}`} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            <p className="text-[11px] text-slate-500">
              {items.filter((i) => i.title.trim()).length} task(s) listed
            </p>
          </div>
        </div>
        <button type="button" onClick={addItem} className="btn-secondary py-1.5 px-3 text-xs">
          <Plus className="h-3.5 w-3.5" /> Add Task
        </button>
      </div>

      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 py-4 text-center text-xs text-slate-400">
          No tasks added in this section yet. Click &quot;Add Task&quot; above.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.title}
                  onChange={(e) => updateItem(idx, 'title', e.target.value)}
                  placeholder="Task title (e.g. Implemented JWT auth middleware)"
                  className="input-field py-2 text-sm flex-1"
                />
                <select
                  value={item.priority}
                  onChange={(e) => updateItem(idx, 'priority', e.target.value)}
                  className="input-field py-2 w-28 text-xs font-semibold"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                  title="Remove task"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={item.description}
                onChange={(e) => updateItem(idx, 'description', e.target.value)}
                placeholder="Brief task description / outcome (optional)"
                className="input-field py-1.5 text-xs"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DailyReportPage() {
  const { user } = useAuth();
  const employee = user?.employee;

  const [reportDate, setReportDate] = useState(todayISO());
  const [loginTime, setLoginTime] = useState('');
  const [logoutTime, setLogoutTime] = useState('');
  const [workDescription, setWorkDescription] = useState('');
  const [tasksAssigned, setTasksAssigned] = useState('');
  const [tasksCompleted, setTasksCompleted] = useState([blankTask()]);
  const [workInProgress, setWorkInProgress] = useState([]);
  const [tasksPending, setTasksPending] = useState([]);
  const [employeeRemarks, setEmployeeRemarks] = useState('');
  const [files, setFiles] = useState([]);
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [isExisting, setIsExisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill existing report for chosen date (or today's attendance times)
  useEffect(() => {
    let active = true;
    const loadForDate = async () => {
      try {
        const [repRes, attRes] = await Promise.all([
          reportService.getMy({ startDate: reportDate, endDate: reportDate }),
          attendanceService.getMy({ startDate: reportDate, endDate: reportDate }),
        ]);
        if (!active) return;

        const existing = repRes.data?.[0];
        const att = attRes.data?.[0];

        if (existing) {
          setIsExisting(true);
          setLoginTime(existing.loginTime || att?.loginTime || '');
          setLogoutTime(existing.logoutTime || att?.logoutTime || '');
          setWorkDescription(existing.workDescription || '');
          setTasksAssigned(String(existing.tasksAssigned || ''));
          setTasksCompleted(
            existing.tasksCompleted?.length ? existing.tasksCompleted : [blankTask()]
          );
          setWorkInProgress(existing.workInProgress || []);
          setTasksPending(existing.tasksPending || []);
          setEmployeeRemarks(existing.employeeRemarks || '');
          setExistingAttachments(existing.attachments || []);
        } else {
          setIsExisting(false);
          setLoginTime(att?.loginTime || '');
          setLogoutTime(att?.logoutTime || '');
          setWorkDescription('');
          setTasksAssigned('');
          setTasksCompleted([blankTask()]);
          setWorkInProgress([]);
          setTasksPending([]);
          setEmployeeRemarks('');
          setExistingAttachments([]);
        }
      } catch {
        // Ignore silent prefill errors
      }
    };
    loadForDate();
    return () => {
      active = false;
    };
  }, [reportDate]);

  const cleanList = (list) => list.filter((item) => item.title && item.title.trim());

  const handleFileSelect = (e) => {
    const picked = Array.from(e.target.files || []);
    const combined = [...files, ...picked].slice(0, 5);
    setFiles(combined);
    e.target.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!workDescription.trim()) {
      toast.error("Please enter today's work description.");
      return;
    }

    const done = cleanList(tasksCompleted);
    const wip = cleanList(workInProgress);
    const pend = cleanList(tasksPending);

    if (done.length + wip.length + pend.length === 0) {
      toast.error('Please add at least one completed, in-progress, or pending task.');
      return;
    }

    const formData = new FormData();
    formData.append('reportDate', reportDate);
    formData.append('loginTime', loginTime);
    formData.append('logoutTime', logoutTime);
    formData.append('workDescription', workDescription.trim());
    formData.append(
      'tasksAssigned',
      String(Math.max(Number(tasksAssigned) || 0, done.length + wip.length + pend.length))
    );
    formData.append('tasksCompleted', JSON.stringify(done));
    formData.append('workInProgress', JSON.stringify(wip));
    formData.append('tasksPending', JSON.stringify(pend));
    formData.append('employeeRemarks', employeeRemarks.trim());
    files.forEach((f) => formData.append('attachments', f));

    setSubmitting(true);
    try {
      const res = await reportService.submitDaily(formData);
      toast.success(res.message);
      setFiles([]);
      setExistingAttachments(res.data?.attachments || []);
      setIsExisting(true);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const totalCount =
    cleanList(tasksCompleted).length +
    cleanList(workInProgress).length +
    cleanList(tasksPending).length;

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="Submit Daily Work Report"
        subtitle={
          isExisting
            ? `Editing your submitted report for ${reportDate}. Changes will sync with your task tracker.`
            : 'Record your daily completed, in-progress, and pending tasks along with supporting documents.'
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Employee & Shift Details */}
        <div className="card p-5">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-600">
            Employee &amp; Report Details
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="label-text">Employee Name</label>
              <input
                type="text"
                value={employee?.name || user?.fullName || ''}
                disabled
                className="input-field bg-slate-100"
              />
            </div>
            <div>
              <label className="label-text">Employee ID</label>
              <input
                type="text"
                value={employee?.employeeId || '—'}
                disabled
                className="input-field bg-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="label-text">Report Date *</label>
              <input
                type="date"
                value={reportDate}
                max={todayISO()}
                onChange={(e) => setReportDate(e.target.value)}
                required
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Login Time</label>
              <input
                type="time"
                value={loginTime}
                onChange={(e) => setLoginTime(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Logout Time</label>
              <input
                type="time"
                value={logoutTime}
                onChange={(e) => setLogoutTime(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-3">
              <label className="label-text">Today&apos;s Work Description *</label>
              <textarea
                rows={3}
                required
                value={workDescription}
                onChange={(e) => setWorkDescription(e.target.value)}
                placeholder="Summarize the key deliverables, milestones, meetings, and outcomes accomplished today..."
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Tasks Assigned</label>
              <input
                type="number"
                min={totalCount}
                value={tasksAssigned}
                onChange={(e) => setTasksAssigned(e.target.value)}
                placeholder={String(totalCount)}
                className="input-field"
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Auto-total from lists below: <strong>{totalCount}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* 3 Task Status Editors */}
        <TaskListEditor
          title="Completed Tasks"
          icon={CheckCircle2}
          colorClass="text-emerald-700"
          badgeBg="bg-emerald-50"
          items={tasksCompleted}
          onChange={setTasksCompleted}
        />

        <TaskListEditor
          title="Work In Progress"
          icon={Clock}
          colorClass="text-amber-700"
          badgeBg="bg-amber-50"
          items={workInProgress}
          onChange={setWorkInProgress}
        />

        <TaskListEditor
          title="Pending Tasks"
          icon={AlertCircle}
          colorClass="text-rose-700"
          badgeBg="bg-rose-50"
          items={tasksPending}
          onChange={setTasksPending}
        />

        {/* Remarks & Supporting File Upload */}
        <div className="card p-5 space-y-5">
          <div>
            <label className="label-text">Employee Remarks</label>
            <textarea
              rows={2}
              value={employeeRemarks}
              onChange={(e) => setEmployeeRemarks(e.target.value)}
              placeholder="Any blockers, dependencies, or notes for the Managing Director..."
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Supporting Documents (Max 5 files, 10MB each)</label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-6 py-6 text-center transition hover:border-brand-400 hover:bg-brand-50/40">
              <Upload className="mb-2 h-6 w-6 text-brand-600" />
              <span className="text-sm font-semibold text-slate-700">Click to attach supporting files</span>
              <span className="mt-0.5 text-xs text-slate-500">
                PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, TXT, CSV
              </span>
              <input
                type="file"
                multiple
                onChange={handleFileSelect}
                className="hidden"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.csv"
              />
            </label>

            {files.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {files.map((f, i) => (
                  <div
                    key={i}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    <span>{f.name}</span>
                    <span className="text-brand-500">({formatFileSize(f.size)})</span>
                    <button
                      type="button"
                      onClick={() => setFiles(files.filter((_, idx) => idx !== i))}
                      className="text-rose-500 hover:text-rose-700 ml-1"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {existingAttachments.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-slate-500 mb-1.5">Already attached:</p>
                <div className="flex flex-wrap gap-2">
                  {existingAttachments.map((att) => (
                    <span
                      key={att.filename}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600"
                    >
                      <Paperclip className="h-3 w-3" /> {att.originalName}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
            <Send className="h-4 w-4" />
            {submitting
              ? 'Submitting Report...'
              : isExisting
              ? 'Update Daily Work Report'
              : 'Submit Daily Work Report'}
          </button>
        </div>
      </form>
    </div>
  );
}
