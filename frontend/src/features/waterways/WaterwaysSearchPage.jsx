import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ship, ArrowLeftRight, Calendar, Search, ShieldCheck
} from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch from '../../shared/hooks/useInventorySearch';

const DEFAULT_TRAVEL_DATE = new Date(Date.now() + 86400000 * 6).toISOString().split('T')[0];

export function WaterwaysSearchPage() {
  const navigate = useNavigate();
  const { setDraft } = useBookingDraftStore();
  const { items } = useInventorySearch('WATERWAYS');
  const ports = [...new Set(items.flatMap((item) => [item.origin, item.destination]).filter(Boolean))];

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(DEFAULT_TRAVEL_DATE);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setDraft({ mode: 'WATERWAY', waterSearch: { from, to, date } });
    const params = new URLSearchParams({ from, to, date });
    navigate(`/waterways/results?${params.toString()}`);
  };

  return (
    <div data-mode="waterways" className="min-h-screen bg-[#F4F7FB] text-slate-900 relative overflow-x-hidden">
      <Navbar />

      {/* Scenic Ocean Cruise Hero */}
      <section className="relative pt-28 pb-16 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1548574505-5e239809ee19?auto=format&fit=crop&w=1800&q=85"
          alt="Luxury cruise ship sailing on turquoise sea"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-cyan-100/65 via-white/55 to-[#F4F7FB] backdrop-blur-[2px] pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 border border-white text-cyan-700 text-xs font-semibold shadow-sm">
              <Ship className="w-3.5 h-3.5" /> VoyageCraft Waterways
            </span>
            <h1 className="font-['Sora'] text-4xl sm:text-5xl font-extrabold text-slate-900">
              Sail Into Endless Blue Horizons
            </h1>
            <p className="text-sm text-slate-700">
              Search available waterway inventory and select seats or cabins from live data.
            </p>
          </div>

          <form onSubmit={handleSearch} className="vc-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" /> Options from backend inventory
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">Departure Port</label>
                <input value={from} onChange={(e) => setFrom(e.target.value)} list="waterway-ports" placeholder="Origin from live inventory" className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-3 text-sm font-semibold text-slate-900" />
              </div>

              <div className="md:col-span-1 flex justify-center">
                <button type="button" onClick={swap} className="p-3 rounded-full bg-white border border-slate-200 text-cyan-600 hover:bg-cyan-50 shadow-sm">
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">Arrival Port</label>
                <input value={to} onChange={(e) => setTo(e.target.value)} list="waterway-ports" placeholder="Destination from live inventory" className="w-full rounded-xl border border-slate-200 bg-white/90 px-3.5 py-3 text-sm font-semibold text-slate-900" />
                <datalist id="waterway-ports">{ports.map((port) => <option key={port} value={port} />)}</datalist>
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">Sailing Date</label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3.5 pointer-events-none" />
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full pl-9 pr-3 py-3 rounded-xl bg-white/90 border border-slate-200 text-xs font-semibold" />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" className="px-7 py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center gap-2">
                <Search className="w-4 h-4" /> Search Voyages
              </button>
            </div>
          </form>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default WaterwaysSearchPage;