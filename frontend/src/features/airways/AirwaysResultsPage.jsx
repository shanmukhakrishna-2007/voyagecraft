import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plane, SlidersHorizontal, ArrowLeft, CheckCircle2, Flame } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch, { formatInventoryDuration, formatInventoryTime } from '../../shared/hooks/useInventorySearch';
import InventoryReviews from '../../shared/components/InventoryReviews';

export function AirwaysResultsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { setDraft, draft } = useBookingDraftStore();
  const { items, loading, error } = useInventorySearch('AIRWAYS');

  const from = params.get('from') || draft?.airSearch?.from || '';
  const to = params.get('to') || draft?.airSearch?.to || '';

  const [maxPrice, setMaxPrice] = useState(8000);
  const [nonStopOnly, setNonStopOnly] = useState(false);
  const [refundableOnly, setRefundableOnly] = useState(false);
  const [sortBy, setSortBy] = useState('cheapest');

  const flights = items.map((item) => {
    const details = item.modeDetails || {};
    return {
      id: item.id,
      backendId: item.id,
      title: item.title,
      airline: item.operatorName,
      from: item.origin || '',
      to: item.destination || '',
      dep: formatInventoryTime(item.departureTime),
      arr: formatInventoryTime(item.arrivalTime),
      dur: formatInventoryDuration(item.departureTime, item.arrivalTime),
      stops: details.stops === 0 || details.stops === 'Non-stop'
        ? 'Non-stop'
        : details.stops ? `${details.stops} stops` : 'Route details unavailable',
      price: Number(item.effectivePrice ?? item.basePrice),
      seatsLeft: item.availableUnits,
      refundable: details.refundable === true,
      meal: details.meal === true,
      inventoryType: item.inventoryType,
    };
  });

  const filtered = useMemo(() => {
    return flights.filter((f) => {
      if (from && !f.from.toLowerCase().includes(from.toLowerCase())) return false;
      if (to && !f.to.toLowerCase().includes(to.toLowerCase())) return false;
      if (f.price > maxPrice) return false;
      if (nonStopOnly && f.stops !== 'Non-stop') return false;
      if (refundableOnly && !f.refundable) return false;
      return true;
    }).sort((a, b) => (sortBy === 'cheapest' ? a.price - b.price : a.dep.localeCompare(b.dep)));
  }, [flights, from, to, maxPrice, nonStopOnly, refundableOnly, sortBy]);

  const selectFlight = (flight) => {
    setDraft({ ...draft, mode: 'AIRWAY', selectedFlight: { ...flight, from, to } });
    navigate(`/airways/details/${flight.id}`);
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button onClick={() => navigate('/airways')} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 mb-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Modify Search
            </button>
            <h1 className="font-['Sora'] text-3xl font-bold text-slate-900">
              {from || 'All origins'} → {to || 'All destinations'} <span className="text-sky-600 text-lg font-semibold">({filtered.length} flights)</span>
            </h1>
          </div>

          <div className="flex gap-2">
            {['cheapest', 'earliest'].map((s) => (
              <button
                key={s}
                onClick={() => setSortBy(s)}
                className={`px-4 py-2 rounded-full text-xs font-semibold capitalize ${
                  sortBy === s ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                Sort: {s}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Filters */}
          <aside className="lg:col-span-3">
            <div className="vc-card p-5 rounded-2xl space-y-5 sticky top-24">
              <h2 className="font-['Sora'] font-bold text-sm flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-sky-600" /> Filters
              </h2>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-600">Max Fare</span>
                  <span className="font-['Space_Grotesk'] font-bold text-sky-700">₹{maxPrice.toLocaleString('en-IN')}</span>
                </div>
                <input type="range" min={3500} max={10000} step={250} value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="w-full accent-sky-600" />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={nonStopOnly} onChange={(e) => setNonStopOnly(e.target.checked)} className="accent-sky-600" />
                Non-stop flights only
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" checked={refundableOnly} onChange={(e) => setRefundableOnly(e.target.checked)} className="accent-sky-600" />
                Refundable fares only
              </label>
            </div>
          </aside>

          {/* Flight Cards */}
          <div className="lg:col-span-9 space-y-4">
            {error && <p role="alert" className="text-sm text-red-700">Flights could not be loaded: {error}</p>}
            {loading && <p className="text-sm text-slate-500">Loading live inventory...</p>}
            {filtered.map((f) => (
              <div key={f.id} className="vc-card p-5 sm:p-6 rounded-2xl flex flex-wrap items-center justify-between gap-6 hover:-translate-y-0.5 transition">
                <div className="min-w-[130px]">
                  <p className="font-['Sora'] font-bold text-base text-slate-900">{f.airline}</p>
                  <p className="text-xs text-slate-500">{f.title}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {f.refundable && <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Refundable</span>}
                    {f.meal && <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-semibold">Free Meal</span>}
                  </div>
                </div>

                <div className="flex items-center gap-6 flex-1 justify-center">
                  <div className="text-center">
                    <p className="font-['Space_Grotesk'] text-xl font-bold">{f.dep}</p>
                    <p className="text-xs text-slate-500">{f.from}</p>
                  </div>
                  <div className="text-center min-w-[110px]">
                    <p className="text-[11px] text-slate-500">{f.dur}</p>
                    <div className="flex items-center gap-1.5 my-1">
                      <div className="h-[1px] flex-1 bg-slate-300 border-dashed" />
                      <Plane className="w-3.5 h-3.5 text-sky-600" />
                      <div className="h-[1px] flex-1 bg-slate-300" />
                    </div>
                    <p className="text-[11px] font-semibold text-emerald-700">{f.stops}</p>
                  </div>
                  <div className="text-center">
                    <p className="font-['Space_Grotesk'] text-xl font-bold">{f.arr}</p>
                    <p className="text-xs text-slate-500">{f.to}</p>
                  </div>
                </div>

                <div className="text-right space-y-1.5">
                  {f.seatsLeft <= 6 && (
                    <p className="text-[11px] font-bold text-rose-600 flex items-center justify-end gap-1">
                      <Flame className="w-3 h-3" /> Only {f.seatsLeft} seats left
                    </p>
                  )}
                  <p className="font-['Space_Grotesk'] text-2xl font-bold text-slate-900">₹{f.price.toLocaleString('en-IN')}</p>
                  <button onClick={() => selectFlight(f)} className="px-5 py-2.5 rounded-xl mode-btn font-bold text-xs">
                    Select Flight →
                  </button>
                </div>
                <InventoryReviews inventoryId={f.id} />
              </div>
            ))}
            {!loading && !error && filtered.length === 0 && (
              <p className="text-sm text-slate-500">No flights are available for the selected filters.</p>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default AirwaysResultsPage;