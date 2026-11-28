import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, CheckCircle2, Radio, ArrowLeft } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';

export function RailwaysPnrPage() {
  const navigate = useNavigate();
  const [reference, setReference] = useState('');
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCheck = async (event) => {
    event.preventDefault();
    if (!reference.trim()) {
      setError('Enter a booking reference.');
      setBooking(null);
      return;
    }
    setLoading(true);
    setError('');
    setBooking(null);
    try {
      const { data } = await client.get(`/api/bookings/pnr/${encodeURIComponent(reference.trim())}`);
      if (!data || typeof data !== 'object') throw new Error('Booking service returned an invalid response.');
      setBooking(data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div data-mode="railways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-6 px-4 pb-20 pt-28 sm:px-6">
        <button onClick={() => navigate('/railways')} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to Railways
        </button>
        <div>
          <h1 className="font-['Sora'] text-3xl font-bold">Booking Reference Status</h1>
          <p className="mt-1 text-xs text-slate-500">Look up booking details returned by the VoyageCraft booking service.</p>
        </div>
        <form onSubmit={handleCheck} className="vc-card flex flex-wrap gap-3 rounded-2xl p-4">
          <input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Enter booking reference" className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-white/90 px-4 py-3 font-['Space_Grotesk'] text-sm font-bold focus:border-emerald-500 focus:outline-none" />
          <button type="submit" disabled={loading} className="flex items-center gap-1.5 rounded-xl mode-btn px-6 py-3 text-xs font-bold disabled:opacity-50">
            <Search className="h-4 w-4" /> {loading ? 'Checking…' : 'Check booking'}
          </button>
        </form>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {booking && (
          <section className="vc-card space-y-5 rounded-3xl p-6">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div>
                <p className="font-['Space_Grotesk'] text-lg font-bold text-slate-900">{booking.bookingReference}</p>
                <p className="text-xs text-slate-600">{booking.bookingType} · {booking.tripType || 'ONE_WAY'}</p>
              </div>
              <span className="flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" /> {booking.status}
              </span>
            </header>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">Passengers</dt><dd className="font-semibold">{booking.travelersCount}</dd></div>
              <div><dt className="text-xs text-slate-500">Amount paid</dt><dd className="font-semibold">{booking.currency || 'INR'} {Number(booking.paidAmount || 0).toLocaleString('en-IN')}</dd></div>
              <div><dt className="text-xs text-slate-500">Booking created</dt><dd className="font-semibold">{booking.createdAt ? new Date(booking.createdAt).toLocaleString() : 'Not returned'}</dd></div>
            </dl>
            {(booking.legs || []).length ? (
              <div className="space-y-2">
                {booking.legs.map((leg) => <article key={leg.id} className="rounded-xl border border-slate-200 bg-white/80 p-3 text-xs"><p className="font-bold">{leg.inventoryType} · {leg.legStatus}</p><p className="mt-1 text-slate-500">Inventory {leg.inventoryId} · {leg.unitIds?.length || 0} units</p></article>)}
              </div>
            ) : <p className="text-sm text-slate-500">No itinerary legs were returned.</p>}
            <div className="flex flex-wrap justify-between gap-3 border-t border-slate-200/70 pt-4">
              <p className="text-xs text-slate-500">Train chart and live running updates are not provided by this booking endpoint.</p>
              <button onClick={() => navigate(`/ticket/${encodeURIComponent(booking.bookingReference)}`)} className="flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"><Radio className="h-3.5 w-3.5" /> View e-ticket</button>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default RailwaysPnrPage;
