import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Star, BedDouble, Users } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import client, { getApiErrorMessage } from '../../shared/api/client';
import { calcNights } from './staysData';

export function StaysDetailsPage() {
  const { hotelId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { draft, setDraft } = useBookingDraftStore();
  const [stay, setStay] = useState(null);
  const [units, setUnits] = useState([]);
  const [selectedUnit, setSelectedUnit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const checkIn = params.get('checkIn') || draft?.staySearch?.checkIn || '';
  const checkOut = params.get('checkOut') || draft?.staySearch?.checkOut || '';
  const nights = calcNights(checkIn, checkOut);
  const details = stay?.modeDetails || {};
  const images = useMemo(() => Array.isArray(details.images) ? details.images : [], [details.images]);

  useEffect(() => {
    let active = true;
    Promise.all([
      client.get(`/api/inventory/${encodeURIComponent(hotelId)}`),
      client.get(`/api/inventory/${encodeURIComponent(hotelId)}/units`),
    ]).then(([itemResponse, unitsResponse]) => {
      if (!active) return;
      if (!Array.isArray(unitsResponse.data)) throw new Error('Inventory service returned an invalid room list.');
      setStay(itemResponse.data);
      setUnits(unitsResponse.data);
      setSelectedUnit(unitsResponse.data.find((unit) => unit.status === 'AVAILABLE') || null);
    }).catch((requestError) => {
      if (active) setError(getApiErrorMessage(requestError));
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [hotelId]);

  const handleBook = () => {
    if (!stay || !selectedUnit) return;
    setDraft({
      ...draft,
      mode: 'ACCOMMODATION',
      stay: {
        id: String(stay.id),
        backendId: stay.id,
        name: stay.title,
        city: stay.destination,
        locality: stay.origin || stay.destination,
        basePrice: Number(stay.basePrice || 0),
        effectivePrice: Number(stay.effectivePrice ?? stay.basePrice ?? 0),
      },
      stayBooking: { unit: selectedUnit },
      staySearch: { ...(draft?.staySearch || {}), checkIn, checkOut, nights, rooms: 1, adults: 1 },
    });
    navigate('/stays/booking');
  };

  return (
    <div data-mode="stays" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl space-y-8 px-4 pb-20 pt-28 sm:px-6">
        <button onClick={() => navigate('/stays/results')} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to stays
        </button>
        {loading && <p role="status" className="text-sm text-slate-600">Loading live accommodation details…</p>}
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
        {!loading && !error && !stay && <p className="text-sm text-slate-600">This accommodation was not found.</p>}

        {stay && (
          <>
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="mb-1 flex items-center gap-1.5 text-amber-500">
                  {Array.from({ length: Math.min(Number(details.stars || 0), 5) }).map((_, index) => <Star key={index} className="h-3.5 w-3.5 fill-current" />)}
                  {details.propertyType && <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">{details.propertyType}</span>}
                </div>
                <h1 className="font-['Sora'] text-3xl font-bold text-slate-900 sm:text-4xl">{stay.title}</h1>
                <p className="mt-1 flex items-center gap-1 text-sm text-slate-600"><MapPin className="h-4 w-4 text-rose-600" /> {stay.origin ? `${stay.origin}, ` : ''}{stay.destination}</p>
              </div>
              {details.rating != null && <div className="vc-card rounded-2xl px-4 py-3 text-right"><span className="text-xs text-slate-500">Guest rating</span><p className="font-['Space_Grotesk'] text-2xl font-bold text-emerald-700">{details.rating} / 5</p></div>}
            </header>

            {images.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="h-80 overflow-hidden rounded-3xl border border-white shadow-md lg:col-span-8 sm:h-[420px]"><img src={images[0]} alt={stay.title} className="h-full w-full object-cover" /></div>
                <div className="grid grid-cols-3 gap-3 lg:col-span-4 lg:grid-cols-1">
                  {images.slice(1, 4).map((image) => <div key={image} className="h-24 overflow-hidden rounded-2xl border border-white lg:h-[132px]"><img src={image} alt="" className="h-full w-full object-cover" /></div>)}
                </div>
              </div>
            ) : <p className="rounded-xl border border-slate-200 bg-white/70 p-4 text-sm text-slate-600">No property photos are available from the inventory service.</p>}

            {details.description && <p className="max-w-4xl text-sm leading-relaxed text-slate-600">{details.description}</p>}
            <section className="space-y-4">
              <h2 className="font-['Sora'] text-2xl font-bold text-slate-900">Available rooms ({nights} nights)</h2>
              {units.length ? units.map((unit) => {
                const available = unit.status === 'AVAILABLE';
                const selected = selectedUnit?.id === unit.id;
                return (
                  <article key={unit.id} className={`vc-card grid grid-cols-1 gap-5 rounded-3xl p-5 lg:grid-cols-12 ${selected ? 'border-rose-400' : ''}`}>
                    <div className="space-y-2 lg:col-span-8">
                      <h3 className="font-['Sora'] text-lg font-bold text-slate-900">{unit.unitLabel}</h3>
                      <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                        <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5 text-rose-600" />{unit.seatType || unit.unitTier || 'Room'}</span>
                        {unit.deck && <span>{unit.deck}</span>}
                        {unit.coachClass && <span>{unit.coachClass}</span>}
                        <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5 text-rose-600" />Availability: {unit.status}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-3 lg:col-span-4 lg:justify-end">
                      <span className="font-['Space_Grotesk'] text-lg font-bold text-slate-900">₹{Number(stay.effectivePrice ?? stay.basePrice ?? 0).toLocaleString('en-IN')}<small className="ml-1 text-xs font-normal text-slate-500">/ night</small></span>
                      <button disabled={!available} onClick={() => setSelectedUnit(unit)} className={`rounded-xl px-4 py-2.5 text-xs font-bold ${selected ? 'bg-rose-700 text-white' : 'mode-btn'} disabled:cursor-not-allowed disabled:opacity-40`}>{available ? selected ? 'Selected' : 'Select room' : unit.status}</button>
                    </div>
                  </article>
                );
              }) : <p className="text-sm text-slate-500">No room units are available.</p>}
              <button disabled={!selectedUnit} onClick={handleBook} className="rounded-xl mode-btn px-5 py-3 text-sm font-bold disabled:opacity-50">Continue with selected room</button>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default StaysDetailsPage;
