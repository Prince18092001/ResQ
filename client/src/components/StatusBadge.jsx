import React from 'react';

const STATUS_STYLES = {
  Reported: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  'AI Dispatched': 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  'En Route': 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  'On Scene': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  Resolved: 'bg-slate-600/25 text-slate-300 border-slate-500/30',
  'Halted by Admin': 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  'AI Rejected': 'bg-red-500/20 text-red-300 border-red-500/40',
  Low: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  Moderate: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  High: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  Critical: 'bg-red-500/25 text-red-300 border-red-500/50',
  AI_APPROVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  FLAGGED_REVIEW: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  AI_REJECTED: 'bg-red-500/20 text-red-300 border-red-500/40',
  Available: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Dispatched: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Active: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  Full: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  Maintenance: 'bg-slate-600/30 text-slate-400 border-slate-600/40',
  Offline: 'bg-slate-600/30 text-slate-400 border-slate-600/40',
};

export default function StatusBadge({ value, className = '' }) {
  const style = STATUS_STYLES[value] || 'bg-slate-700/40 text-slate-300 border-slate-600';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border tracking-wide ${style} ${className}`}
    >
      {value?.replaceAll('_', ' ')}
    </span>
  );
}
