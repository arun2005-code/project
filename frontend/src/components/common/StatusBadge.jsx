import React from 'react';

const STATUS_STYLES = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  inactive: 'bg-slate-100 text-slate-600 ring-slate-200',
  present: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  late: 'bg-amber-50 text-amber-700 ring-amber-200 font-semibold',
  absent: 'bg-rose-50 text-rose-700 ring-rose-200',
  'half day': 'bg-amber-50 text-amber-700 ring-amber-200',
  'on leave': 'bg-sky-50 text-sky-700 ring-sky-200',
  'not marked': 'bg-slate-100 text-slate-500 ring-slate-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'in progress': 'bg-amber-50 text-amber-700 ring-amber-200',
  'in review': 'bg-sky-50 text-sky-700 ring-sky-200',
  pending: 'bg-rose-50 text-rose-700 ring-rose-200',
  rejected: 'bg-rose-100 text-rose-800 ring-rose-300',
  submitted: 'bg-brand-50 text-brand-700 ring-brand-200',
  reviewed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'not submitted': 'bg-rose-50 text-rose-700 ring-rose-200 font-bold',
  high: 'bg-rose-50 text-rose-700 ring-rose-200',
  medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  low: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function StatusBadge({ status }) {
  const key = String(status || '').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 ring-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style}`}>
      {status || 'N/A'}
    </span>
  );
}
