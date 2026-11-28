const STYLES = {
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  APPROVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  PROCESSING: 'bg-amber-50 text-amber-700 border-amber-200',
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  RESOLVED: 'bg-sky-50 text-sky-700 border-sky-200',
  REFUNDED: 'bg-sky-50 text-sky-700 border-sky-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  BANNED: 'bg-rose-50 text-rose-700 border-rose-200',
  COMPENSATED: 'bg-rose-50 text-rose-700 border-rose-200',
};

export default function StatusPill({ status = 'PENDING', label }) {
  const key = String(status).toUpperCase().replace(/\s+/g, '_');
  const cls = STYLES[key] || 'bg-slate-100 text-slate-600 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cls}`}>
      {label || status}
    </span>
  );
}