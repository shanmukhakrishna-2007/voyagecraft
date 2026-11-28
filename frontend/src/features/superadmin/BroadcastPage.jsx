import { useState } from 'react';
import { Megaphone } from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function BroadcastPage() {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const sendBroadcast = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setResult(null);
    try {
      const { data } = await client.post('/api/superadmin/broadcast', {
        category: 'BROADCAST',
        title: title.trim(),
        message: message.trim(),
      });
      setResult(data);
      setTitle('');
      setMessage('');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold">Global Broadcast</h1>
      <form onSubmit={sendBroadcast} className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-6">
        <input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Announcement title" className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm" />
        <textarea required maxLength={10000} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Broadcast message…" className="w-full rounded-lg border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm" />
        <p className="text-xs text-zinc-400">This service sends a platform-wide notification. It does not expose recipient targeting or delivery counts.</p>
        {error && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
        {result && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">Broadcast saved as notification {result.id}.</p>}
        <button disabled={saving} type="submit" className="flex items-center gap-2 rounded-lg bg-[#EF4444] px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"><Megaphone className="h-4 w-4" /> {saving ? 'Sending…' : 'Send Broadcast'}</button>
      </form>
    </div>
  );
}
