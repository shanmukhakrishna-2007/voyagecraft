import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function ConfigPage() {
  const [configs, setConfigs] = useState([]);
  const [configKey, setConfigKey] = useState('');
  const [configValue, setConfigValue] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/superadmin/configs')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Configuration service returned an invalid response.');
        setConfigs(data);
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

  const saveConfig = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data } = await client.put('/api/superadmin/configs', {
        configKey: configKey.trim(),
        configValue,
        description: description.trim(),
      });
      setConfigs((current) => [...current.filter((config) => config.configKey !== data.configKey), data]);
      setMessage(`Saved ${data.configKey}.`);
      setConfigKey('');
      setConfigValue('');
      setDescription('');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold">Platform Configuration</h1>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {message && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">{message}</p>}
      <form onSubmit={saveConfig} className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-6">
        <h2 className="font-['Space_Grotesk'] text-sm font-bold">Create or update a persisted setting</h2>
        <input required value={configKey} onChange={(event) => setConfigKey(event.target.value)} placeholder="Configuration key" className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm" />
        <input required value={configValue} onChange={(event) => setConfigValue(event.target.value)} placeholder="Configuration value" className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm" />
        <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Description (optional)" className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm" />
        <p className="flex items-center gap-1.5 text-xs text-amber-400"><AlertTriangle className="h-4 w-4" /> Updates are persisted and recorded by the admin service.</p>
        <button disabled={saving} className="rounded-lg bg-[#EF4444] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save configuration'}</button>
      </form>
      <section className="space-y-3">
        <h2 className="font-['Space_Grotesk'] text-sm font-bold">Saved configurations</h2>
        {loading ? <p role="status" className="text-sm text-zinc-400">Loading configurations…</p> : configs.length ? configs.map((config) => (
          <button key={config.configKey} onClick={() => { setConfigKey(config.configKey); setConfigValue(config.configValue); setDescription(config.description || ''); }} className="w-full rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-4 text-left hover:border-red-500/40">
            <div className="flex flex-wrap justify-between gap-2"><strong className="font-mono text-xs">{config.configKey}</strong><span className="text-xs text-zinc-400">{config.updatedAt ? new Date(config.updatedAt).toLocaleString() : ''}</span></div>
            <p className="mt-1 break-all text-sm text-white">{config.configValue}</p>
            {config.description && <p className="mt-1 text-xs text-zinc-400">{config.description}</p>}
          </button>
        )) : <p className="text-sm text-zinc-400">No configuration values are stored.</p>}
      </section>
    </div>
  );
}
