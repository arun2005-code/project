import React from 'react';

const COLOR_MAP = {
  blue: {
    bg: 'bg-gradient-to-br from-brand-50 to-indigo-50',
    icon: 'text-brand-700',
    border: 'border-brand-200/70',
    accent: 'from-brand-600 to-indigo-500',
  },
  emerald: {
    bg: 'bg-gradient-to-br from-emerald-50 to-teal-50',
    icon: 'text-emerald-700',
    border: 'border-emerald-200/70',
    accent: 'from-emerald-500 to-teal-500',
  },
  rose: {
    bg: 'bg-gradient-to-br from-rose-50 to-pink-50',
    icon: 'text-rose-700',
    border: 'border-rose-200/70',
    accent: 'from-rose-500 to-pink-500',
  },
  amber: {
    bg: 'bg-gradient-to-br from-amber-50 to-orange-50',
    icon: 'text-amber-700',
    border: 'border-amber-200/70',
    accent: 'from-amber-500 to-orange-500',
  },
  indigo: {
    bg: 'bg-gradient-to-br from-indigo-50 to-violet-50',
    icon: 'text-indigo-700',
    border: 'border-indigo-200/70',
    accent: 'from-indigo-500 to-violet-500',
  },
  cyan: {
    bg: 'bg-gradient-to-br from-cyan-50 to-sky-50',
    icon: 'text-cyan-700',
    border: 'border-cyan-200/70',
    accent: 'from-cyan-500 to-sky-500',
  },
  slate: {
    bg: 'bg-gradient-to-br from-slate-100 to-slate-50',
    icon: 'text-slate-700',
    border: 'border-slate-200',
    accent: 'from-slate-500 to-slate-400',
  },
};

export function SummaryCard({ title, value, subtitle, icon: Icon, color = 'blue', onClick }) {
  const palette = COLOR_MAP[color] || COLOR_MAP.blue;
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`card relative overflow-hidden w-full p-5 text-left transition-all ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-card-hover' : ''
      }`}
    >
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${palette.accent}`} />
      <div className="flex items-start justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs font-medium text-slate-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-sm ${palette.bg} ${palette.border}`}>
            <Icon className={`h-5 w-5 ${palette.icon}`} />
          </div>
        )}
      </div>
    </Wrapper>
  );
}
