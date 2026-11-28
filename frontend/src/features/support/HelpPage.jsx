import { useEffect, useState } from 'react';
import { LifeBuoy, Send, CheckCircle2 } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';

export function HelpPage() {
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [bookingReference, setBookingReference] = useState('');
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadTickets = async () => {
    try {
      const { data } = await client.get('/api/support/tickets');
      if (!Array.isArray(data)) throw new Error('Support service returned an invalid ticket list.');
      setTickets(data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      setTickets([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    client.get('/api/support/tickets')
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new Error('Support service returned an invalid ticket list.');
        setTickets(data);
      })
      .catch((requestError) => {
        setError(getApiErrorMessage(requestError));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice('');
    setError('');
    try {
      const { data } = await client.post('/api/support/tickets', { subject, message, bookingReference: bookingReference || null });
      setNotice(`Ticket submitted${data?.id ? ` (${data.id})` : ''}.`);
      setSubject('');
      setMessage('');
      setBookingReference('');
      await loadTickets();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-8">
        <div>
          <h1 className="font-['Sora'] text-3xl font-bold flex items-center gap-2.5">
            <LifeBuoy className="w-7 h-7 text-sky-600" /> Help &amp; Support Center
          </h1>
          <p className="text-xs text-slate-500 mt-1">Create and review support tickets linked to your account.</p>
        </div>

        <form onSubmit={handleSubmit} className="vc-card p-6 sm:p-8 rounded-3xl space-y-4">
          <h2 className="font-['Sora'] text-lg font-bold text-slate-900">Submit a Support Ticket</h2>
          {notice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {notice}
            </div>
          )}
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}
          <input
            value={bookingReference}
            onChange={(e) => setBookingReference(e.target.value)}
            placeholder="Booking reference (optional)"
            maxLength={40}
            className="w-full px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
          />
          <input
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject or Booking PNR (e.g. VC-AIR-9041)"
            className="w-full px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
          />
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe how we can help..."
            className="w-full px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
          />
          <button type="submit" disabled={submitting} className="px-6 py-3 rounded-2xl mode-btn font-bold text-xs flex items-center gap-1.5 disabled:opacity-50">
            <Send className="w-4 h-4" /> {submitting ? 'Submitting…' : 'Submit Ticket'}
          </button>
        </form>

        <section className="vc-card p-6 rounded-3xl space-y-4">
          <h2 className="font-['Sora'] text-lg font-bold">Your support tickets</h2>
          {loading && <p className="text-sm text-slate-500">Loading tickets…</p>}
          {!loading && !error && tickets.length === 0 && <p className="text-sm text-slate-500">No support tickets are available for this account.</p>}
          {tickets.map((ticket) => (
            <article key={ticket.id} className="rounded-2xl border border-slate-200 bg-white/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-slate-900">{ticket.subject}</h3>
                <span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-sky-800">{ticket.status || 'Status unavailable'}</span>
              </div>
              {ticket.bookingReference && <p className="mt-1 text-xs text-slate-500">Booking: {ticket.bookingReference}</p>}
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{ticket.message || ticket.description || 'No message returned.'}</p>
              {ticket.createdAt && <p className="mt-2 text-[11px] text-slate-500">{new Date(ticket.createdAt).toLocaleString()}</p>}
              {ticket.resolutionNotes && <p className="mt-2 border-t border-slate-100 pt-2 text-sm text-slate-700">Response: {ticket.resolutionNotes}</p>}
            </article>
          ))}
        </section>
      </main>

      <Footer />
    </div>
  );
}

export default HelpPage;