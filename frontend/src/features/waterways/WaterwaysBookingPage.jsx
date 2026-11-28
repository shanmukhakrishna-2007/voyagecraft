import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Minus, Plus, Users } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useAuthStore from '../../shared/store/authStore';
import WaterwaysCabinMap from '../../shared/components/WaterwaysCabinMap';
import SavedTravelerChips from '../../shared/components/SavedTravelerChips';
import ModeCheckoutModal from '../booking/ModeCheckoutModal';

export function WaterwaysBookingPage() {
  const navigate = useNavigate();
  const { draft, setDraft } = useBookingDraftStore();
  const user = useAuthStore((s) => s.session?.user);

  const voyage = draft?.selectedVoyage;
  const inventoryId = voyage?.backendId || voyage?.id;

  // Initial count
  const initialCount = Math.min(6, Math.max(1, Number(draft?.searchParams?.travelers || 1)));
  const [ticketCount, setTicketCount] = useState(initialCount);

  // Dynamic passengers
  const [passengers, setPassengers] = useState(() => {
    return Array.from({ length: initialCount }, (_, idx) => ({
      name: idx === 0 ? user?.fullName || user?.name || '' : '',
      age: '',
      gender: '',
      idProof: '',
    }));
  });

  const [activePassengerIdx, setActivePassengerIdx] = useState(0);

  // Selected cabins / seats
  const [selectedUnits, setSelectedUnits] = useState(() => {
    if (draft?.waterBooking?.cabins?.length) return draft.waterBooking.cabins;
    if (draft?.waterBooking?.cabin?.unit) return [draft.waterBooking.cabin.unit];
    return [];
  });

  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [selectionError, setSelectionError] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const handleTicketCountChange = (newCount) => {
    const clamped = Math.min(6, Math.max(1, newCount));
    if (clamped === ticketCount) return;

    setTicketCount(clamped);
    setPassengers((prev) => {
      if (prev.length === clamped) return prev;
      if (prev.length > clamped) return prev.slice(0, clamped);
      const added = Array.from({ length: clamped - prev.length }, () => ({
        name: '',
        age: '',
        gender: '',
        idProof: '',
      }));
      return [...prev, ...added];
    });

    setSelectedUnits((prev) => (prev.length > clamped ? prev.slice(0, clamped) : prev));
    setSelectionError('');
    if (activePassengerIdx >= clamped) {
      setActivePassengerIdx(clamped - 1);
    }
  };

  const updatePassenger = (index, field, value) => {
    setPassengers((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    );
  };

  const handleSavedTravelerSelect = (traveler) => {
    const targetIdx =
      passengers[activePassengerIdx]?.name === ''
        ? activePassengerIdx
        : passengers.findIndex((p) => !p.name.trim()) !== -1
          ? passengers.findIndex((p) => !p.name.trim())
          : activePassengerIdx;

    updatePassenger(targetIdx, 'name', traveler.fullName || traveler.name || '');
    if (traveler.email && !email) setEmail(traveler.email);
    if (traveler.phone && !phone) setPhone(traveler.phone);
  };

  const handleToggleUnit = (unit) => {
    setSelectedUnits((prev) => {
      const exists = prev.some((u) => u.id === unit.id);
      if (exists) {
        setSelectionError('');
        return prev.filter((u) => u.id !== unit.id);
      }
      if (prev.length >= ticketCount) {
        setSelectionError(
          `Selected ${ticketCount} of ${ticketCount} seats — deselect one to change`,
        );
        return prev;
      }
      setSelectionError('');
      return [...prev, unit];
    });
  };

  const basePrice = Number(voyage?.price || voyage?.basePrice || 0);
  const unitsTotal = selectedUnits.reduce((sum, u) => {
    const mult = Number(u.priceMultiplier || 1);
    const fee = Number(u.extraFee || 0);
    return sum + basePrice * mult + fee;
  }, 0);

  const estimatedTotal = selectedUnits.length > 0 ? unitsTotal : basePrice * ticketCount;

  const handleContinue = (e) => {
    e.preventDefault();
    if (selectedUnits.length < ticketCount) {
      setSelectionError(
        `Please select ${ticketCount - selectedUnits.length} more cabin/seat(s) to match your ${ticketCount} passengers.`,
      );
      return;
    }

    if (passengers.some((p) => !p.name.trim())) {
      setSelectionError('Please enter a name for every passenger.');
      return;
    }

    setSelectionError('');
    setDraft({
      ...draft,
      waterBooking: {
        cabins: selectedUnits,
        cabinUnitIds: selectedUnits.map((u) => u.id),
        cabinUnitId: selectedUnits[0]?.id,
        cabin: {
          id: selectedUnits[0]?.id,
          name: selectedUnits.map((u) => u.unitLabel).join(', '),
          unit: selectedUnits[0],
        },
        passengers,
        guest: { email, phone },
      },
    });
    setCheckoutOpen(true);
  };

  return (
    <div data-mode="waterways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button
          onClick={() => navigate(-1)}
          className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Sailings
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-['Sora'] text-3xl font-bold">Select Cabins &amp; Manifest Details</h1>
            <p className="text-sm text-slate-600 mt-1">
              {voyage?.title || voyage?.name || 'Vessel Voyage'} · {voyage?.origin || 'Port A'} → {voyage?.destination || 'Port B'}
            </p>
          </div>

          {/* Stepper */}
          <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Users className="w-4 h-4 text-cyan-600" />
              <span>Passengers:</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={ticketCount <= 1}
                onClick={() => handleTicketCountChange(ticketCount - 1)}
                className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold disabled:opacity-40"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-['Space_Grotesk'] font-bold text-base w-5 text-center">
                {ticketCount}
              </span>
              <button
                type="button"
                disabled={ticketCount >= 6}
                onClick={() => handleTicketCountChange(ticketCount + 1)}
                className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleContinue} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Deck & Cabin Map */}
          <div className="lg:col-span-6 vc-card p-6 rounded-3xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-['Sora'] font-bold text-base">Vessel Deck &amp; Cabins</h2>
                <p className="text-xs text-slate-500">
                  Selected {selectedUnits.length} of {ticketCount} required cabins/seats
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {selectedUnits.length > 0 ? (
                  selectedUnits.map((u) => (
                    <span
                      key={u.id}
                      className="px-2.5 py-1 rounded-full bg-cyan-100 text-cyan-800 text-xs font-bold font-mono"
                    >
                      {u.unitLabel}
                    </span>
                  ))
                ) : (
                  <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">
                    No cabins selected
                  </span>
                )}
              </div>
            </div>

            <WaterwaysCabinMap
              inventoryId={inventoryId}
              selectedUnitIds={selectedUnits.map((u) => u.id)}
              maxSelect={ticketCount}
              onToggleUnit={handleToggleUnit}
            />

            {selectedUnits.length < ticketCount && (
              <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-3 text-xs font-semibold text-cyan-800">
                Please select {ticketCount - selectedUnits.length} more cabin/seat(s) to match your {ticketCount} passenger(s).
              </div>
            )}

            {selectionError && (
              <p role="alert" className="text-xs text-red-700 font-semibold bg-red-50 p-2.5 rounded-xl border border-red-200">
                {selectionError}
              </p>
            )}
          </div>

          {/* Passengers Column */}
          <div className="lg:col-span-6 space-y-5">
            <div className="vc-card p-6 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-['Sora'] font-bold text-base">Port Manifest &amp; Guests</h2>
                <span className="text-xs font-semibold text-slate-500">
                  {passengers.length} Guest{passengers.length > 1 ? 's' : ''}
                </span>
              </div>

              <SavedTravelerChips onSelect={handleSavedTravelerSelect} />

              <div className="space-y-3">
                {passengers.map((passenger, idx) => (
                  <div
                    key={idx}
                    onClick={() => setActivePassengerIdx(idx)}
                    className={`rounded-2xl border p-4 transition ${
                      activePassengerIdx === idx
                        ? 'border-cyan-500 bg-cyan-50/40 shadow-xs'
                        : 'border-slate-200 bg-white/70'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Guest {idx + 1} {idx === 0 ? '(Lead Manifest Contact)' : ''}
                      </span>
                      {selectedUnits[idx] && (
                        <span className="text-xs font-bold text-cyan-800 bg-cyan-100 px-2 py-0.5 rounded-md border border-cyan-300">
                          Cabin: {selectedUnits[idx].unitLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        required
                        value={passenger.name}
                        onChange={(e) => updatePassenger(idx, 'name', e.target.value)}
                        placeholder="Full Legal Name"
                        className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-cyan-500"
                      />
                      <input
                        type="number"
                        min="0"
                        max="120"
                        value={passenger.age}
                        onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                        placeholder="Age"
                        className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-cyan-500"
                      />
                      <input
                        value={passenger.idProof}
                        onChange={(e) => updatePassenger(idx, 'idProof', e.target.value)}
                        placeholder="ID / Passport Last 4"
                        className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Lead Contact Info */}
              <div className="pt-2 border-t border-slate-200/70">
                <p className="text-xs font-bold text-slate-700 mb-2">Manifest Dispatch &amp; Port Notifications</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email Address"
                    className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm"
                  />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Mobile Number (+91)"
                    className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm"
                  />
                </div>
              </div>

              {/* Total Fare Breakdown */}
              <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Fare ({ticketCount} passengers)</span>
                  <span className="font-['Space_Grotesk'] font-bold text-slate-900 text-base">
                    ₹{estimatedTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={selectedUnits.length !== ticketCount}
                className="w-full py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Review &amp; Pay ({selectedUnits.length} Cabin{selectedUnits.length > 1 ? 's' : ''}){' '}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </main>

      <Footer />
      <ModeCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        item={voyage}
        mode="WATERWAY"
        unitIds={selectedUnits.map((u) => u.id)}
        seatLabels={selectedUnits.map((u) => u.unitLabel)}
        travelersCount={passengers.length}
        passengerGenders={passengers.map((p) => p.gender)}
        initialContact={{ name: passengers[0]?.name || '', email, phone }}
        initialPassengerDetails={passengers}
        tripType={draft?.tripType || 'ONE_WAY'}
      />
    </div>
  );
}

export default WaterwaysBookingPage;
