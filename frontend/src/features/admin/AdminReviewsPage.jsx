import { useEffect, useState } from 'react';
import { Star, Check, EyeOff } from 'lucide-react';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [inventoryNames, setInventoryNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      client.get('/api/inventory/admin/reviews'),
      client.get('/api/inventory'),
    ]).then(([reviewResult, inventoryResult]) => {
      if (!active) return;
      const failures = [];
      if (reviewResult.status === 'fulfilled' && Array.isArray(reviewResult.value.data)) {
        setReviews(reviewResult.value.data);
      } else {
        failures.push(`Reviews: ${reviewResult.status === 'rejected' ? getApiErrorMessage(reviewResult.reason) : 'invalid response.'}`);
      }
      if (inventoryResult.status === 'fulfilled' && Array.isArray(inventoryResult.value.data)) {
        setInventoryNames(Object.fromEntries(inventoryResult.value.data.filter(Boolean).map((item) => [item.id, item.title])));
      } else {
        failures.push(`Inventory names: ${inventoryResult.status === 'rejected' ? getApiErrorMessage(inventoryResult.reason) : 'invalid response.'}`);
      }
      setError(failures.join(' '));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const moderate = async (review, approved) => {
    setUpdatingId(review.id);
    setError('');
    try {
      const { data } = await client.patch(`/api/inventory/reviews/${encodeURIComponent(review.id)}/moderate`, null, {
        params: { approved },
      });
      setReviews((current) => current.map((item) => item.id === data.id ? data : item));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Reviews Moderation</h1>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {loading ? <p role="status" className="text-sm text-slate-400">Loading verified reviews…</p> : reviews.length ? (
        <div className="space-y-3">
          {reviews.map((review) => (
            <article key={review.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/[0.03] p-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-white">{review.userName}</span>
                  <StatusPill status={review.approved ? 'APPROVED' : 'PENDING'} />
                  <span className="text-[11px] text-emerald-400">{review.verified ? 'Verified' : 'Unverified'}</span>
                </div>
                <p className="text-xs text-slate-400">{inventoryNames[review.inventoryId] || review.inventoryId}</p>
                <div className="flex items-center gap-1 text-amber-400">{Array.from({ length: Number(review.rating || 0) }).map((_, index) => <Star key={index} className="h-3 w-3 fill-current" />)}</div>
                <p className="pt-1 text-xs text-slate-200">{review.comment}</p>
                <p className="text-[11px] text-slate-500">{review.createdAt ? new Date(review.createdAt).toLocaleString() : ''}</p>
              </div>
              <div className="flex gap-2">
                <button disabled={updatingId === review.id || review.approved} onClick={() => moderate(review, true)} className="flex items-center gap-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-400 disabled:opacity-40"><Check className="h-3.5 w-3.5" /> Approve</button>
                <button disabled={updatingId === review.id || !review.approved} onClick={() => moderate(review, false)} className="flex items-center gap-1 rounded-lg bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-400 disabled:opacity-40"><EyeOff className="h-3.5 w-3.5" /> Hide</button>
              </div>
            </article>
          ))}
        </div>
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-slate-400">No verified reviews are awaiting or requiring moderation.</p>}
    </div>
  );
}
