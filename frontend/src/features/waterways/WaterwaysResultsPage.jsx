import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal, Star, Anchor, Flame } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch, { formatInventoryDuration, formatInventoryTime } from '../../shared/hooks/useInventorySearch';
import InventoryReviews from '../../shared/components/InventoryReviews';

export function WaterwaysResultsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { draft, setDraft } = useBookingDraftStore();
  const { items, loading, error } = useInventorySearch('WATERWAYS');

  const from = params.get('from') || draft?.waterSearch?.from || '';
  const to = params.get('to') || draft?.waterSearch?.to || '';

  const [typeFilter, setTypeFilter] = useState('All');

  const voyages = items.map((item) => {
    const details = item.modeDetails || {};
    return {
      id: item.id,
      backendId: item.id,
      title: item.title,
      name: item.operatorName,
      type: details.vesselType || '',
      from: item.origin || '',
      to: item.destination || '',
      dur: formatInventoryDuration(item.departureTime, item.arrivalTime),
      dep: formatInventoryTime(item.departureTime),
      rating: details.rating,
      price: Number(item.effectivePrice ?? item.basePrice),
      cabinsLeft: item.availableUnits,
      perks: Array.isArray(details.perks) ? details.perks : [],
      image: details.imageUrl || '',
    };
  });

  const filtered = useMemo(() => {
    return voyages.filter((voyage) => {
      if (from && !voyage.from.toLowerCase().includes(from.toLowerCase())) return false;
      if (to && !voyage.to.toLowerCase().includes(to.toLowerCase())) return false;
      return typeFilter === 'All' || voyage.type === typeFilter;
    });
  }, [voyages, from, to, typeFilter]);
  const vesselTypes = [...new Set(items.map((item) => item.modeDetails?.vesselType).filter(Boolean))];

  const selectVoyage = (voyage) => {
    setDraft({ ...draft, mode: 'WATERWAY', selectedVoyage: { ...voyage, from, to } });
    navigate('/waterways/booking');
  };

  return (
    <div data-mode="waterways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <div>
          <button onClick={() => navigate('/waterways')} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 mb-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Modify Search
          </button>
          <h1 className="font-['Sora'] text-3xl font-bold">
            {from || 'All origins'} → {to || 'All destinations'} <span className="text-cyan-600 text-lg font-semibold">({filtered.length} sailings)</span>
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-3">
            <div className="vc-card p-5 rounded-2xl space-y-5 sticky top-24">
              <h2 className="font-['Sora'] font-bold text-sm flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-cyan-600" /> Filters
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {['All', ...vesselTypes].map((t) => (
                  <button key={t} onClick={() => setTypeFilter(t)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${typeFilter === t ? 'mode-btn' : 'bg-white border border-slate-200 text-slate-600'}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <div className="lg:col-span-9 space-y-4">
            {error && <p role="alert" className="text-sm text-red-700">Waterway inventory could not be loaded: {error}</p>}
            {loading && <p className="text-sm text-slate-500">Loading live inventory...</p>}
            {filtered.map((v) => (
              <div key={v.id} className="vc-card rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <div className="h-48 bg-gradient-to-br from-cyan-100 to-slate-100 md:col-span-4 md:h-auto">
                  {v.image && <img src={v.image} alt={v.name} className="h-full w-full object-cover" />}
                </div>
                <div className="md:col-span-8 p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-cyan-100 text-cyan-800 text-[11px] font-bold">{v.type}</span>
                      <h3 className="font-['Sora'] text-xl font-bold text-slate-900 mt-1.5">{v.title}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                        <Anchor className="w-3.5 h-3.5 text-cyan-600" /> {v.from} → {v.to} • Departs {v.dep} • {v.dur}
                      </p>
                    </div>
                    {v.rating && <span className="h-fit px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                      <Star className="w-3 h-3 fill-current" /> {v.rating}
                    </span>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {v.perks.map((p) => (
                      <span key={p} className="px-2.5 py-1 rounded-lg bg-white/85 border border-slate-200 text-[11px] font-medium text-slate-700">{p}</span>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-4 pt-3 border-t border-slate-200/70">
                    <div>
                      {v.cabinsLeft <= 5 && (
                        <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                          <Flame className="w-3 h-3" /> Only {v.cabinsLeft} cabins left
                        </p>
                      )}
                      <p className="font-['Space_Grotesk'] text-2xl font-bold text-slate-900">
                        ₹{v.price.toLocaleString('en-IN')} <span className="text-xs font-normal text-slate-500">/ guest</span>
                      </p>
                    </div>
                    <button onClick={() => selectVoyage(v)} className="px-5 py-2.5 rounded-xl mode-btn font-bold text-xs">
                      Choose Cabin →
                    </button>
                  </div>
                  <InventoryReviews inventoryId={v.id} />
                </div>
              </div>
            ))}
            {!loading && !error && filtered.length === 0 && (
              <p className="text-sm text-slate-500">No sailings are available for the selected filters.</p>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default WaterwaysResultsPage;