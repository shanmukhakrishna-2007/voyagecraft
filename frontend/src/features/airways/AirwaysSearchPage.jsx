import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plane, ArrowLeftRight, Calendar, Users, Search,
  Plus, Minus, ShieldCheck
} from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch from '../../shared/hooks/useInventorySearch';

const DEFAULT_DEPARTURE_DATE = new Date(Date.now() + 86400000 * 4).toISOString().split('T')[0];
const DEFAULT_RETURN_DATE = new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];

export function AirwaysSearchPage() {
  const navigate = useNavigate();
  const { setDraft } = useBookingDraftStore();
  const { items } = useInventorySearch('AIRWAYS');
  const locations = [...new Set(items.flatMap((item) => [item.origin, item.destination]).filter(Boolean))];

  const [tripType, setTripType] = useState('ONE_WAY');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [departDate, setDepartDate] = useState(DEFAULT_DEPARTURE_DATE);
  const [returnDate, setReturnDate] = useState(DEFAULT_RETURN_DATE);
  const [cabinClass, setCabinClass] = useState('Economy');
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [showTravellers, setShowTravellers] = useState(false);

  const swapAirports = () => {
    setFrom(to);
    setTo(from);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setDraft({
      mode: 'AIRWAY',
      airSearch: { tripType, from, to, departDate, returnDate, cabinClass, adults, children },
    });
    const params = new URLSearchParams({ from, to, date: departDate });
    navigate(`/airways/results?${params.toString()}`);
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900 relative overflow-x-hidden">
      <Navbar />

      {/* Scenic Aviation Hero */}
      <section className="relative pt-28 pb-16 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1800&q=85"
          alt="Airplane wing above clouds"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-sky-100/65 via-white/55 to-[#F4F7FB] backdrop-blur-[2px] pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 border border-white text-sky-700 text-xs font-semibold shadow-sm">
              <Plane className="w-3.5 h-3.5" /> VoyageCraft Airways
            </span>
            <h1 className="font-['Sora'] text-4xl sm:text-5xl font-extrabold text-slate-900">
              Fly Effortlessly Across the Sky
            </h1>
            <p className="text-sm text-slate-700">
              Instant 10-minute seat locks, transparent fare comparisons, and special discounts.
            </p>
          </div>

          {/* Apple Frosted Search Card */}
          <form onSubmit={handleSearch} className="vc-card rounded-3xl p-6 sm:p-8 space-y-6">
            {/* Trip Type */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70">
              <div className="flex gap-2">
                {[
                  { id: 'ONE_WAY', label: 'One Way' },
                  { id: 'ROUND_TRIP', label: 'Round Trip' },
                  { id: 'MULTI_CITY', label: 'Multi-City' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTripType(t.id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                      tripType === t.id ? 'mode-btn' : 'bg-white/75 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" /> Zero Convenience Fee on UPI
              </span>
            </div>

            {/* Route & Dates */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">From</label>
                <input
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  list="airway-locations"
                  placeholder="Choose origin from live inventory"
                  className="w-full px-3.5 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="md:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={swapAirports}
                  className="p-3 rounded-full bg-white border border-slate-200 text-sky-600 hover:bg-sky-50 shadow-sm transition"
                  title="Swap"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">To</label>
                <input
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  list="airway-locations"
                  placeholder="Choose destination from live inventory"
                  className="w-full px-3.5 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:border-sky-500"
                />
                <datalist id="airway-locations">{locations.map((location) => <option key={location} value={location} />)}</datalist>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">Departure</label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3.5 pointer-events-none" />
                  <input
                    type="date"
                    value={departDate}
                    onChange={(e) => setDepartDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-3 rounded-xl bg-white/90 border border-slate-200 text-xs font-semibold"
                  />
                </div>
              </div>

              {tripType === 'ROUND_TRIP' && (
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Return</label>
                  <input
                    type="date"
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full px-3 py-3 rounded-xl bg-white/90 border border-slate-200 text-xs font-semibold"
                  />
                </div>
              )}

              {/* Travellers & Class */}
              <div className={`${tripType === 'ROUND_TRIP' ? 'md:col-span-12 lg:col-span-1' : 'md:col-span-3'} relative`}>
                <label className="block text-xs font-medium text-slate-600 mb-1">Travellers</label>
                <button
                  type="button"
                  onClick={() => setShowTravellers((v) => !v)}
                  className="w-full px-3.5 py-3 rounded-xl bg-white/90 border border-slate-200 text-left text-xs font-semibold flex items-center gap-2"
                >
                  <Users className="w-4 h-4 text-sky-600 shrink-0" />
                  <span className="truncate">{adults + children} Pax • {cabinClass}</span>
                </button>

                {showTravellers && (
                  <div className="absolute right-0 mt-2 w-72 p-4 rounded-2xl bg-white/95 backdrop-blur-2xl border border-slate-200 shadow-2xl z-30 space-y-3">
                    {[
                      { label: 'Adults', val: adults, set: setAdults, min: 1 },
                      { label: 'Children', val: children, set: setChildren, min: 0 },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{row.label}</span>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => row.set(Math.max(row.min, row.val - 1))} className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                          <span className="w-5 text-center font-bold">{row.val}</span>
                          <button type="button" onClick={() => row.set(row.val + 1)} className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    ))}
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                      {['Economy', 'Premium', 'Business', 'First'].map((c) => (
                        <button key={c} type="button" onClick={() => setCabinClass(c)} className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${cabinClass === c ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Submit */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200/70">
              <button type="submit" className="px-7 py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center gap-2">
                <Search className="w-4 h-4" /> Search Flights
              </button>
            </div>
          </form>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default AirwaysSearchPage;