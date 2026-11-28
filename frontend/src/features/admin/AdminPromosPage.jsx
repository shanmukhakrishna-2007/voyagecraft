import { useEffect, useState } from 'react';
import { Plus, Tag } from 'lucide-react';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function AdminPromosPage() {
  const [promos, setPromos] = useState([]);
  const [code, setCode] = useState('');
  const [discountPct, setDiscountPct] = useState('');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [usageLimit, setUsageLimit] = useState('100');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/admin/promos')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Admin service returned an invalid promo list.');
        setPromos(data);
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

  const createPromo = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await client.post('/api/admin/promos', {
        code: code.trim().toUpperCase(),
        discountPct: Number(discountPct),
        maxDiscountAmount: Number(maxDiscountAmount),
        validUntil: new Date(validUntil).toISOString(),
        usageLimit: Number(usageLimit),
      });
      setPromos((current) => [data, ...current]);
      setCode('');
      setDiscountPct('');
      setMaxDiscountAmount('');
      setValidUntil('');
      setUsageLimit('100');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const togglePromo = async (id) => {
    try {
      const { data } = await client.patch(`/api/admin/promos/${id}/toggle`);
      setPromos((current) => current.map((p) => (p.id === id ? data : p)));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Promo Codes</h1>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      <form onSubmit={createPromo} className="flex flex-wrap items-end gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
        <label className="text-[11px] text-slate-400">Code<input required maxLength={40} value={code} onChange={(event) => setCode(event.target.value)} placeholder="Promo code" className="mt-1 block rounded-lg border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs uppercase text-white" /></label>
        <label className="text-[11px] text-slate-400">Discount %<input required min="1" max="75" step="0.01" type="number" value={discountPct} onChange={(event) => setDiscountPct(event.target.value)} className="mt-1 block w-24 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white" /></label>
        <label className="text-[11px] text-slate-400">Max discount ₹<input required min="0" step="0.01" type="number" value={maxDiscountAmount} onChange={(event) => setMaxDiscountAmount(event.target.value)} className="mt-1 block w-32 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white" /></label>
        <label className="text-[11px] text-slate-400">Valid until<input required type="datetime-local" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} className="mt-1 block rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white" /></label>
        <label className="text-[11px] text-slate-400">Usage limit<input required min="1" type="number" value={usageLimit} onChange={(event) => setUsageLimit(event.target.value)} className="mt-1 block w-24 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-white" /></label>
        <button disabled={saving} type="submit" className="flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-black disabled:opacity-50"><Plus className="h-4 w-4" /> {saving ? 'Creating…' : 'Create'}</button>
      </form>
      {loading ? <p role="status" className="text-sm text-slate-400">Loading promo codes…</p> : promos.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {promos.map((promo) => (
            <article key={promo.id} className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-mono text-lg font-bold text-[#10B981]"><Tag className="h-4 w-4" /> {promo.code}</span>
                <div className="flex items-center gap-2">
                  <StatusPill status={promo.active ? 'ACTIVE' : 'INACTIVE'} />
                  <button type="button" onClick={() => togglePromo(promo.id)} className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/10 hover:bg-white/20 text-white">
                    {promo.active ? 'Disable' : 'Enable'}
                  </button>
                </div>
              </div>
              <p className="font-['Space_Grotesk'] text-2xl font-bold text-white">{promo.discountPct}% OFF</p>
              <p className="text-xs text-slate-400">Maximum discount ₹{Number(promo.maxDiscountAmount).toLocaleString('en-IN')}</p>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-[#10B981]" style={{ width: `${Math.min(100, (Number(promo.usedCount) / Math.max(1, Number(promo.usageLimit))) * 100)}%` }} /></div>
              <p className="text-[11px] text-slate-400">{promo.usedCount} / {promo.usageLimit} uses · Valid until {promo.validUntil ? new Date(promo.validUntil).toLocaleString() : 'unknown'}</p>
            </article>
          ))}
        </div>
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-slate-400">No promo codes are stored.</p>}
    </div>
  );
}
