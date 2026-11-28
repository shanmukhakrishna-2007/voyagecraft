import { useState } from 'react';
import { Star, X } from 'lucide-react';
import client, { getApiErrorMessage } from '../api/client';

export default function ReviewsModal({ open, onClose, inventoryId, title }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await client.post(`/api/inventory/${inventoryId}/reviews`, { rating, comment });
      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        onClose();
      }, 900);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <form onSubmit={submit} className="vc-card w-full max-w-md p-6 rounded-2xl border border-white/15 bg-[#0F1626] text-white space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-['Sora'] font-bold text-lg">Rate {title || 'Your Trip'}</h3>
          <button type="button" onClick={onClose}><X className="w-4 h-4 text-slate-400" /></button>
        </div>

        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)} className="p-1">
              <Star className={`w-6 h-6 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'}`} />
            </button>
          ))}
        </div>

        <textarea
          required
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share your experience..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs focus:outline-none focus:border-sky-400"
        />

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
        <button type="submit" disabled={loading || saved} className="w-full py-2.5 rounded-xl bg-sky-400 text-black font-bold text-xs disabled:opacity-60">
          {loading ? 'Submitting…' : saved ? 'Review Submitted ✓' : 'Post Review'}
        </button>
      </form>
    </div>
  );
}