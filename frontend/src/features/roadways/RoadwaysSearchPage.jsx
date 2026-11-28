import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bus, ArrowLeftRight, Calendar, Search, ShieldCheck
} from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch from '../../shared/hooks/useInventorySearch';

const DEFAULT_TRAVEL_DATE = new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0];

export function RoadwaysSearchPage() {
  const navigate = useNavigate();
  const { setDraft } = useBookingDraftStore();
  const { items } = useInventorySearch('ROADWAYS');
  const cities = [...new Set(items.flatMap((item) => [item.origin, item.destination]).filter(Boolean))];

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(DEFAULT_TRAVEL_DATE);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setDraft({ mode: 'ROADWAY', roadSearch: { from, to, date } });
    const params = new URLSearchParams({ from, to, date });
    navigate(`/roadways/results?${params.toString()}`);
  };

  return (
    <div data-mode="roadways" className="min-h-screen bg-[#F4F7FB] text-slate-900 relative overflow-x-hidden">
      <Navbar />

      {/* Scenic Highway Hero */}
      <section className="relative pt-28 pb-16 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1800&q=85"
          alt="Scenic open highway road trip"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-amber-100/65 via-white/55 to-[#F4F7FB] backdrop-blur-[2px] pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 border border-white text-amber-700 text-xs font-semibold shadow-sm">
              <Bus className="w-3.5 h-3.5" /> VoyageCraft Roadways
            </span>
            <h1 className="font-['Sora'] text-4xl sm:text-5xl font-extrabold text-slate-900">
              Luxury Sleepers &amp; Scenic Highways
            </h1>
            <p className="text-sm text-slate-700">
              Search available road inventory and choose seats from live inventory.
            </p>
          </div>

          <form onSubmit={handleSearch} className="vc-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" /> Inventory from the backend service
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">From City</label>
                <input value={from} onChange={(e) => setFrom(e.target.value)} list="roadway-cities" placeholder="Origin from live inventory" className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-3 text-sm font-semibold text-slate-900" />
              </div>

              <div className="md:col-span-1 flex justify-center">
                <button type="button" onClick={swap} className="p-3 rounded-full bg-white border border-slate-200 text-amber-600 hover:bg-amber-50 shadow-sm">
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">To City</label>
                <input value={to} onChange={(e) => setTo(e.target.value)} list="roadway-cities" placeholder="Destination from live inventory" className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-3 text-sm font-semibold text-slate-900" />
                <datalist id="roadway-cities">{cities.map((city) => <option key={city} value={city} />)}</datalist>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Travel Date</label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3.5 pointer-events-none" />
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full pl-9 pr-3 py-3 rounded-xl bg-white/90 border border-slate-200 text-xs font-semibold" />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" className="px-7 py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center gap-2">
                <Search className="w-4 h-4" /> Search Buses
              </button>
            </div>
          </form>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default RoadwaysSearchPage;