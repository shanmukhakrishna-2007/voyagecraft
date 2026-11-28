import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapPin, Star, Heart, SlidersHorizontal, CheckCircle2, ArrowLeft } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useWishlistStore from '../../shared/store/wishlistStore';
import { calcNights } from './staysData';
import useInventorySearch from '../../shared/hooks/useInventorySearch';
import InventoryReviews from '../../shared/components/InventoryReviews';

export function StaysResultsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { items: wishlist, toggleWishlist } = useWishlistStore();
  const { items, loading, error } = useInventorySearch('STAYS');

  const cityQuery = params.get('city') || '';
  const checkIn = params.get('checkIn') || '';
  const checkOut = params.get('checkOut') || '';
  const nights = calcNights(checkIn, checkOut);

  const [maxPrice, setMaxPrice] = useState(15000);
  const [selectedType, setSelectedType] = useState(params.get('type') || 'All');
  const [sortBy, setSortBy] = useState('recommended');

  const stays = items.map((item) => {
    const details = item.modeDetails || {};
    return {
      id: item.id,
      backendId: item.id,
      name: item.title,
      city: item.destination,
      locality: item.origin || item.destination,
      type: details.propertyType || 'Other',
      stars: Number(details.stars || 0),
      rating: details.rating,
      effectivePrice: Number(item.effectivePrice ?? item.basePrice),
      roomsLeft: item.availableUnits,
      freeCancellation: details.freeCancellation === true,
      images: Array.isArray(details.images) ? details.images : [],
    };
  });

  const filtered = useMemo(() => {
    return stays.filter((s) => {
      if (cityQuery && !String(s.city || '').toLowerCase().includes(cityQuery.toLowerCase())) return false;
      if (selectedType !== 'All' && s.type !== selectedType) return false;
      if (s.effectivePrice > maxPrice) return false;
      return true;
    }).sort((a, b) => (sortBy === 'price-asc' ? a.effectivePrice - b.effectivePrice : sortBy === 'rating' ? b.rating - a.rating : 0));
  }, [stays, cityQuery, selectedType, maxPrice, sortBy]);
  const propertyTypes = [...new Set(items.map((item) => item.modeDetails?.propertyType).filter(Boolean))];

  const isSaved = (id) => wishlist.some((w) => String(w.id) === String(id));

  return (
    <div data-mode="stays" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button onClick={() => navigate('/stays')} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1 mb-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Modify Search
            </button>
            <h1 className="font-['Sora'] text-3xl font-bold">
              Stays in <span className="text-rose-600">{cityQuery || 'All Destinations'}</span>
            </h1>
          </div>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700">
            <option value="recommended">Sort: Recommended</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-3">
            <div className="vc-card p-5 rounded-2xl space-y-5 sticky top-24">
              <h2 className="font-['Sora'] font-bold text-sm flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-rose-600" /> Filters
              </h2>
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-600">Max / Night</span>
                  <span className="font-['Space_Grotesk'] font-bold text-rose-700">₹{maxPrice.toLocaleString('en-IN')}</span>
                </div>
                <input type="range" min={1000} max={15000} step={500} value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))} className="w-full accent-rose-600" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['All', ...propertyTypes].map((t) => (
                  <button key={t} onClick={() => setSelectedType(t)} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${selectedType === t ? 'mode-btn' : 'bg-white border border-slate-200 text-slate-600'}`}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <div className="lg:col-span-9 space-y-4">
            {error && <p role="alert" className="text-sm text-red-700">Stay inventory could not be loaded: {error}</p>}
            {loading && <p className="text-sm text-slate-500">Loading live inventory...</p>}
            {filtered.map((stay) => (
              <div key={stay.id} className="vc-card rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12">
                <div className="relative h-52 bg-gradient-to-br from-rose-100 to-slate-100 md:col-span-4 md:h-auto">
                  {stay.images.length > 0 && <img src={stay.images[0]} alt={stay.name} className="h-full w-full object-cover" />}
                  <button
                    onClick={() => toggleWishlist({ id: stay.id, title: stay.name, mode: 'ACCOMMODATION', price: stay.effectivePrice, city: stay.city })}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 shadow flex items-center justify-center"
                  >
                    <Heart className={`w-4 h-4 ${isSaved(stay.id) ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`} />
                  </button>
                </div>

                <div className="md:col-span-8 p-5 flex flex-col justify-between gap-4">
                  <div className="flex justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1 text-amber-500 text-xs">
                        {Array.from({ length: stay.stars }).map((_, i) => <Star key={i} className="w-3 h-3 fill-current" />)}
                        <span className="text-slate-500 ml-1">{stay.type}</span>
                      </div>
                      <h3 className="font-['Sora'] text-xl font-bold text-slate-900 mt-0.5">{stay.name}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5"><MapPin className="w-3.5 h-3.5 text-rose-600" /> {stay.locality}</p>
                    </div>
                    {stay.rating && (
                      <span className="h-fit px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                        ★ {stay.rating}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    {stay.freeCancellation && (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Free Cancellation</span>
                    )}
                    <span className="text-amber-700 font-semibold">• Only {stay.roomsLeft} rooms left</span>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-4 pt-3 border-t border-slate-200/70">
                    <div>
                      <p className="font-['Space_Grotesk'] text-2xl font-bold text-slate-900">
                        ₹{stay.effectivePrice.toLocaleString('en-IN')} <span className="text-xs font-normal text-slate-500">/ night</span>
                      </p>
                      <p className="text-[11px] text-slate-500">{nights} nights: ₹{(stay.effectivePrice * nights).toLocaleString('en-IN')}</p>
                    </div>
                    <button onClick={() => navigate(`/stays/details/${stay.id}?checkIn=${checkIn}&checkOut=${checkOut}`)} className="px-5 py-2.5 rounded-xl mode-btn font-bold text-xs">
                      Select Room →
                    </button>
                  </div>
                  <InventoryReviews inventoryId={stay.id} />
                </div>
              </div>
            ))}
            {!loading && !error && filtered.length === 0 && (
              <p className="text-sm text-slate-500">No stays are available for the selected filters.</p>
            )}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default StaysResultsPage;