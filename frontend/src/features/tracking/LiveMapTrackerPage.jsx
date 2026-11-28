import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Radio, Clock, MapPin } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useAuthStore from '../../shared/store/authStore';
import client, { GATEWAY_URL, getApiErrorMessage } from '../../shared/api/client';

export function LiveMapTrackerPage() {
  const { pnr } = useParams();
  const navigate = useNavigate();
  const accessToken = useAuthStore((state) => state.session?.accessToken);
  const [booking, setBooking] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [loading, setLoading] = useState(Boolean(pnr));
  const [error, setError] = useState(pnr ? '' : 'A booking reference is required to track a trip.');
  const [streamStatus, setStreamStatus] = useState('connecting');

  useEffect(() => {
    let active = true;
    if (!pnr) return undefined;
    client.get(`/api/bookings/pnr/${encodeURIComponent(pnr)}`)
      .then(({ data }) => {
        if (active) setBooking(data);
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
  }, [pnr]);

  useEffect(() => {
    if (!booking?.id || !accessToken) return undefined;
    const controller = new AbortController();
    const readStream = async () => {
      try {
        const response = await fetch(`${GATEWAY_URL}/api/bookings/${encodeURIComponent(booking.id)}/stream`, {
          headers: { Authorization: `Bearer ${accessToken}`, Accept: 'text/event-stream' },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          throw new Error(`Booking updates returned HTTP ${response.status}.`);
        }
        setStreamStatus('connected');
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let pending = '';
        while (active && !controller.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          pending += decoder.decode(value, { stream: true });
          const frames = pending.split(/\r?\n\r?\n/);
          pending = frames.pop() || '';
          for (const frame of frames) {
            const dataLine = frame.split(/\r?\n/).find((line) => line.startsWith('data:'));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(5).trim());
              if (payload.status) setBooking((current) => current ? { ...current, status: payload.status } : current);
              if (payload.message) setStatusMessage(payload.message);
            } catch {
              setStreamStatus('unavailable');
            }
          }
        }
      } catch {
        if (!controller.signal.aborted) setStreamStatus('unavailable');
      }
    };
    let active = true;
    readStream();
    return () => {
      active = false;
      controller.abort();
    };
  }, [booking?.id, accessToken]);

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 pb-20 pt-28 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button onClick={() => navigate(-1)} className="mb-1 flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900">
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <h1 className="font-['Sora'] text-3xl font-bold">
              Booking Tracker {pnr && <span className="text-sky-600">— {pnr}</span>}
            </h1>
          </div>
          {booking && (
            <span className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold ${streamStatus === 'connected' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
              <Radio className="h-3.5 w-3.5" /> {streamStatus === 'connected' ? 'Booking updates connected' : 'Live updates unavailable'}
            </span>
          )}
        </div>

        {loading && <p role="status" className="text-sm text-slate-600">Loading booking status…</p>}
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {booking && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <section className="vc-card space-y-5 rounded-3xl p-6 lg:col-span-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Booking reference</p>
                  <h2 className="font-['Space_Grotesk'] text-xl font-bold">{booking.bookingReference || pnr}</h2>
                </div>
                <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">{booking.status}</span>
              </div>
              <div className="space-y-3">
                {(booking.legs || []).map((leg, index) => (
                  <article key={leg.id || `${leg.inventoryId}-${index}`} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/85 p-4">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-emerald-600" />
                      <div>
                        <p className="text-sm font-semibold">{leg.inventoryType || 'Trip segment'}</p>
                        <p className="text-xs text-slate-500">Inventory {leg.inventoryId}</p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold">{leg.legStatus || '—'}</span>
                  </article>
                ))}
                {!booking.legs?.length && <p className="text-sm text-slate-500">No itinerary legs were returned for this booking.</p>}
              </div>
            </section>
            <aside className="vc-card space-y-4 rounded-3xl p-6 lg:col-span-5">
              <h2 className="font-['Sora'] text-lg font-bold">Latest booking update</h2>
              <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/85 p-4">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                <div>
                  <p className="text-sm font-semibold">{statusMessage || `Current status: ${booking.status}`}</p>
                  <p className="mt-1 text-xs text-slate-500">{booking.createdAt ? new Date(booking.createdAt).toLocaleString() : 'Timestamp unavailable'}</p>
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Vehicle location and ETA are not provided by the connected booking service; no simulated telemetry is shown.
              </p>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default LiveMapTrackerPage;
