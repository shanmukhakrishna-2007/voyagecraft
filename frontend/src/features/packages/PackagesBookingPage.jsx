import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Tag } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useAuthStore from '../../shared/store/authStore';
import client, { getApiErrorMessage } from '../../shared/api/client';

export function PackagesBookingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { draft } = useBookingDraftStore();
  const user = useAuthStore((state) => state.session?.user);
  const pkg = draft?.selectedPackage || location.state?.pkg;
  const cfg = draft?.packageConfig || draft?.packageBooking || (location.state ? {
    travellers: location.state.travellers,
    departureDate: location.state.departureDate,
    total: location.state.totalAmount,
  } : null);
  const [leadName, setLeadName] = useState(user?.fullName || '');
  const [leadPhone, setLeadPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [instrument, setInstrument] = useState('');
  const [promo, setPromo] = useState('');
  const [promoValidation, setPromoValidation] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!pkg || !cfg) {
    return (
      <div data-mode="packages" className="min-h-screen bg-[#F4F7FB] text-slate-900">
        <Navbar />
        <main className="mx-auto max-w-3xl space-y-4 px-4 pb-20 pt-32">
          <h1 className="font-['Sora'] text-2xl font-bold">No package selected</h1>
          <p className="text-sm text-slate-600">Choose a package from live availability before checkout.</p>
          <button onClick={() => navigate('/packages')} className="rounded-xl mode-btn px-4 py-2 text-sm font-bold">Browse packages</button>
        </main>
        <Footer />
      </div>
    );
  }

  const baseTotal = Number(cfg?.total || cfg?.totalAmount || 0);
  const discount = promoValidation?.valid ? Number(promoValidation.discountAmount || 0) : 0;
  const total = Math.max(0, baseTotal - discount);

  const applyPromo = async () => {
    setPromoError('');
    setPromoValidation(null);
    if (!promo.trim()) {
      setPromoError('Enter a promo code.');
      return;
    }
    try {
      const { data } = await client.post('/api/payments/promos/validate', { code: promo.trim(), amount: baseTotal });
      setPromoValidation(data);
      if (!data?.valid) setPromoError(data?.message || 'Promo code is not valid.');
    } catch (requestError) {
      setPromoError(getApiErrorMessage(requestError));
    }
  };

  const handlePay = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const idempotencyKey = globalThis.crypto?.randomUUID?.();
      if (!idempotencyKey) throw new Error('Secure booking identifiers are unavailable in this browser.');
      const maskedInstrument = paymentMethod === 'CARD'
        ? `CARD ****${instrument.replace(/\D/g, '').slice(-4) || '0000'}`
        : paymentMethod === 'UPI' && instrument.includes('@')
          ? `${instrument.slice(0, 2)}***@${instrument.split('@').slice(1).join('@')}`
          : paymentMethod;
      const { data } = await client.post('/api/bookings', {
        bookingType: 'CURATED_PACKAGE',
        packageId: pkg.id,
        travelersCount: cfg.travellers,
        paymentMethod,
        idempotencyKey,
        customerName: leadName.trim(),
        customerPhone: leadPhone.trim(),
        promoCode: promoValidation?.valid ? promo.trim() : undefined,
        maskedInstrument,
      });
      if (!data?.bookingReference) throw new Error('Booking service returned no booking reference.');
      navigate(`/ticket/${encodeURIComponent(data.bookingReference)}`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div data-mode="packages" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-5xl space-y-6 px-4 pb-20 pt-28 sm:px-6">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" /> Back to package
        </button>
        <h1 className="font-['Sora'] text-3xl font-bold">Package Checkout</h1>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}

        <form onSubmit={handlePay} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="vc-card space-y-4 rounded-3xl p-6 lg:col-span-7">
            <h2 className="font-['Sora'] text-lg font-bold">Lead traveller details</h2>
            <input required value={leadName} onChange={(event) => setLeadName(event.target.value)} placeholder="Full name" className="w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-3 text-sm" />
            <input value={user?.email || ''} readOnly aria-label="Account email" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm" />
            <input value={leadPhone} onChange={(event) => setLeadPhone(event.target.value)} placeholder="Phone number" className="w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-3 text-sm" />
            <label className="block text-xs font-semibold text-slate-600">
              Payment method
              <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
                {['UPI', 'CARD', 'NETBANKING', 'WALLET'].map((method) => <option key={method} value={method}>{method}</option>)}
              </select>
            </label>
            {(paymentMethod === 'UPI' || paymentMethod === 'CARD') && (
              <input value={instrument} onChange={(event) => setInstrument(event.target.value)} placeholder={paymentMethod === 'UPI' ? 'UPI ID (optional)' : 'Card last four digits (optional)'} className="w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-3 text-sm" />
            )}
          </section>

          <aside className="vc-card h-fit space-y-4 rounded-3xl p-6 lg:col-span-5">
            <div>
              <h2 className="font-['Sora'] font-bold">{pkg.title}</h2>
              <p className="text-xs text-slate-500">{cfg.departureDate} · {cfg.travellers} travellers</p>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-3 h-3.5 w-3.5 text-slate-400" />
                <input value={promo} onChange={(event) => setPromo(event.target.value)} placeholder="Promo code" className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs" />
              </div>
              <button type="button" onClick={applyPromo} className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white">Validate</button>
            </div>
            {promoError && <p role="alert" className="text-xs text-red-700">{promoError}</p>}
            <div className="space-y-2 border-t border-slate-200/70 pt-3 text-xs text-slate-600">
              <div className="flex justify-between"><span>Package amount</span><span>₹{baseTotal.toLocaleString('en-IN')}</span></div>
              {discount > 0 && <div className="flex justify-between font-semibold text-emerald-700"><span>Validated discount</span><span>-₹{discount.toLocaleString('en-IN')}</span></div>}
              <div className="flex justify-between border-t border-slate-200/70 pt-2 text-base font-bold text-slate-900">
                <span>Payable</span><span className="font-['Space_Grotesk'] text-violet-700">₹{total.toLocaleString('en-IN')}</span>
              </div>
            </div>
            <button type="submit" disabled={loading} className="w-full rounded-2xl mode-btn py-3.5 text-sm font-bold disabled:opacity-50">
              {loading ? 'Booking package…' : `Pay ₹${total.toLocaleString('en-IN')}`}
            </button>
            <p className="flex items-center justify-center gap-1 text-[11px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Payment and inventory are processed by VoyageCraft services</p>
          </aside>
        </form>
      </main>
      <Footer />
    </div>
  );
}

export default PackagesBookingPage;
