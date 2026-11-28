import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function TicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const active = tickets.find((ticket) => ticket.id === activeId) || null;

  useEffect(() => {
    let activeRequest = true;
    client.get('/api/admin/tickets')
      .then(({ data }) => {
        if (!activeRequest) return;
        if (!Array.isArray(data)) throw new Error('Support service returned an invalid ticket list.');
        setTickets(data);
        const selectedTicket = data[0] || null;
        setActiveId(selectedTicket?.id || null);
        setResolutionNotes(selectedTicket?.resolutionNotes || '');
      })
      .catch((requestError) => {
        if (activeRequest) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (activeRequest) setLoading(false);
      });
    return () => {
      activeRequest = false;
    };
  }, []);

  const updateTicket = async (status) => {
    if (!active) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await client.patch(`/api/admin/tickets/${encodeURIComponent(active.id)}`, {
        status,
        resolutionNotes: resolutionNotes.trim() || (status === 'RESOLVED' ? 'Resolved by support staff.' : 'Updated by support staff.'),
      });
      setTickets((current) => current.map((ticket) => ticket.id === data.id ? data : ticket));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Support Tickets</h1>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {loading ? <p role="status" className="text-sm text-slate-400">Loading support tickets…</p> : tickets.length ? (
        <div className="grid h-[540px] grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 overflow-y-auto lg:col-span-4">
            {tickets.map((ticket) => (
              <button
                key={ticket.id}
                onClick={() => {
                  setActiveId(ticket.id);
                  setResolutionNotes(ticket.resolutionNotes || '');
                }}
                className={`w-full rounded-xl border border-white/[0.07] border-l-4 bg-white/[0.03] p-4 text-left ${activeId === ticket.id ? 'border-l-emerald-500 bg-emerald-500/10' : 'border-l-slate-500'}`}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-['Space_Grotesk'] text-xs font-bold">{ticket.id}</span>
                  <StatusPill status={ticket.status} />
                </div>
                <p className="truncate text-sm font-semibold text-white">{ticket.subject}</p>
                <p className="text-xs text-slate-400">{ticket.bookingReference || 'No booking reference'}</p>
              </button>
            ))}
          </div>
          {active && (
            <section className="flex flex-col overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.03] lg:col-span-8">
              <header className="flex items-center justify-between border-b border-white/[0.07] p-4">
                <div>
                  <h2 className="font-['Space_Grotesk'] text-sm font-bold">{active.subject}</h2>
                  <p className="text-xs text-slate-400">Booking: {active.bookingReference || '—'} · User: {active.userId}</p>
                </div>
                <StatusPill status={active.status} />
              </header>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                <article className="rounded-xl bg-white/10 px-3.5 py-3 text-xs text-slate-200">{active.message || 'No message provided.'}</article>
                {active.resolutionNotes && (
                  <article className="ml-auto max-w-md rounded-xl bg-emerald-500 px-3.5 py-3 text-xs font-medium text-black">{active.resolutionNotes}</article>
                )}
              </div>
              <form onSubmit={(event) => { event.preventDefault(); updateTicket('RESOLVED'); }} className="space-y-2 border-t border-white/[0.07] p-3">
                <textarea value={resolutionNotes} onChange={(event) => setResolutionNotes(event.target.value)} placeholder="Resolution notes" rows={3} className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs" />
                <button disabled={saving || active.status === 'RESOLVED'} className="flex items-center gap-1 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-black disabled:opacity-50">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {saving ? 'Saving…' : active.status === 'RESOLVED' ? 'Resolved' : 'Resolve ticket'}
                </button>
              </form>
            </section>
          )}
        </div>
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-slate-400">No support tickets.</p>}
    </div>
  );
}
