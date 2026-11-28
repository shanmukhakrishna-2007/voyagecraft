import { useEffect, useState } from 'react';
import { BadgeCheck, Star } from 'lucide-react';
import client, { getApiErrorMessage } from '../api/client';

export function InventoryReviews({ inventoryId }) {
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client.get(`/api/inventory/${encodeURIComponent(inventoryId)}/reviews`)
      .then(({ data }) => {
        if (!Array.isArray(data?.reviews)) throw new Error('Review service returned an invalid response.');
        if (!active) return;
        setReviews(data.reviews);
        setSummary(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [inventoryId]);

  return (
    <section className="mt-4 w-full border-t border-slate-200/70 pt-3" aria-label="Live inventory reviews">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-800"><Star className="h-3.5 w-3.5 text-amber-500" /> Customer reviews</h3>
        {!loading && !error && summary && (
          <span className="text-[11px] text-slate-500">
            {summary.averageRating != null && Number.isFinite(Number(summary.averageRating)) ? `${summary.averageRating} / 5` : 'Rating unavailable'}
            {' · '}
            {summary.totalReviews != null && Number.isFinite(Number(summary.totalReviews)) ? `${summary.totalReviews} reviews` : 'Review count unavailable'}
          </span>
        )}
      </div>
      {loading && <p className="mt-2 text-[11px] text-slate-500">Loading live reviews…</p>}
      {error && <p role="alert" className="mt-2 text-[11px] text-red-700">Reviews unavailable: {error}</p>}
      {!loading && !error && reviews.length === 0 && <p className="mt-2 text-[11px] text-slate-500">No approved reviews are available.</p>}
      {!loading && !error && reviews.slice(0, 2).map((review) => (
        <article key={review.id} className="mt-2 rounded-xl bg-white/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-slate-800">{review.userName || 'Name not returned'} · {review.rating}/5</p>
            {review.verified === true && <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700"><BadgeCheck className="h-3 w-3" /> Verified</span>}
          </div>
          <p className="mt-1 text-[11px] text-slate-600">{review.comment}</p>
        </article>
      ))}
    </section>
  );
}

export default InventoryReviews;
