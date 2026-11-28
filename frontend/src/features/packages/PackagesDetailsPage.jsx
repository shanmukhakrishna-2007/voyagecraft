import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Calendar, MapPin, Minus, Plus, ArrowLeft, Users, CheckCircle2, Image as ImageIcon, X } from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';

export function PackagesDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const draft = useBookingDraftStore((s) => s.draft);
  const setDraft = useBookingDraftStore((s) => s.setDraft);

  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [departureDate, setDepartureDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 4);
    return d.toISOString().split('T')[0];
  });
  const [travellers, setTravellers] = useState(1);
  const [lightboxImg, setLightboxImg] = useState(null);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError('');
    client
      .get(`/api/packages/${encodeURIComponent(id)}`)
      .then(({ data }) => {
        if (active) setPkg(data);
      })
      .catch((err) => {
        if (active) setError(getApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const placePhotos = useMemo(() => {
    if (!pkg) return [];
    const gallery = Array.isArray(pkg.placeGallery) ? pkg.placeGallery : [];
    const legPhotos = (pkg.legs || [])
      .filter((l) => l.placeImageUrl)
      .map((l) => ({
        placeName: l.placeName || l.legTitle,
        imageUrl: l.placeImageUrl,
        caption: l.notes || '',
      }));
    return [...gallery, ...legPhotos];
  }, [pkg]);

  const maxTravellers = Math.max(1, Math.min(6, Number(pkg?.remainingSlots ?? 6)));
  const unitPrice = Number(pkg?.finalPrice || pkg?.basePrice || 0);
  const total = unitPrice * travellers;
  const isBookable = Boolean(
    pkg?.legs?.length &&
      ['ACTIVE', 'SEASONAL_PROMO', 'PUBLISHED'].includes(pkg?.status) &&
      Number(pkg?.remainingSlots ?? 1) > 0
  );

  const handleBook = () => {
    if (!pkg || !isBookable) return;
    setDraft({
      ...draft,
      selectedPackage: pkg,
      packageConfig: {
        packageId: pkg.id,
        departureDate,
        travellers,
        total,
      },
      packageBooking: {
        packageId: pkg.id,
        departureDate,
        travellers,
        totalAmount: total,
      },
    });
    navigate('/packages/booking', {
      state: { pkg, departureDate, travellers, totalAmount: total },
    });
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-20 text-sm text-slate-600">
        Loading package details...
      </div>
    );
  }

  if (error || !pkg) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 space-y-4">
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || 'Package not found.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/packages')}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
        >
          Back to Packages
        </button>
      </div>
    );
  }

  return (
    <div data-mode="packages" className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <button
        type="button"
        onClick={() => navigate('/packages')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Packages
      </button>

      {/* Hero Cover + Included Legs */}
      <div className="vc-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[360px] bg-gradient-to-br from-violet-100 via-sky-100 to-indigo-100">
          {pkg.coverImageUrl ? (
            <img src={pkg.coverImageUrl} alt={pkg.title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
              <ImageIcon className="w-10 h-10 text-violet-400 mb-2" />
              <p className="font-['Sora'] text-xl font-bold text-slate-800">{pkg.destination}</p>
              <p className="text-xs text-slate-500 mt-1">{pkg.durationDays} Days Curated Itinerary</p>
            </div>
          )}
          {pkg.promoBadge && (
            <span className="absolute top-4 left-4 px-3.5 py-1 rounded-full bg-violet-600 text-white text-xs font-bold shadow">
              {pkg.promoBadge}
            </span>
          )}
        </div>

        <div className="lg:col-span-6 p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-600 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" /> {pkg.destination} · {pkg.durationDays} Days
            </span>
            <span className="px-3 py-1 rounded-full bg-violet-50 text-violet-700 text-xs font-bold">
              {pkg.remainingSlots} slots left
            </span>
          </div>

          <h1 className="font-['Sora'] text-2xl sm:text-3xl font-bold text-slate-900">{pkg.title}</h1>

          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {(pkg.legs || []).map((leg) => (
              <div key={leg.id} className="rounded-2xl border border-slate-200/80 bg-white/85 p-3.5 flex items-center gap-3">
                {leg.placeImageUrl && (
                  <img
                    src={leg.placeImageUrl}
                    alt={leg.placeName || leg.legTitle}
                    onClick={() => setLightboxImg({ imageUrl: leg.placeImageUrl, placeName: leg.placeName || leg.legTitle, caption: leg.notes })}
                    className="w-14 h-14 rounded-xl object-cover cursor-pointer border border-slate-200 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{leg.legTitle}</p>
                  {leg.notes && <p className="text-[11px] text-slate-500">{leg.notes}</p>}
                  {leg.liveAvailableUnits != null && (
                    <p className="text-[11px] font-semibold text-emerald-700 mt-0.5 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> {leg.liveAvailableUnits} units currently available
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Places Included Photo Gallery */}
      {placePhotos.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-['Sora'] text-xl font-bold text-slate-900">
            Places Included in This Package
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {placePhotos.map((photo, idx) => (
              <div
                key={idx}
                onClick={() => setLightboxImg(photo)}
                className="vc-card rounded-2xl overflow-hidden cursor-pointer group"
              >
                <div className="h-48 w-full overflow-hidden bg-slate-100">
                  <img
                    src={photo.imageUrl}
                    alt={photo.placeName}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                </div>
                <div className="p-3.5">
                  <p className="text-sm font-bold text-slate-900">{photo.placeName}</p>
                  {photo.caption && <p className="text-xs text-slate-500 mt-0.5">{photo.caption}</p>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Details + Booking Box */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 vc-card rounded-3xl p-6 sm:p-8 space-y-3">
          <h2 className="font-['Sora'] text-xl font-bold text-slate-900">Package details</h2>
          <p className="text-sm text-slate-700 leading-relaxed">{pkg.summary}</p>
          <p className="text-xs text-slate-500">
            Package availability and included services are supplied live by package-service.
          </p>
        </div>

        <div className="lg:col-span-5 vc-card rounded-3xl p-6 sm:p-8 space-y-4">
          <h2 className="font-['Sora'] text-xl font-bold text-slate-900">Book this package</h2>

          <div>
            <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-violet-600" /> Departure date
            </label>
            <input
              type="date"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm text-slate-900"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/85 p-3.5">
            <span className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Users className="h-4 w-4 text-violet-600" /> Travellers
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={travellers <= 1}
                onClick={() => setTravellers((count) => Math.max(1, count - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="font-['Space_Grotesk'] font-bold">{travellers}</span>
              <button
                type="button"
                disabled={travellers >= maxTravellers}
                onClick={() => setTravellers((count) => Math.min(maxTravellers, count + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500">Total ({travellers} pax)</span>
            <span className="font-['Space_Grotesk'] text-2xl font-bold text-violet-700">
              ₹{total.toLocaleString('en-IN')}
            </span>
          </div>

          <button
            type="button"
            disabled={!isBookable}
            onClick={handleBook}
            className="w-full rounded-2xl mode-btn py-3.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
          >
            Proceed to Package Checkout
          </button>
        </div>
      </div>

      {/* Lightbox Preview */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="max-w-3xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl">
            <div className="relative">
              <img src={lightboxImg.imageUrl} alt={lightboxImg.placeName} className="w-full max-h-[70vh] object-cover" />
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                className="absolute top-3 right-3 p-2 rounded-full bg-slate-900/75 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4">
              <p className="font-['Sora'] font-bold text-slate-900">{lightboxImg.placeName}</p>
              {lightboxImg.caption && <p className="text-xs text-slate-600 mt-1">{lightboxImg.caption}</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PackagesDetailsPage;