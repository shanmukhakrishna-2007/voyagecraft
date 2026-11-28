import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal, Sparkles, Utensils } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch, { formatInventoryDuration, formatInventoryTime } from '../../shared/hooks/useInventorySearch';
import InventoryReviews from '../../shared/components/InventoryReviews';

export function RailwaysResultsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { draft, setDraft } = useBookingDraftStore();
  const { items, loading, error } = useInventorySearch('RAILWAYS');

  const from = params.get('from') || draft?.railSearch?.from || '';
  const to = params.get('to') || draft?.railSearch?.to || '';

  const [typeFilter, setTypeFilter] = useState('All');
  const [pantryOnly, setPantryOnly] = useState(false);

  const trains = items.map((item) => {
    const details = item.modeDetails || {};
    return {
      id: item.id,
      backendId: item.id,
      no: item.title,
      name: item.operatorName,
      type: details.trainType || '',
      from: item.origin || '',
      to: item.destination || '',
      dep: formatInventoryTime(item.departureTime),
      arr: formatInventoryTime(item.arrivalTime),
      dur: formatInventoryDuration(item.departureTime, item.arrivalTime),
      pantry: details.pantry === true,
      days: Array.isArray(details.runningDays) ? details.runningDays : [],
      classes: [{
        code: details.coachClass || details.className || 'CC',
        price: Number(item.effectivePrice ?? item.basePrice),
        status: `${item.availableUnits} available`,
        tone: 'emerald',
      }],
    };
  });

  const filtered = useMemo(() => {
    return trains.filter((t) => {
      if (from && !t.from.toLowerCase().includes(from.toLowerCase())) return false;
      if (to && !t.to.toLowerCase().includes(to.toLowerCase())) return false;
      if (typeFilter !== 'All' && t.type !== typeFilter) return false;
      if (pantryOnly && !t.pantry) return false;
      return true;
    });
  }, [trains, from, to, typeFilter, pantryOnly]);
  const trainTypes = [...new Set(items.map((item) => item.modeDetails?.trainType).filter(Boolean))];

  const handleSelectClass = (train, cls) => {
    setDraft({
      ...draft,
      mode: 'RAILWAY',
      selectedTrain: { ...train, from, to },
      selectedClass: cls,
    });
    navigate('/railways/booking');
  };

  return (
    <div data-mode="railways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button onClick={() => navigate('/railways')} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 mb-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Modify Search
            </button>
            <h1 className="font-['Sora'] text-3xl font-bold">
              {from || 'All origins'} → {to || 'All destinations'} <span className="text-emerald-600 text-lg font-semibold">({filtered.length} trains)</span>
            </h1>
          </div>
          <button onClick={() => navigate('/railways/pnr')} className="px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700">
            PNR Status
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Filters */}
          <aside className="lg:col-span-3">
            <div className="vc-card p-5 rounded-2xl space-y-5 sticky top-24">
              <h2 className="font-['Sora'] font-bold text-sm flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-600" /> Train Filters
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {['All', ...trainTypes].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      typeFilter === t ? 'mode-btn' : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={pantryOnly} onChange={(e) => setPantryOnly(e.target.checked)} className="accent-emerald-600" />
                Pantry Car Available
              </label>
            </div>
          </aside>

          {/* Train Cards */}
          <div className="lg:col-span-9 space-y-4">
            {error && <p role="alert" className="text-sm text-red-700">Rail inventory could not be loaded: {error}</p>}
            {loading && <p className="text-sm text-slate-500">Loading live inventory...</p>}
            {filtered.map((train) => (
              <div key={train.no} className="vc-card p-6 rounded-2xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                        {train.no}
                      </span>
                      <h3 className="font-['Sora'] text-lg font-bold text-slate-900">{train.name}</h3>
                    </div>
                    <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-500">
                      {train.days.length > 0 && <span>Runs: {train.days.join(' ')}</span>}
                      {train.pantry && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          • <Utensils className="w-3 h-3" /> Pantry
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-5 text-center">
                    <div>
                      <p className="font-['Space_Grotesk'] text-xl font-bold">{train.dep}</p>
                      <p className="text-[11px] text-slate-500">{train.from}</p>
                    </div>
                    <span className="text-xs text-slate-400 font-medium px-3 py-1 rounded-full bg-slate-100">
                      {train.dur}
                    </span>
                    <div>
                      <p className="font-['Space_Grotesk'] text-xl font-bold">{train.arr}</p>
                      <p className="text-[11px] text-slate-500">{train.to}</p>
                    </div>
                  </div>
                </div>

                {/* Clickable Class Availability Boxes */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-200/70">
                  {train.classes.map((cls) => (
                    <button
                      key={cls.code}
                      onClick={() => handleSelectClass(train, cls)}
                      className="p-3.5 rounded-2xl bg-white/90 border border-slate-200 hover:border-emerald-500 hover:shadow-md transition text-left space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-['Sora'] font-bold text-sm">{cls.code}</span>
                        <span className="font-['Space_Grotesk'] font-bold text-base text-slate-900">₹{cls.price}</span>
                      </div>
                      <p
                        className={`text-xs font-bold ${
                          cls.tone === 'emerald'
                            ? 'text-emerald-600'
                            : cls.tone === 'amber'
                            ? 'text-amber-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {cls.status}
                      </p>
                      {cls.prob && <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-emerald-600" /> {cls.prob}
                      </p>}
                    </button>
                  ))}
                </div>
                <InventoryReviews inventoryId={train.id} />
              </div>
            ))}
            {!loading && !error && filtered.length === 0 && (
              <p className="text-sm text-slate-500">No trains are available for the selected filters.</p>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default RailwaysResultsPage;