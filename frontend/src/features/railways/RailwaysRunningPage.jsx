import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Radio, Clock, MapPin } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useInventorySearch, { formatInventoryTime } from '../../shared/hooks/useInventorySearch';

export function RailwaysRunningPage() {
  const navigate = useNavigate();
  const { items, loading, error } = useInventorySearch('RAILWAYS');
  const [query, setQuery] = useState('');
  const results = useMemo(() => items.filter((item) => {
    const details = item.modeDetails || {};
    const text = `${item.title || ''} ${item.operatorName || ''} ${details.trainNumber || ''}`.toLowerCase();
    return !query || text.includes(query.toLowerCase());
  }), [items, query]);

  return (
    <div data-mode="railways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-6 px-4 pb-20 pt-28 sm:px-6">
        <button onClick={() => navigate('/railways')} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to Railways
        </button>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-['Sora'] text-3xl font-bold">Train Schedule Lookup</h1>
            <p className="mt-1 text-xs text-slate-500">Schedules and inventory are retrieved from the railway inventory service.</p>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1.5 text-xs font-bold text-amber-800">
            <Radio className="h-3.5 w-3.5" /> Live running telemetry unavailable
          </span>
        </div>
        <div className="vc-card rounded-2xl p-4">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter by train name or number" className="w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-2.5 text-sm font-bold" />
        </div>
        {error && <p role="alert" className="text-sm text-red-700">Rail inventory could not be loaded: {error}</p>}
        {loading && <p role="status" className="text-sm text-slate-500">Loading railway inventory…</p>}
        <section className="vc-card space-y-3 rounded-3xl p-6">
          {results.map((item) => (
            <article key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/80 p-4">
              <div>
                <h2 className="font-['Sora'] text-sm font-bold text-slate-900">{item.title}</h2>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3.5 w-3.5 text-emerald-600" />{item.origin || 'Origin unavailable'} → {item.destination || 'Destination unavailable'}</p>
              </div>
              <div className="flex gap-4 text-xs">
                <span><Clock className="mr-1 inline h-3.5 w-3.5 text-slate-400" />Departure {formatInventoryTime(item.departureTime)}</span>
                <span>Availability {item.availableUnits}</span>
              </div>
            </article>
          ))}
          {!loading && !error && results.length === 0 && <p className="text-sm text-slate-500">No matching railway inventory records.</p>}
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default RailwaysRunningPage;
