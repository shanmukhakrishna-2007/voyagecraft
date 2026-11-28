import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Train, ArrowLeftRight, Calendar, Search, Ticket, Radio,
  ShieldCheck
} from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useInventorySearch from '../../shared/hooks/useInventorySearch';

const DEFAULT_TRAVEL_DATE = new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0];

export function RailwaysSearchPage() {
  const navigate = useNavigate();
  const { setDraft } = useBookingDraftStore();
  const { items } = useInventorySearch('RAILWAYS');
  const locations = [...new Set(items.flatMap((item) => [item.origin, item.destination]).filter(Boolean))];

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(DEFAULT_TRAVEL_DATE);
  const [flexible, setFlexible] = useState(false);

  const swapStations = () => {
    setFrom(to);
    setTo(from);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setDraft({
      mode: 'RAILWAY',
      railSearch: { from, to, date, flexible },
    });
    const params = new URLSearchParams({ from, to, date });
    navigate(`/railways/results?${params.toString()}`);
  };

  return (
    <div data-mode="railways" className="min-h-screen bg-[#F4F7FB] text-slate-900 relative overflow-x-hidden">
      <Navbar />

      {/* Scenic Railways Hero */}
      <section className="relative pt-28 pb-16 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=1800&q=85"
          alt="Scenic railway journey"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-emerald-100/65 via-white/55 to-[#F4F7FB] backdrop-blur-[2px] pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/85 border border-white text-emerald-700 text-xs font-semibold shadow-sm">
              <Train className="w-3.5 h-3.5" /> VoyageCraft Railways
            </span>
            <h1 className="font-['Sora'] text-4xl sm:text-5xl font-extrabold text-slate-900">
              Scenic Rails, Instant Confirmations
            </h1>
            <p className="text-sm text-slate-700">
              Book Vande Bharat, Rajdhani &amp; Superfast trains with live PNR prediction and running status.
            </p>
          </div>

          {/* Quick Utility Shortcuts */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => navigate('/railways/pnr')}
              className="px-4 py-2 rounded-full bg-white/85 backdrop-blur-md border border-white text-xs font-bold text-slate-800 hover:bg-white shadow-sm flex items-center gap-1.5"
            >
              <Ticket className="w-3.5 h-3.5 text-emerald-600" /> Check 10-Digit PNR Status
            </button>
            <button
              onClick={() => navigate('/railways/running')}
              className="px-4 py-2 rounded-full bg-white/85 backdrop-blur-md border border-white text-xs font-bold text-slate-800 hover:bg-white shadow-sm flex items-center gap-1.5"
            >
              <Radio className="w-3.5 h-3.5 text-emerald-600" /> Live Train Running Status
            </button>
          </div>

          {/* Frosted Glass Search Form */}
          <form onSubmit={handleSearch} className="vc-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/70">
              <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1">
                <ShieldCheck className="w-4 h-4" /> Results use live rail inventory
              </span>
            </div>

            {/* Station & Date Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">From Station</label>
                <input
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  list="railway-locations"
                  placeholder="Choose origin from live inventory"
                  className="w-full px-3.5 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="md:col-span-1 flex justify-center">
                <button
                  type="button"
                  onClick={swapStations}
                  className="p-3 rounded-full bg-white border border-slate-200 text-emerald-600 hover:bg-emerald-50 shadow-sm"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-600 mb-1">To Station</label>
                <input
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  list="railway-locations"
                  placeholder="Choose destination from live inventory"
                  className="w-full px-3.5 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
                <datalist id="railway-locations">{locations.map((location) => <option key={location} value={location} />)}</datalist>
              </div>

              <div className="md:col-span-3">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600">Journey Date</label>
                  <label className="text-[11px] text-slate-500 flex items-center gap-1 cursor-pointer">
                    <input type="checkbox" checked={flexible} onChange={(e) => setFlexible(e.target.checked)} className="accent-emerald-600" />
                    Flexible
                  </label>
                </div>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-3.5 pointer-events-none" />
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full pl-9 pr-3 py-3 rounded-xl bg-white/90 border border-slate-200 text-xs font-semibold"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200/70">
              <button type="submit" className="px-7 py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center gap-2">
                <Search className="w-4 h-4" /> Search Trains
              </button>
            </div>
          </form>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default RailwaysSearchPage;