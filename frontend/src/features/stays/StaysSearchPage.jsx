import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Hotel, MapPin, Calendar, Users, Star, Search, Plus, Minus, ShieldCheck
} from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch from '../../shared/hooks/useInventorySearch';

export function StaysSearchPage() {
  const navigate = useNavigate();
  const { setDraft } = useBookingDraftStore();
  const { items, loading, error } = useInventorySearch('STAYS');
  const today = new Date();
  const defaultIn = new Date(today.getTime() + 86400000 * 5).toISOString().split('T')[0];
  const defaultOut = new Date(today.getTime() + 86400000 * 8).toISOString().split('T')[0];
  const [city, setCity] = useState('');
  const [checkIn, setCheckIn] = useState(defaultIn);
  const [checkOut, setCheckOut] = useState(defaultOut);
  const [propertyType, setPropertyType] = useState('All');
  const [starFilter, setStarFilter] = useState(0);
  const [showGuests, setShowGuests] = useState(false);
  const [rooms, setRooms] = useState(1);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const nights = Math.max(1, Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000) || 1);

  const propertyTypes = useMemo(() => ['All', ...new Set(items.map((item) => item.modeDetails?.propertyType).filter(Boolean))], [items]);
  const destinations = useMemo(() => [...new Set(items.map((item) => item.destination).filter(Boolean))], [items]);
  const stays = useMemo(() => items.filter((item) => {
    const details = item.modeDetails || {};
    const matchesCity = !city || String(item.destination || '').toLowerCase().includes(city.toLowerCase());
    const matchesType = propertyType === 'All' || details.propertyType === propertyType;
    const matchesStars = !starFilter || Number(details.stars) >= starFilter;
    return matchesCity && matchesType && matchesStars;
  }), [items, city, propertyType, starFilter]);

  const handleSearch = (event) => {
    event?.preventDefault();
    setDraft({
      mode: 'ACCOMMODATION',
      staySearch: { city, checkIn, checkOut, nights, rooms, adults, children, propertyType, starFilter },
    });
    const params = new URLSearchParams({ checkIn, checkOut, type: propertyType, stars: String(starFilter) });
    if (city) params.set('city', city);
    navigate(`/stays/results?${params.toString()}`);
  };

  return (
    <div data-mode="stays" className="relative min-h-screen overflow-x-hidden bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <section className="relative overflow-hidden pb-16 pt-28">
        <img src="https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=1800&q=85" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-rose-100/65 via-white/55 to-[#F4F7FB] backdrop-blur-[2px]" />
        <div className="relative z-10 mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-rose-700 shadow-sm">
              <Hotel className="h-3.5 w-3.5" /> VoyageCraft Stays
            </span>
            <h1 className="font-['Sora'] text-4xl font-extrabold text-slate-900 sm:text-5xl">Find your next stay</h1>
            <p className="text-sm text-slate-700">Search live accommodation inventory and select from currently available rooms.</p>
          </div>

          <form onSubmit={handleSearch} className="vc-card space-y-6 rounded-3xl p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div className="flex flex-wrap gap-1.5">
                {propertyTypes.map((type) => (
                  <button key={type} type="button" onClick={() => setPropertyType(type)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${propertyType === type ? 'mode-btn' : 'border border-slate-200 bg-white/80 text-slate-700'}`}>{type}</button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500">Stars:</span>
                {[0, 3, 4, 5].map((stars) => (
                  <button key={stars} type="button" onClick={() => setStarFilter(stars)} className={`rounded-lg px-2.5 py-1 font-bold ${starFilter === stars ? 'border border-rose-300 bg-rose-100 text-rose-700' : 'border border-slate-200 bg-white text-slate-600'}`}>{stars === 0 ? 'Any' : `${stars}★`}</button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
              <label className="md:col-span-4">
                <span className="mb-1 block text-xs font-medium text-slate-600">Destination</span>
                <span className="relative block">
                  <MapPin className="absolute left-3 top-3.5 h-4 w-4 text-rose-600" />
                  <input value={city} onChange={(event) => setCity(event.target.value)} list="stay-destinations" placeholder="All destinations" className="w-full rounded-xl border border-slate-200 bg-white/90 py-3 pl-9 pr-3 text-sm font-semibold focus:border-rose-500 focus:outline-none" />
                  <datalist id="stay-destinations">{destinations.map((destination) => <option key={destination} value={destination} />)}</datalist>
                </span>
              </label>
              <label className="md:col-span-2">
                <span className="mb-1 block text-xs font-medium text-slate-600">Check-in</span>
                <span className="relative block"><Calendar className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-slate-400" /><input type="date" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white/90 py-3 pl-9 pr-2 text-xs font-semibold" /></span>
              </label>
              <label className="md:col-span-2">
                <span className="mb-1 block text-xs font-medium text-slate-600">Check-out ({nights}N)</span>
                <input type="date" value={checkOut} min={checkIn} onChange={(event) => setCheckOut(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white/90 px-3 py-3 text-xs font-semibold" />
              </label>
              <div className="relative md:col-span-2">
                <span className="mb-1 block text-xs font-medium text-slate-600">Guests</span>
                <button type="button" onClick={() => setShowGuests((visible) => !visible)} className="flex w-full items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-3 text-xs font-semibold">
                  <Users className="h-4 w-4 shrink-0 text-rose-600" /><span className="truncate">{rooms} rooms · {adults + children} guests</span>
                </button>
                {showGuests && (
                  <div className="absolute right-0 z-30 mt-2 w-64 space-y-3 rounded-2xl border border-slate-200 bg-white/95 p-4 text-xs shadow-2xl backdrop-blur-2xl">
                    {[{ label: 'Rooms', value: rooms, set: setRooms, min: 1 }, { label: 'Adults', value: adults, set: setAdults, min: 1 }, { label: 'Children', value: children, set: setChildren, min: 0 }].map((entry) => (
                      <div key={entry.label} className="flex items-center justify-between">
                        <span className="font-medium text-slate-700">{entry.label}</span>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => entry.set(Math.max(entry.min, entry.value - 1))} className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100"><Minus className="h-3.5 w-3.5" /></button>
                          <span className="w-4 text-center font-bold">{entry.value}</span>
                          <button type="button" onClick={() => entry.set(entry.value + 1)} className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100"><Plus className="h-3.5 w-3.5" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="md:col-span-2">
                <button type="submit" className="flex w-full items-center justify-center gap-1.5 rounded-xl mode-btn py-3 text-xs font-bold"><Search className="h-4 w-4" /> Search Stays</button>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-3">
              <div className="flex flex-wrap gap-1.5">
                {destinations.map((destination) => <button key={destination} type="button" onClick={() => setCity(destination)} className={`rounded-full px-3 py-1 text-xs font-semibold ${city.toLowerCase() === destination.toLowerCase() ? 'bg-rose-100 text-rose-700' : 'border border-slate-200 bg-white text-slate-600'}`}>{destination}</button>)}
              </div>
              <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700"><ShieldCheck className="h-4 w-4" /> Availability from inventory service</span>
            </div>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-7xl space-y-6 px-4 pb-20 sm:px-6">
        <h2 className="flex items-center gap-2 font-['Sora'] text-2xl font-bold text-slate-900"><Hotel className="h-5 w-5 text-rose-600" /> Available stays</h2>
        {error && <p role="alert" className="text-sm text-red-700">Stay inventory could not be loaded: {error}</p>}
        {loading && <p role="status" className="text-sm text-slate-500">Loading live inventory…</p>}
        {!loading && !error && stays.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white/75 p-6 text-sm text-slate-600">No stays are currently available.</p>}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {stays.slice(0, 3).map((stay) => {
            const details = stay.modeDetails || {};
            const stars = Number(details.stars || 0);
            return (
              <button key={stay.id} onClick={() => navigate(`/stays/details/${stay.id}?checkIn=${checkIn}&checkOut=${checkOut}`)} className="vc-card overflow-hidden rounded-3xl text-left transition hover:-translate-y-1">
                <div className="flex h-40 items-center justify-center bg-gradient-to-br from-rose-100 to-slate-100">
                  <Hotel className="h-10 w-10 text-rose-400" />
                </div>
                <div className="space-y-3 p-5">
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: Math.min(stars, 5) }).map((_, index) => <Star key={index} className="h-3 w-3 fill-current" />)}
                    <span className="ml-1 text-xs text-slate-500">{stay.destination}</span>
                  </div>
                  <h3 className="truncate font-['Sora'] text-lg font-bold text-slate-900">{stay.title}</h3>
                  <p className="truncate text-xs text-slate-500">{stay.origin || stay.destination}</p>
                  <div className="flex items-center justify-between border-t border-slate-200/70 pt-3">
                    <span className="font-['Space_Grotesk'] text-xl font-bold text-slate-900">₹{Number(stay.effectivePrice ?? stay.basePrice ?? 0).toLocaleString('en-IN')}<small className="ml-1 text-xs font-normal text-slate-500">/night</small></span>
                    <span className="rounded-xl mode-btn px-4 py-2 text-xs font-bold">View Rooms</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
      <Footer />
    </div>
  );
}

export default StaysSearchPage;
