import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, CheckCircle2, XCircle, ShieldCheck, Search } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';

export function PaymentsPage() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  useEffect(() => {
    client
      .get('/api/payments')
      .then((res) => {
        if (!Array.isArray(res.data)) throw new Error('Payment service returned an invalid response.');
        setTransactions(res.data.map((transaction) => ({
          id: transaction.id,
          pnr: transaction.bookingId,
          title: `Booking payment ${transaction.bookingId}`,
          method: transaction.paymentMethod,
          amount: Number(transaction.amount),
          date: transaction.createdAt ? new Date(transaction.createdAt).toLocaleDateString('en-IN') : 'Date unavailable',
          status: transaction.status,
        })));
      })
      .catch((requestError) => {
        setTransactions([]);
        setError(getApiErrorMessage(requestError));
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => transactions.filter((t) => {
    if (filter !== 'ALL' && t.status !== filter) return false;
    if (query && !t.pnr.toLowerCase().includes(query.toLowerCase()) && !t.title.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }), [transactions, filter, query]);
  const totalPaid = transactions.filter((transaction) => transaction.status === 'SUCCESS')
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const totalRefunded = transactions.filter((transaction) => transaction.status === 'REFUNDED')
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-['Sora'] text-3xl font-bold text-slate-900">Payments &amp; Refunds</h1>
            <p className="text-xs text-slate-500 mt-1">Idempotent transaction ledger with automatic Saga refund tracking</p>
          </div>
          <span className="px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> PCI-DSS &amp; Saga Protected
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="vc-card p-5 rounded-2xl">
            <p className="text-xs text-slate-500">Total Paid</p>
            <p className="font-['Space_Grotesk'] text-2xl font-bold text-slate-900 mt-1">₹{totalPaid.toLocaleString('en-IN')}</p>
          </div>
          <div className="vc-card p-5 rounded-2xl">
            <p className="text-xs text-slate-500">Refunds Credited</p>
            <p className="font-['Space_Grotesk'] text-2xl font-bold text-sky-700 mt-1">₹{totalRefunded.toLocaleString('en-IN')}</p>
          </div>
          <div className="vc-card p-5 rounded-2xl">
            <p className="text-xs text-slate-500">Transactions</p>
            <p className="font-['Space_Grotesk'] text-2xl font-bold text-emerald-700 mt-1">{transactions.length}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {['ALL', 'SUCCESS', 'REFUNDED', 'FAILED', 'INITIATED'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                  filter === f ? 'bg-slate-900 text-white shadow-sm' : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search PNR or trip..."
              className="pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {error && <p role="alert" className="text-sm text-red-700">Payments could not be loaded: {error}</p>}
        {loading && <p className="text-sm text-slate-500">Loading transactions...</p>}
        <div className="space-y-3">
          {filtered.map((t) => (
            <div key={t.id} className="vc-card p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    t.status === 'SUCCESS'
                      ? 'bg-emerald-100 text-emerald-700'
                      : t.status === 'REFUNDED'
                      ? 'bg-sky-100 text-sky-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {t.status === 'SUCCESS' ? <CheckCircle2 className="w-5 h-5" /> : t.status === 'REFUNDED' ? <ArrowDownLeft className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                </div>
                <div>
                  <p className="font-['Sora'] font-bold text-sm text-slate-900">{t.title}</p>
                  <p className="text-xs text-slate-500">{t.id} • Booking {t.pnr} • {t.method} • {t.date}</p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <span className="font-['Space_Grotesk'] text-lg font-bold text-slate-900">₹{t.amount.toLocaleString('en-IN')}</span>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    t.status === 'SUCCESS'
                      ? 'bg-emerald-100 text-emerald-800'
                      : t.status === 'REFUNDED'
                      ? 'bg-sky-100 text-sky-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {t.status}
                </span>
              </div>
            </div>
          ))}
          {!loading && !error && filtered.length === 0 && (
            <p className="text-sm text-slate-500">No transactions are available for this account.</p>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default PaymentsPage;