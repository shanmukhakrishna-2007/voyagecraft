import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, Printer, ShieldCheck } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';

function parseJson(value, fallback) {
  if (value && typeof value === 'object') return value;
  if (typeof value !== 'string' || !value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function QRBoardingPassPage() {
  const { pnr } = useParams();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);
  const [loadedPnr, setLoadedPnr] = useState(null);
  const [error, setError] = useState('');
  const loading = loadedPnr !== pnr;

  useEffect(() => {
    let active = true;
    const request = pnr
      ? client.get(`/api/bookings/pnr/${encodeURIComponent(pnr)}`)
      : client.get('/api/bookings/my');

    request.then(({ data }) => {
      if (!active) return;
      setError('');
      if (pnr) {
        if (!data || typeof data !== 'object') throw new Error('Booking service returned an invalid ticket.');
        setBooking(data);
        return;
      }
      const rows = Array.isArray(data) ? data : data?.content;
      if (!Array.isArray(rows)) throw new Error('Booking service returned an invalid booking list.');
      setBooking(rows.find((row) => row.status === 'CONFIRMED') || null);
    }).catch((requestError) => {
      if (active) setError(getApiErrorMessage(requestError));
    }).finally(() => {
      if (active) setLoadedPnr(pnr);
    });

    return () => {
      active = false;
    };
  }, [pnr]);

  const seats = useMemo(() => {
    const value = parseJson(booking?.selectedSeatsJson, []);
    return Array.isArray(value) ? value : [];
  }, [booking?.selectedSeatsJson]);
  const seatPreferences = useMemo(
    () => parseJson(booking?.seatPreferencesJson, {}),
    [booking?.seatPreferencesJson],
  );
  const passengers = Array.isArray(seatPreferences.passengers) ? seatPreferences.passengers : [];
  const seatLabels = seats.map((seat) => seat.unitLabel || seat.seatLabel || seat.label).filter(Boolean);
  const supportAssisted = booking?.bookedByRole === 'ADMIN';

  return (
    <div data-mode="ticket" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-20 pt-28 sm:px-6">
        <div className="flex items-center justify-between print:hidden">
          <button onClick={() => navigate('/dashboard')} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Dashboard
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!booking}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            <Printer className="h-3.5 w-3.5" /> Print ticket
          </button>
        </div>

        <section className="vc-card space-y-5 rounded-3xl p-7">
          {loading ? (
            <p role="status" className="text-sm text-slate-600">Loading booking from VoyageCraft…</p>
          ) : error ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>
          ) : !booking ? (
            <div className="space-y-2">
              <h1 className="font-['Sora'] text-2xl font-bold">No confirmed ticket found</h1>
              <p className="text-sm text-slate-600">There is no confirmed booking to display.</p>
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-700">VoyageCraft e-ticket</p>
                  <h1 className="mt-1 font-['Sora'] text-2xl font-bold">Booking {booking.bookingReference}</h1>
                  <p className="mt-1 text-sm text-slate-600">{booking.status} · {booking.tripType || 'ONE_WAY'}</p>
                </div>
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-3">
                  <QRCodeSVG value={`${booking.bookingReference}:${seatLabels.join(',')}`} size={112} />
                </div>
              </header>

              {supportAssisted && (
                <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
                  <ShieldCheck className="h-4 w-4" /> Booked via Support Desk
                </p>
              )}

              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">Lead traveller</dt>
                  <dd className="mt-1 font-semibold">{booking.customerName || passengers[0]?.name || 'Not provided'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Contact email</dt>
                  <dd className="mt-1 font-semibold">{booking.customerEmail || 'Not provided'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Selected seats / units</dt>
                  <dd className="mt-1 font-semibold">{seatLabels.length ? seatLabels.join(', ') : 'Not returned by booking service'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Passengers</dt>
                  <dd className="mt-1 font-semibold">{booking.travelersCount}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Paid amount</dt>
                  <dd className="mt-1 font-semibold">{booking.currency || 'INR'} {Number(booking.paidAmount ?? booking.totalAmount ?? 0).toLocaleString('en-IN')}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Status</dt>
                  <dd className="mt-1 font-semibold">{booking.status}</dd>
                </div>
              </dl>

              {passengers.length > 0 && (
                <ul className="space-y-2 border-t border-slate-200 pt-4">
                  {passengers.map((passenger, index) => (
                    <li key={`${passenger.name || 'passenger'}-${index}`} className="rounded-xl bg-white/70 p-3 text-sm">
                      <strong>{passenger.name || 'Passenger'}</strong>
                      {passenger.age != null && ` · ${passenger.age}`}
                      {passenger.gender && ` · ${passenger.gender}`}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default QRBoardingPassPage;
