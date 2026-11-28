import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal, Star, Radio, Flame } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch, { formatInventoryDuration, formatInventoryTime } from '../../shared/hooks/useInventorySearch';
import InventoryReviews from '../../shared/components/InventoryReviews';

export function RoadwaysResultsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { draft, setDraft } = useBookingDraftStore();
  const { items, loading, error } = useInventorySearch('ROADWAYS');

  const from = params.get('from') || draft?.roadSearch?.from || '';
  const to = params.get('to') || draft?.roadSearch?.to || '';

  const [typeFilter, setTypeFilter] = useState('All');

  const buses = items.map((item) => {
    const details = item.modeDetails || {};
    return {
      id: item.id,
      backendId: item.id,
      title: item.title,
      operator: item.operatorName,
      type: details.vehicleType || '',
      from: item.origin || '',
      to: item.destination || '',
      dep: formatInventoryTime(item.departureTime),
      arr: formatInventoryTime(item.arrivalTime),
      dur: formatInventoryDuration(item.departureTime, item.arrivalTime),
      rating: details.rating,
      price: Number(item.effectivePrice ?? item.basePrice),
      seatsLeft: item.availableUnits,
      liveTrack: details.liveTrack === true,
    };
  });

  const filtered = useMemo(() => {
    return buses.filter((bus) => {
      if (from && !bus.from.toLowerCase().includes(from.toLowerCase())) return false;
      if (to && !bus.to.toLowerCase().includes(to.toLowerCase())) return false;
      return typeFilter === 'All' || bus.type === typeFilter;
    });
  }, [buses, from, to, typeFilter]);
  const vehicleTypes = [...new Set(items.map((item) => item.modeDetails?.vehicleType).filter(Boolean))];

  const selectBus = (bus) => {
    setDraft({ ...draft, mode: 'ROADWAY', selectedBus: { ...bus, from, to } });
    navigate('/roadways/booking');
  };

  return (
    <div data-mode="roadways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <div>
          <button onClick={() => navigate('/roadways')} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 mb-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Modify Search
          </button>
          <h1 className="font-['Sora'] text-3xl font-bold">
            {from || 'All origins'} → {to || 'All destinations'} <span className="text-amber-600 text-lg font-semibold">({filtered.length} coaches)</span>
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-3">
            <div className="vc-card p-5 rounded-2xl space-y-5 sticky top-24">
              <h2 className="font-['Sora'] font-bold text-sm flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-amber-600" /> Filters
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {['All', ...vehicleTypes].map((t) => (
                  <button key={t} onClick={() => setTypeFilter(t)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${typeFilter === t ? 'mode-btn' : 'bg-white border border-slate-200 text-slate-600'}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <div className="lg:col-span-9 space-y-4">
            {error && <p role="alert" className="text-sm text-red-700">Road inventory could not be loaded: {error}</p>}
            {loading && <p className="text-sm text-slate-500">Loading live inventory...</p>}
            {filtered.map((b) => (
              <div key={b.id} className="vc-card p-6 rounded-2xl flex flex-wrap items-center justify-between gap-6">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-['Sora'] font-bold text-lg text-slate-900">{b.operator}</h3>
                    {b.rating && <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center gap-0.5">
                      <Star className="w-3 h-3 fill-current" /> {b.rating}
                    </span>}
                  </div>
                  <p className="text-xs text-slate-500">{b.type}</p>
                  {b.liveTrack && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                      <Radio className="w-3 h-3" /> Live GPS Tracking
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-5 text-center">
                  <div><p className="font-['Space_Grotesk'] text-xl font-bold">{b.dep}</p><p className="text-[11px] text-slate-500">{b.from}</p></div>
                  <span className="text-xs px-3 py-1 rounded-full bg-slate-100 text-slate-600 font-medium">{b.dur}</span>
                  <div><p className="font-['Space_Grotesk'] text-xl font-bold">{b.arr}</p><p className="text-[11px] text-slate-500">{b.to}</p></div>
                </div>

                <div className="text-right space-y-1.5">
                  {b.seatsLeft <= 7 && (
                    <p className="text-[11px] font-bold text-rose-600 flex items-center justify-end gap-1">
                      <Flame className="w-3 h-3" /> {b.seatsLeft} berths left
                    </p>
                  )}
                  <p className="font-['Space_Grotesk'] text-2xl font-bold text-slate-900">₹{b.price}</p>
                  <button onClick={() => selectBus(b)} className="px-5 py-2.5 rounded-xl mode-btn font-bold text-xs">
                    Select Berth →
                  </button>
                </div>
                <InventoryReviews inventoryId={b.id} />
              </div>
            ))}
            {!loading && !error && filtered.length === 0 && (
              <p className="text-sm text-slate-500">No coaches are available for the selected filters.</p>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default RoadwaysResultsPage;