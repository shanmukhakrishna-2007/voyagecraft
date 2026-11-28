import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Plane, Hotel, Ship, Train, Bus, ArrowRight, Search } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';

const LEG_ICON = {
  AIRWAY: Plane,
  RAILWAY: Train,
  ROADWAY: Bus,
  WATERWAY: Ship,
  ACCOMMODATION: Hotel,
};

export function PackagesSearchPage() {
  const navigate = useNavigate();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [destination, setDestination] = useState('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/packages')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Package service returned an invalid response.');
        setPackages(data);
      })
      .catch((error) => {
        if (active) {
          setPackages([]);
          setApiError(getApiErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const destinations = useMemo(
    () => ['All', ...new Set(packages.map((pkg) => pkg.destination).filter(Boolean))],
    [packages],
  );
  const filtered = useMemo(() => packages.filter((pkg) => {
    const matchesDestination = destination === 'All' || pkg.destination === destination;
    const searchText = `${pkg.title || ''} ${pkg.destination || ''} ${pkg.summary || ''}`.toLowerCase();
    return matchesDestination && (!query || searchText.includes(query.toLowerCase()));
  }), [packages, destination, query]);

  return (
    <div data-mode="packages" className="relative min-h-screen overflow-x-hidden bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <section className="overflow-hidden pb-12 pt-28">
        <div className="mx-auto max-w-7xl space-y-7 px-4 sm:px-6">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-violet-700 shadow-sm">
              <Package className="h-3.5 w-3.5" /> Multi-Modal Holiday Bundles
            </span>
            <h1 className="font-['Sora'] text-4xl font-extrabold text-slate-900 sm:text-5xl">One Checkout. Every Leg Synced.</h1>
            <p className="text-sm text-slate-700">Browse packages returned by VoyageCraft and book available itineraries.</p>
          </div>

          <div className="vc-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
            <div className="flex flex-wrap gap-1.5">
              {destinations.map((value) => (
                <button key={value} onClick={() => setDestination(value)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${destination === value ? 'mode-btn' : 'border border-slate-200 bg-white/80 text-slate-700 hover:bg-white'}`}>
                  {value}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search packages…" className="rounded-xl border border-slate-200 bg-white/90 py-2 pl-8 pr-3 text-xs focus:border-violet-500 focus:outline-none" />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        {apiError && <p role="alert" className="mb-5 text-sm text-red-700">Packages could not be loaded: {apiError}</p>}
        {loading && <p role="status" className="mb-5 text-sm text-slate-600">Loading packages…</p>}
        {!loading && !apiError && filtered.length === 0 && <p className="rounded-2xl border border-slate-200 bg-white/75 p-6 text-sm text-slate-600">No packages are available for this search.</p>}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {filtered.map((pkg) => (
            <button key={pkg.id} onClick={() => navigate(`/packages/details/${pkg.id}`)} className="vc-card group flex flex-col justify-between overflow-hidden rounded-3xl text-left transition hover:-translate-y-1">
              <div className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">{pkg.destination || 'Destination not specified'} · {pkg.durationDays} days</p>
                    <h2 className="mt-1 font-['Sora'] text-lg font-bold text-slate-900">{pkg.title}</h2>
                  </div>
                  <span className="shrink-0 rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-bold text-violet-800">{pkg.status}</span>
                </div>
                <p className="line-clamp-3 text-xs leading-relaxed text-slate-600">{pkg.summary}</p>
                <div className="flex flex-wrap gap-1.5">
                  {(pkg.legs || []).map((leg) => {
                    const Icon = LEG_ICON[leg.inventoryType] || Package;
                    return <span key={leg.id} className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-slate-700"><Icon className="h-3 w-3 text-violet-600" />{leg.inventoryType}</span>;
                  })}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200/70 p-5 pt-3">
                <div>
                  {Number(pkg.discountPct) > 0 && <span className="text-xs text-slate-400 line-through">₹{Number(pkg.basePrice || 0).toLocaleString('en-IN')}</span>}
                  <p className="font-['Space_Grotesk'] text-xl font-bold text-slate-900">₹{Number(pkg.finalPrice || 0).toLocaleString('en-IN')} <span className="text-xs font-normal text-slate-500">/ pax</span></p>
                </div>
                <span className="flex items-center gap-1 rounded-xl mode-btn px-4 py-2 text-xs font-bold">Explore <ArrowRight className="h-3.5 w-3.5" /></span>
              </div>
            </button>
          ))}
        </div>
      </section>
      <Footer />
    </div>
  );
}

export default PackagesSearchPage;
