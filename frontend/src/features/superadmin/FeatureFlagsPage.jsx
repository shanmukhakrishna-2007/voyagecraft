import { useEffect, useState } from 'react';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function FeatureFlagsPage() {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/superadmin/configs')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Configuration service returned an invalid response.');
        setFlags(data.filter((config) => ['true', 'false'].includes(String(config.configValue).toLowerCase())));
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

  const toggle = async (flag) => {
    const nextValue = String(flag.configValue).toLowerCase() !== 'true';
    setUpdating(flag.configKey);
    setError('');
    try {
      const { data } = await client.put('/api/superadmin/configs', {
        configKey: flag.configKey,
        configValue: String(nextValue),
        description: flag.description,
      });
      setFlags((current) => current.map((item) => item.configKey === data.configKey ? data : item));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setUpdating('');
    }
  };

  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold">Feature Flags</h1>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {loading ? <p role="status" className="text-sm text-zinc-400">Loading persisted feature flags…</p> : flags.length ? (
        <div className="space-y-3">
          {flags.map((flag) => {
            const enabled = String(flag.configValue).toLowerCase() === 'true';
            return (
              <div key={flag.configKey} className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-5">
                <div><p className="font-['Space_Grotesk'] text-sm font-bold text-white">{flag.description || flag.configKey}</p><p className="text-xs text-zinc-400">{flag.configKey} · Updated {flag.updatedAt ? new Date(flag.updatedAt).toLocaleString() : 'unknown'}</p></div>
                <button disabled={updating === flag.configKey} onClick={() => toggle(flag)} aria-pressed={enabled} className={`rounded-full px-4 py-1.5 text-xs font-bold transition disabled:opacity-50 ${enabled ? 'bg-emerald-500 text-black' : 'bg-zinc-700 text-zinc-300'}`}>{enabled ? 'ON' : 'OFF'}</button>
              </div>
            );
          })}
        </div>
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-zinc-400">No boolean-valued platform configurations are stored as feature flags.</p>}
    </div>
  );
}
