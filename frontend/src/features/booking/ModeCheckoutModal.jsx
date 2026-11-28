import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X, Clock, ShieldCheck, CheckCircle2,
  CreditCard, Smartphone, Building2, ArrowRight
} from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';
import useAuthStore from '../../shared/store/authStore';

export function ModeCheckoutModal({
  open,
  onClose,
  item,
  mode = 'AIRWAY',
  unitIds = [],
  seatLabels = [],
  passengerGenders = [],
  familyBooking = false,
  tripType = 'ONE_WAY',
  initialContact = {},
  initialPassengerDetails = [],
  bookingOptions = {},
}) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.session?.user);

  const [step, setStep] = useState(1);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [holdId, setHoldId] = useState(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);
  const [lockedTotal, setLockedTotal] = useState(null);
  const [seats, setSeats] = useState(Math.max(1, unitIds.length || 1));
  const [name, setName] = useState(initialContact.name || user?.fullName || user?.name || '');
  const [email, setEmail] = useState(initialContact.email || user?.email || '');
  const [phone, setPhone] = useState(initialContact.phone || '');
  const [passengerDetails, setPassengerDetails] = useState(
    initialPassengerDetails.length
      ? initialPassengerDetails
      : [{
        name: user?.fullName || user?.name || '',
        age: '',
        gender: passengerGenders[0] || '',
        berthPreference: '',
      }],
  );
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [instrument, setInstrument] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoValidation, setPromoValidation] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [coinsBalance, setCoinsBalance] = useState(0);
  const [coinsToRedeem, setCoinsToRedeem] = useState(0);
  const [walletError, setWalletError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !holdExpiresAt) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((new Date(holdExpiresAt).getTime() - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt, open]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    client.get('/api/payments/wallet')
      .then(({ data }) => {
        if (active) {
          setCoinsBalance(Number(data?.balance ?? 0));
          setWalletError('');
        }
      })
      .catch((err) => {
        if (active) setWalletError(getApiErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open || !item) return null;

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const seatCountOptions = unitIds.length ? [unitIds.length] : [1, 2, 3, 4, 5, 6];
  const unitPrice = Number(item.effectivePrice ?? item.basePrice ?? item.price);
  const total = lockedTotal == null ? unitPrice * seats : Number(lockedTotal);
  const promoDiscount = promoValidation?.valid ? Number(promoValidation.discountAmount || 0) : 0;
  const payableBeforeCoins = Math.max(0, total - promoDiscount);
  const maxCoins = Math.min(coinsBalance, payableBeforeCoins * 0.2);
  const coinRedemption = Math.min(Math.max(0, Number(coinsToRedeem) || 0), maxCoins);
  const payableTotal = Math.max(0, payableBeforeCoins - coinRedemption);

  const updatePassenger = (index, key, value) => {
    setPassengerDetails((current) => current.map((passenger, passengerIndex) => (
      passengerIndex === index ? { ...passenger, [key]: value } : passenger
    )));
  };

  const changeSeatCount = (count) => {
    setSeats(count);
    setPassengerDetails((current) => Array.from({ length: count }, (_, index) => (
      current[index] || {
        name: '',
        age: '',
        gender: passengerGenders[index] || '',
        berthPreference: '',
      }
    )));
  };

  const applyPromo = async () => {
    setPromoError('');
    setPromoValidation(null);
    if (!promoCode.trim()) {
      setPromoError('Enter a promo code.');
      return;
    }
    setPromoLoading(true);
    try {
      const { data } = await client.post('/api/payments/promos/validate', {
        code: promoCode.trim(),
        amount: total,
      });
      setPromoValidation(data);
      if (!data?.valid) setPromoError(data?.message || 'Promo code is not valid.');
    } catch (err) {
      setPromoError(getApiErrorMessage(err));
    } finally {
      setPromoLoading(false);
    }
  };

  const closeModal = async (skipRelease = false) => {
    if (holdId && !skipRelease) {
      setLoading(true);
      try {
        await client.post(`/api/bookings/holds/${holdId}/release`);
        setHoldId(null);
        setHoldExpiresAt(null);
        setLockedTotal(null);
      } catch (err) {
        setError(getApiErrorMessage(err));
        setLoading(false);
        return;
      }
      setLoading(false);
    }
    setSecondsLeft(600);
    setStep(1);
    setLockedTotal(null);
    setError('');
    setPromoCode('');
    setPromoValidation(null);
    setCoinsToRedeem(0);
    onClose();
  };

  const handleCreateSeatHold = async () => {
    setError('');
    if (passengerDetails.some((passenger) => !passenger.name.trim())) {
      setError('Enter a name for every passenger.');
      return;
    }
    if ((unitIds?.length || 0) > 0 && unitIds.length !== seats) {
      setError('Select one unit per passenger before continuing.');
      return;
    }
    setLoading(true);
    try {
      const inventoryId = item.backendId || item.id;
      if (!inventoryId) throw new Error('Selected inventory is missing its backend identifier.');
      const { data } = await client.post('/api/bookings/hold', {
        inventoryId,
        inventoryType: mode,
        unitIds: unitIds?.length ? unitIds : undefined,
        seatLabels: !unitIds?.length && seatLabels?.length ? seatLabels : undefined,
        unitsCount: seats,
        passengerGenders: passengerDetails.map((passenger, index) => passenger.gender || passengerGenders[index] || ''),
        passengers: passengerDetails.map((passenger) => ({
          name: passenger.name.trim(),
          age: passenger.age === '' ? null : Number(passenger.age),
          gender: passenger.gender || null,
          berthPreference: passenger.berthPreference || null,
        })),
        familyBooking,
        customerName: name.trim(),
        customerPhone: phone.trim(),
      });
      if (!data?.holdId || !data?.expiresAt) throw new Error('Booking service returned no seat hold details.');
      setHoldId(data.holdId);
      setHoldExpiresAt(data.expiresAt);
      setLockedTotal(data.totalAmount == null ? null : Number(data.totalAmount));
      setSecondsLeft(Math.max(0, Math.ceil((new Date(data.expiresAt).getTime() - Date.now()) / 1000)));
      setStep(3);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const releaseHoldAndGoBack = async () => {
    if (holdId) {
      setLoading(true);
      try {
        await client.post(`/api/bookings/holds/${holdId}/release`);
        setHoldId(null);
        setHoldExpiresAt(null);
        setLockedTotal(null);
        setSecondsLeft(600);
      } catch (err) {
        setError(getApiErrorMessage(err));
        setLoading(false);
        return;
      }
      setLoading(false);
    }
    setError('');
    setStep(2);
  };

  const handleCompleteBooking = async () => {
    setError('');
    setLoading(true);
    const idempotencyKey = `vc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      const inventoryId = item.backendId || item.id;
      if (!inventoryId) throw new Error('Selected inventory is missing its backend identifier.');
      if (!holdId || secondsLeft <= 0) throw new Error('The seat hold expired. Select seats again to continue.');
      if (passengerDetails.some((passenger) => !passenger.name.trim())) {
        throw new Error('Enter a name for every passenger.');
      }
      if ((unitIds?.length || 0) > 0 && unitIds.length !== seats) {
        throw new Error('Select one unit per passenger before continuing.');
      }

      const res = await client.post('/api/bookings', {
        bookingType: 'DIRECT_INVENTORY',
        inventoryId,
        inventoryType: mode,
        unitIds: unitIds?.length ? unitIds : undefined,
        seatLabels: !unitIds?.length && seatLabels?.length ? seatLabels : undefined,
        travelersCount: seats,
        paymentMethod,
        idempotencyKey,
        passengerGenders: passengerDetails.map((passenger, index) => passenger.gender || passengerGenders[index] || ''),
        passengers: passengerDetails.map((passenger) => ({
          name: passenger.name.trim(),
          age: passenger.age === '' ? null : Number(passenger.age),
          gender: passenger.gender || null,
          berthPreference: passenger.berthPreference || null,
        })),
        familyBooking,
        tripType,
        customerName: name.trim(),
        customerPhone: phone.trim(),
        promoCode: promoValidation?.valid ? promoCode.trim() : undefined,
        loyaltyRedemptionAmount: coinRedemption,
        maskedInstrument: paymentMethod === 'CARD' && instrument
          ? `CARD ****${instrument.slice(-4)}`
          : paymentMethod === 'UPI' && instrument.includes('@')
            ? `${instrument.slice(0, 2)}***@${instrument.split('@').slice(1).join('@')}`
            : paymentMethod,
        holdId,
        mealPlan: bookingOptions.mealPlan || undefined,
        stayOptions: bookingOptions.stayOptions || undefined,
        specialRequests: bookingOptions.specialRequests || undefined,
      });
      const bookingReference = res.data?.bookingReference;
      if (!bookingReference) throw new Error('Booking service returned no booking reference.');

      setHoldId(null);
      setHoldExpiresAt(null);
      closeModal(true);
      navigate(`/ticket/${bookingReference}`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white/95 backdrop-blur-2xl border border-white shadow-2xl overflow-hidden text-slate-900">
        {/* Top Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-sky-50 to-indigo-50 border-b border-slate-200/70 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">{mode} Express Checkout</p>
            <h2 className="font-['Sora'] font-bold text-base text-slate-900 truncate max-w-xs">
              {item.title || item.name}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-['Space_Grotesk'] text-xs font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {holdExpiresAt ? `${mins}:${secs}` : 'No hold'}
            </span>
            <button onClick={() => closeModal()} className="p-1.5 rounded-full hover:bg-slate-200/70 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3-Step Indicator */}
        <div className="px-6 pt-4 flex items-center justify-between text-xs">
          {['1. Seats', '2. Passenger', '3. Saga Pay'].map((label, idx) => {
            const num = idx + 1;
            const active = step >= num;
            return (
              <div key={label} className="flex items-center gap-1.5">
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center ${
                    active ? 'bg-sky-600 text-white' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {step > num ? <CheckCircle2 className="w-3.5 h-3.5" /> : num}
                </span>
                <span className={active ? 'font-bold text-slate-900' : 'text-slate-400'}>{label}</span>
              </div>
            );
          })}
        </div>

        {/* Step Body */}
        <div className="p-6 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Unit Fare</p>
                  <p className="font-['Space_Grotesk'] text-xl font-bold text-slate-900">
                    ₹{unitPrice.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-slate-600">Seats:</span>
                  <select
                    value={seats}
                    onChange={(e) => changeSeatCount(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-sm font-bold"
                  >
                    {seatCountOptions.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm font-bold pt-2 border-t border-slate-200/70">
                <span>Total Locked Fare</span>
                <span className="font-['Space_Grotesk'] text-xl text-sky-700">₹{total.toLocaleString('en-IN')}</span>
              </div>

              <button
                onClick={() => setStep(2)}
                className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                Continue to Passenger Details <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3.5">
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {passengerDetails.map((passenger, index) => (
                  <div key={`passenger-${index + 1}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <p className="text-xs font-bold text-slate-700">Passenger {index + 1}</p>
                    <input
                      required
                      value={passenger.name}
                      onChange={(e) => updatePassenger(index, 'name', e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min="0"
                        max="120"
                        value={passenger.age}
                        onChange={(e) => updatePassenger(index, 'age', e.target.value)}
                        placeholder="Age"
                        className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                      />
                      <select
                        value={passenger.gender}
                        onChange={(e) => updatePassenger(index, 'gender', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-sm"
                      >
                        <option value="">Gender (optional)</option>
                        <option value="FEMALE">Female</option>
                        <option value="MALE">Male</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <input
                      value={passenger.berthPreference}
                      onChange={(e) => updatePassenger(index, 'berthPreference', e.target.value)}
                      placeholder="Berth preference (optional)"
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                    />
                  </div>
                ))}
              </div>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Booking Contact Name"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email for E-Ticket"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
              />
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile Number (+91)"
                className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
              />
              <div className="flex gap-2 pt-2">
                <button onClick={() => setStep(1)} className="px-4 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs">
                  Back
                </button>
                <button
                  onClick={handleCreateSeatHold}
                  disabled={loading}
                  className="flex-1 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  {loading ? 'Locking seats…' : 'Lock Seats & Continue'} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'UPI', label: 'UPI', icon: Smartphone },
                  { id: 'CARD', label: 'Card', icon: CreditCard },
                  { id: 'NETBANKING', label: 'NetBank', icon: Building2 },
                  { id: 'WALLET', label: 'Wallet', icon: ShieldCheck },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1 text-xs font-bold transition ${
                      paymentMethod === m.id
                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <m.icon className="w-4 h-4" />
                    {m.label}
                  </button>
                ))}
              </div>

              {paymentMethod === 'UPI' && (
                <input
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}
                  placeholder="UPI ID (optional)"
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                />
              )}
              {paymentMethod === 'CARD' && (
                <input
                  inputMode="numeric"
                  maxLength={4}
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value.replace(/\D/g, '').slice(-4))}
                  placeholder="Card last four digits (optional)"
                  className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                />
              )}

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-700">Promo code</p>
                <div className="flex gap-2">
                  <input
                    value={promoCode}
                    onChange={(e) => {
                      setPromoCode(e.target.value);
                      setPromoValidation(null);
                      setPromoError('');
                    }}
                    placeholder="Enter code"
                    className="min-w-0 flex-1 px-3 py-2 rounded-lg bg-white border border-slate-200 text-sm"
                  />
                  <button
                    type="button"
                    onClick={applyPromo}
                    disabled={promoLoading}
                    className="px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {promoLoading ? 'Checking…' : 'Apply'}
                  </button>
                </div>
                {promoError && <p className="text-xs text-red-700">{promoError}</p>}
                {promoValidation?.valid && (
                  <p className="text-xs text-emerald-700">
                    Promo applied: −₹{promoDiscount.toLocaleString('en-IN')}
                  </p>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-700">VoyageCoins</p>
                  <span className="text-xs text-slate-600">Balance: ₹{coinsBalance.toLocaleString('en-IN')}</span>
                </div>
                {walletError && <p className="text-xs text-red-700">{walletError}</p>}
                <label className="block text-xs text-slate-600">
                  Redeem up to ₹{maxCoins.toLocaleString('en-IN', { maximumFractionDigits: 2 })} (maximum 20%)
                  <input
                    type="number"
                    min="0"
                    max={maxCoins}
                    step="0.01"
                    value={coinsToRedeem}
                    onChange={(e) => setCoinsToRedeem(Math.min(maxCoins, Math.max(0, Number(e.target.value) || 0)))}
                    className="mt-1 w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-sm"
                  />
                </label>
              </div>

              <div className="space-y-1 rounded-xl border border-slate-200 p-3 text-xs">
                <div className="flex justify-between"><span>Fare</span><span>₹{total.toLocaleString('en-IN')}</span></div>
                {promoDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>Promo discount</span><span>−₹{promoDiscount.toLocaleString('en-IN')}</span></div>
                )}
                {coinRedemption > 0 && (
                  <div className="flex justify-between text-sky-700"><span>VoyageCoins</span><span>−₹{coinRedemption.toLocaleString('en-IN')}</span></div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-1 font-bold">
                  <span>Due now</span><span>₹{payableTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button onClick={releaseHoldAndGoBack} className="px-4 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs">
                  Back
                </button>
                <button
                  onClick={handleCompleteBooking}
                  disabled={loading || payableTotal < 0}
                  className="flex-1 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-md disabled:opacity-50"
                >
                  {loading ? 'Executing Booking Saga...' : `Pay ₹${payableTotal.toLocaleString('en-IN')} & Confirm`}
                </button>
              </div>

              <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Optimistic @Version Lock &amp; Idempotent Pay
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ModeCheckoutModal;