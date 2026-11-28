import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function KpiCard({
  title,
  value,
  subtext,
  trend,
  trendUp = true,
  icon: Icon,
  variant = 'admin', // 'admin' | 'superadmin'
  alert = false,
  onClick,
}) {
  const accentColor = variant === 'superadmin' ? '#E11D48' : '#059669';

  return (
    <div
      onClick={onClick}
      style={{ borderTop: `3px solid ${alert ? '#E11D48' : accentColor}` }}
      className={`portal-glass rounded-2xl transition-all duration-200 p-5 ${
        alert
          ? 'border-rose-200 shadow-[0_8px_24px_rgba(225,29,72,0.08)]'
          : ''
      } ${onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{title}</p>
          <p
            className={`font-['Space_Grotesk'] font-bold mt-2 tracking-tight text-slate-900 ${
              variant === 'superadmin' ? 'text-3xl' : 'text-2xl'
            }`}
          >
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center ${
              alert
                ? 'bg-rose-50 text-rose-600'
                : variant === 'superadmin'
                ? 'bg-rose-50 text-rose-600'
                : 'bg-emerald-50 text-emerald-700'
            }`}
          >
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      {(trend || subtext) && (
        <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-200 text-xs">
          {trend ? (
            <span className={`inline-flex items-center gap-0.5 font-semibold ${trendUp ? 'text-emerald-700' : 'text-rose-600'}`}>
              {trendUp ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              {trend}
            </span>
          ) : (
            <span />
          )}
          {subtext && <span className="text-slate-500 truncate">{subtext}</span>}
        </div>
      )}
    </div>
  );
}