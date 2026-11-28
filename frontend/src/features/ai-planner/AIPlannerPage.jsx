import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Search, ArrowRight } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';

const MODES = [
  { key: 'AIRWAYS', label: 'Airways', path: '/airways' },
  { key: 'RAILWAYS', label: 'Railways', path: '/railways' },
  { key: 'ROADWAYS', label: 'Roadways', path: '/roadways' },
  { key: 'WATERWAYS', label: 'Waterways', path: '/waterways' },
  { key: 'STAYS', label: 'Stays', path: '/stays' },
];

export function AIPlannerPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  const findOptions = async (event) => {
    event.preventDefault();
    setLoading(true);
    setSearched(true);
    setError('');
    setResults([]);
    const responses = await Promise.allSettled(MODES.map((mode) => client.get('/api/inventory', { params: { mode: mode.key } })));
    const failures = responses
      .map((response, index) => response.status === 'rejected' ? `${MODES[index].label}: ${getApiErrorMessage(response.reason)}` : '')
      .filter(Boolean);
    const options = responses.flatMap((response, index) => (
      response.status === 'fulfilled' && Array.isArray(response.value.data)
        ? response.value.data.map((item) => ({ ...item, modeLabel: MODES[index].label, path: MODES[index].path }))
        : []
    ));
    const terms = query.toLowerCase().split(/\s+/).filter((term) => term.length > 2);
    const filtered = terms.length
      ? options.filter((item) => terms.some((term) => `${item.title} ${item.origin} ${item.destination}`.toLowerCase().includes(term)))
      : options;
    setResults(filtered);
    if (failures.length) setError(failures.join(' '));
    setLoading(false);
  };

  return (
    <div data-mode="ai" className="relative min-h-screen overflow-x-hidden bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <section className="relative overflow-hidden pb-14 pt-28">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-violet-100/65 via-[#F4F7FB]/85 to-[#F4F7FB]" />
        <div className="relative z-10 mx-auto max-w-5xl space-y-8 px-4 sm:px-6">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-violet-700 shadow-sm"><Sparkles className="h-3.5 w-3.5" /> Live Travel Search</span>
            <h1 className="font-['Sora'] text-4xl font-extrabold text-slate-900 sm:text-5xl">Explore Available Trips</h1>
            <p className="text-sm text-slate-600">Search current inventory across all five travel modes. Results and prices are returned by VoyageCraft services.</p>
          </div>
          <form onSubmit={findOptions} className="vc-card space-y-4 rounded-3xl p-6">
            <label htmlFor="trip-query" className="sr-only">Destination or travel search</label>
            <input id="trip-query" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a city, route, or travel option" className="w-full rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-900 focus:border-violet-500 focus:outline-none" />
            <button type="submit" disabled={loading} className="flex items-center gap-1.5 rounded-2xl mode-btn px-6 py-2.5 text-xs font-bold disabled:opacity-50"><Search className="h-4 w-4" /> {loading ? 'Searching live inventory…' : 'Find live options'}</button>
          </form>
        </div>
      </section>
      <main className="mx-auto max-w-5xl space-y-4 px-4 pb-20 sm:px-6">
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {loading && <p role="status" className="text-sm text-slate-600">Loading inventory from the backend…</p>}
        {!loading && searched && results.length === 0 && <p className="vc-card rounded-3xl p-8 text-sm text-slate-600">No matching live inventory is currently available.</p>}
        {results.map((item) => (
          <article key={`${item.modeLabel}-${item.id}`} className="vc-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
            <div>
              <span className="text-[11px] font-bold uppercase text-violet-700">{item.modeLabel}</span>
              <h2 className="font-['Sora'] text-base font-bold text-slate-900">{item.title}</h2>
              <p className="text-xs text-slate-500">{item.origin || item.operatorName} {item.origin && item.destination ? `→ ${item.destination}` : item.destination}</p>
              <p className="text-[11px] text-slate-500">{item.availableUnits} units currently available</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-['Space_Grotesk'] text-lg font-bold text-violet-700">₹{Number(item.effectivePrice ?? item.basePrice ?? 0).toLocaleString('en-IN')}</span>
              <button onClick={() => navigate(item.path)} className="flex items-center gap-1 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white">Explore <ArrowRight className="h-3.5 w-3.5" /></button>
            </div>
          </article>
        ))}
      </main>
      <Footer />
    </div>
  );
}

export default AIPlannerPage;
