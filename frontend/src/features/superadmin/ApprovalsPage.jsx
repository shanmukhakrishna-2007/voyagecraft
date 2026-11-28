import { useEffect, useState } from 'react';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function ApprovalsPage() {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/payments/admin/refunds')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Payment service returned an invalid refund list.');
        setRefunds(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold">Refund Review</h1>
      <p className="text-sm text-zinc-400">Live refund records from Payment Service. An approval or rejection action is not available in the current backend API.</p>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {loading ? <p role="status" className="text-sm text-zinc-400">Loading refund records…</p> : refunds.length ? (
        <div className="space-y-3">
          {refunds.map((refund) => (
            <article key={refund.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-5">
              <div><div className="mb-1 flex items-center gap-2"><span className="font-mono text-xs font-bold">{refund.id}</span><StatusPill status={refund.status} /></div><p className="text-xs text-zinc-400">Booking {refund.bookingId} · {refund.reason}</p><p className="text-[11px] text-zinc-500">{refund.createdAt ? new Date(refund.createdAt).toLocaleString() : ''}</p></div>
              <span className="font-['Space_Grotesk'] text-lg font-bold text-white">{Number(refund.refundAmount).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}</span>
            </article>
          ))}
        </div>
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-zinc-400">No refund records exist.</p>}
    </div>
  );
}
