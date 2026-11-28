import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, XCircle, RotateCcw, Clock } from 'lucide-react';
import KpiCard from '../portal/components/KpiCard';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

const duration = (events) => {
  if (!events?.length) return '—';
  const first = Date.parse(events[0].createdAt);
  const last = Date.parse(events[events.length - 1].createdAt);
  return Number.isFinite(first) && Number.isFinite(last) ? `${((last - first) / 1000).toFixed(2)}s` : '—';
};

const hasFailure = (booking) => booking.sagaTrail?.some((event) => ['FAILED', 'COMPENSATED'].includes(event.eventStatus))
  || ['FAILED', 'CANCELLED', 'COMPENSATED'].includes(String(booking.status).toUpperCase());

export default function SagaMonitorPage() {
  const [bookings, setBookings] = useState([]);
  const [onlyFailed, setOnlyFailed] = useState(false);
  const [activeId, setActiveId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/bookings/admin')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Booking service returned an invalid response.');
        setBookings(data);
        setActiveId(data[0]?.id || null);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const list = useMemo(() => (onlyFailed ? bookings.filter(hasFailure) : bookings), [bookings, onlyFailed]);
  const activeSaga = list.find((booking) => booking.id === activeId) || list[0] || null;
  const metrics = useMemo(() => {
    const completed = bookings.filter((booking) => booking.sagaTrail?.length);
    const successful = completed.filter((booking) => !hasFailure(booking)).length;
    const durations = completed.map((booking) => {
      const events = booking.sagaTrail;
      if (!events?.length) return null;
      const elapsed = Date.parse(events[events.length - 1].createdAt) - Date.parse(events[0].createdAt);
      return Number.isFinite(elapsed) ? elapsed : null;
    }).filter((value) => value !== null);
    const average = durations.length ? `${(durations.reduce((sum, value) => sum + value, 0) / durations.length / 1000).toFixed(2)}s` : '—';
    const rollbackCount = completed.filter((booking) => booking.sagaTrail.some((event) => event.eventStatus === 'COMPENSATED')).length;
    return {
      successRate: completed.length ? `${((successful / completed.length) * 100).toFixed(1)}%` : '—',
      average,
      rollbackCount,
    };
  }, [bookings]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Orchestrated Saga Monitor</h1>
          <p className="text-xs text-slate-400">Distributed transaction events recorded for real bookings</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300">
          <input type="checkbox" checked={onlyFailed} onChange={(event) => setOnlyFailed(event.target.checked)} className="accent-red-500" />
          Only Failed / Compensated
        </label>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard title="Saga Success Rate" value={metrics.successRate} />
        <KpiCard title="Avg Saga Time" value={metrics.average} icon={Clock} />
        <KpiCard title="Compensated Bookings" value={String(metrics.rollbackCount)} alert icon={RotateCcw} />
      </div>

      {loading ? <p role="status" className="text-sm text-slate-400">Loading saga events…</p> : list.length ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-4">
            {list.map((booking) => (
              <button key={booking.id} onClick={() => setActiveId(booking.id)} className={`w-full rounded-xl border p-4 text-left transition duration-200 ${activeSaga?.id === booking.id ? 'border-[#10B981] bg-emerald-500/10' : 'border-white/[0.07] bg-white/[0.03]'}`}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-['Space_Grotesk'] text-sm font-bold text-white">{booking.bookingReference || booking.id}</span>
                  <StatusPill status={booking.status} />
                </div>
                <p className="text-xs text-slate-400">Duration {duration(booking.sagaTrail)}</p>
              </button>
            ))}
          </div>
          {activeSaga && (
            <section className="space-y-5 rounded-xl border border-white/[0.07] bg-white/[0.03] p-6 lg:col-span-8">
              <header className="flex items-center justify-between border-b border-white/[0.07] pb-4">
                <div>
                  <h2 className="font-['Space_Grotesk'] text-lg font-bold text-white">{activeSaga.bookingReference || activeSaga.id}</h2>
                  <p className="text-xs text-slate-400">Recorded booking saga events</p>
                </div>
                <StatusPill status={activeSaga.status} />
              </header>
              <div className="space-y-4">
                {(activeSaga.sagaTrail || []).map((event, index) => {
                  const failed = event.eventStatus === 'FAILED';
                  const compensated = event.eventStatus === 'COMPENSATED';
                  return (
                    <div key={`${event.stepName}-${event.createdAt}-${index}`} className="flex items-start gap-3.5">
                      {failed ? <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" /> : compensated ? <RotateCcw className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />}
                      <div className={`flex-1 rounded-lg border p-3.5 ${failed ? 'border-red-500/30 bg-red-500/10' : compensated ? 'border-amber-500/30 bg-amber-500/10' : 'border-white/[0.06] bg-white/[0.02]'}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-white">{event.stepName}</p>
                          <span className="font-['Space_Grotesk'] text-xs text-slate-400">{event.eventStatus} · {event.createdAt ? new Date(event.createdAt).toLocaleString() : '—'}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {!activeSaga.sagaTrail?.length && <p className="text-sm text-slate-400">No saga events are recorded for this booking.</p>}
              </div>
            </section>
          )}
        </div>
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-slate-400">{onlyFailed ? 'No failed or compensated sagas.' : 'No booking saga data returned by the service.'}</p>}
    </div>
  );
}
