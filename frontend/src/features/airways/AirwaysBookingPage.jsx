import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Minus, Plus, Sparkles, Users } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useAuthStore from '../../shared/store/authStore';
import AirwaysSeatMap from '../../shared/components/AirwaysSeatMap';
import SavedTravelerChips from '../../shared/components/SavedTravelerChips';
import ModeCheckoutModal from '../booking/ModeCheckoutModal';

const ADDONS = [
  { id: 'meal', label: 'Chef Veg / Non-Veg Meal', price: 450 },
  { id: 'bag', label: 'Extra 10kg Baggage', price: 1199 },
  { id: 'lounge', label: 'Airport Lounge Access', price: 999 },
  { id: 'ins', label: 'Travel Insurance Shield', price: 249 },
];

export function AirwaysBookingPage() {
  const navigate = useNavigate();
  const { draft, setDraft } = useBookingDraftStore();
  const user = useAuthStore((s) => s.session?.user);

  const flight = draft?.selectedFlight;
  const inventoryId = flight?.backendId || flight?.id;

  // Initialize traveler count from search params or 1
  const initialCount = Math.min(6, Math.max(1, Number(draft?.searchParams?.travelers || 1)));
  const [ticketCount, setTicketCount] = useState(initialCount);

  // Dynamic passengers list
  const [passengers, setPassengers] = useState(() => {
    return Array.from({ length: initialCount }, (_, idx) => ({
      name: idx === 0 ? user?.fullName || user?.name || '' : '',
      age: '',
      gender: '',
    }));
  });

  const [activePassengerIdx, setActivePassengerIdx] = useState(0);

  // Contact details
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');

  // Multi-seat selection
  const [selectedUnits, setSelectedUnits] = useState(() => {
    if (draft?.airBooking?.seatUnits?.length) return draft.airBooking.seatUnits;
    if (draft?.airBooking?.seatUnit) return [draft.airBooking.seatUnit];
    return [];
  });

  const [selectedAddons, setSelectedAddons] = useState([]);
  const [selectionError, setSelectionError] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Handle ticket count changes (1 to 6)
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
      }));
      return [...prev, ...added];
    });

    // Auto-trim selected seats if count decreased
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
    // Fill active passenger or first empty passenger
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

  const toggleAddon = (id) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  // Toggle seat unit
  const handleToggleUnit = (unit) => {
    setSelectedUnits((prev) => {
      const exists = prev.some((u) => u.id === unit.id);
      if (exists) {
        setSelectionError('');
        return prev.filter((u) => u.id !== unit.id);
      }
      if (prev.length >= ticketCount) {
        setSelectionError(`Selected ${ticketCount} of ${ticketCount} seats — deselect one to change`);
        return prev;
      }
      setSelectionError('');
      return [...prev, unit];
    });
  };

  // Total fare calculation across ALL selected units + addons
  const basePrice = Number(flight?.price || flight?.basePrice || 0);
  const addonsTotal = ADDONS.filter((a) => selectedAddons.includes(a.id)).reduce(
    (sum, a) => sum + a.price,
    0,
  );

  const unitsTotal = selectedUnits.reduce((sum, u) => {
    const mult = Number(u.priceMultiplier || 1);
    const fee = Number(u.extraFee || 0);
    return sum + basePrice * mult + fee;
  }, 0);

  // If seats are not yet selected, estimate with basePrice * ticketCount
  const estimatedTotal =
    (selectedUnits.length > 0 ? unitsTotal : basePrice * ticketCount) + addonsTotal;

  const handleContinue = (e) => {
    e.preventDefault();
    if (selectedUnits.length < ticketCount) {
      setSelectionError(
        `Please select ${ticketCount - selectedUnits.length} more seat(s) to match your ${ticketCount} passengers.`,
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
      airBooking: {
        seats: selectedUnits.map((u) => u.unitLabel).join(', '),
        seatUnits: selectedUnits,
        seatUnitId: selectedUnits[0]?.id,
        seatUnit: selectedUnits[0],
        addons: ADDONS.filter((a) => selectedAddons.includes(a.id)),
        passengers,
        contact: { email, phone },
      },
    });
    setCheckoutOpen(true);
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button
          onClick={() => navigate(-1)}
          className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Flight Details
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-['Sora'] text-3xl font-bold">Flight Seat Selection &amp; Passengers</h1>
            <p className="text-sm text-slate-600 mt-1">
              {flight?.title || flight?.name || 'Selected Flight'} · {flight?.origin || 'Origin'} → {flight?.destination || 'Destination'}
            </p>
          </div>

          {/* Ticket / Passenger Count Stepper (1 to 6) */}
          <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Users className="w-4 h-4 text-sky-600" />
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
          {/* Seat Map Column */}
          <div className="lg:col-span-6 vc-card p-6 rounded-3xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-['Sora'] font-bold text-base">Cabin Fuselage Seat Map</h2>
                <p className="text-xs text-slate-500">
                  Selected {selectedUnits.length} of {ticketCount} required seats
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {selectedUnits.length > 0 ? (
                  selectedUnits.map((u) => (
                    <span
                      key={u.id}
                      className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold font-mono"
                    >
                      {u.unitLabel}
                    </span>
                  ))
                ) : (
                  <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">
                    No seats selected
                  </span>
                )}
              </div>
            </div>

            <AirwaysSeatMap
              inventoryId={inventoryId}
              selectedUnitIds={selectedUnits.map((u) => u.id)}
              maxSelect={ticketCount}
              onToggleUnit={handleToggleUnit}
            />

            {selectedUnits.length < ticketCount && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs font-semibold text-sky-800">
                Please select {ticketCount - selectedUnits.length} more seat(s) to match your {ticketCount} passenger(s).
              </div>
            )}

            {selectionError && (
              <p role="alert" className="text-xs text-red-700 font-semibold bg-red-50 p-2.5 rounded-xl border border-red-200">
                {selectionError}
              </p>
            )}
          </div>

          {/* Passenger & Add-ons Column */}
          <div className="lg:col-span-6 space-y-5">
            <div className="vc-card p-6 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-['Sora'] font-bold text-base">Passenger Information</h2>
                <span className="text-xs font-semibold text-slate-500">
                  {passengers.length} Traveller{passengers.length > 1 ? 's' : ''}
                </span>
              </div>

              <SavedTravelerChips onSelect={handleSavedTravelerSelect} />

              {/* Dynamic passenger input cards */}
              <div className="space-y-3">
                {passengers.map((passenger, idx) => (
                  <div
                    key={idx}
                    onClick={() => setActivePassengerIdx(idx)}
                    className={`rounded-2xl border p-4 transition ${
                      activePassengerIdx === idx
                        ? 'border-sky-500 bg-sky-50/40 shadow-xs'
                        : 'border-slate-200 bg-white/70'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Passenger {idx + 1} {idx === 0 ? '(Lead Contact)' : ''}
                      </span>
                      {selectedUnits[idx] && (
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                          Seat: {selectedUnits[idx].unitLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        required
                        value={passenger.name}
                        onChange={(e) => updatePassenger(idx, 'name', e.target.value)}
                        placeholder="Full Name"
                        className="sm:col-span-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                      />
                      <input
                        type="number"
                        min="0"
                        max="120"
                        value={passenger.age}
                        onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                        placeholder="Age"
                        className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                      />
                      <select
                        value={passenger.gender}
                        onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                        className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-sky-500"
                      >
                        <option value="">Gender</option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              {/* Lead Contact Info */}
              <div className="pt-2 border-t border-slate-200/70">
                <p className="text-xs font-bold text-slate-700 mb-2">E-Ticket &amp; SMS Dispatch</p>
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
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Mobile Number (+91)"
                    className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Optional Add-ons */}
            <div className="vc-card p-6 rounded-3xl space-y-4">
              <h2 className="font-['Sora'] font-bold text-base flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-600" /> Optional Flight Add-ons
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ADDONS.map((a) => {
                  const active = selectedAddons.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleAddon(a.id)}
                      className={`p-3.5 rounded-xl border text-left text-xs flex items-center justify-between transition ${
                        active
                          ? 'bg-sky-50 border-sky-500 text-sky-900 font-semibold'
                          : 'bg-white/80 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span>{a.label}</span>
                      <span className="font-['Space_Grotesk'] font-bold text-sky-700">+₹{a.price}</span>
                    </button>
                  );
                })}
              </div>

              {/* Total Fare Breakdown */}
              <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Base Flight ({ticketCount} passengers)</span>
                  <span>₹{(basePrice * ticketCount).toLocaleString('en-IN')}</span>
                </div>
                {selectedUnits.some((u) => Number(u.extraFee || 0) > 0) && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Seat Surcharges</span>
                    <span>
                      +₹{selectedUnits.reduce((s, u) => s + Number(u.extraFee || 0), 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                {addonsTotal > 0 && (
                  <div className="flex justify-between text-sky-700">
                    <span>Add-ons Total</span>
                    <span>+₹{addonsTotal.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Estimated Total</span>
                  <span className="font-['Space_Grotesk'] text-sky-700 text-lg">
                    ₹{estimatedTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={selectedUnits.length !== ticketCount}
                className="w-full py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Review &amp; Pay ({selectedUnits.length} Seat{selectedUnits.length > 1 ? 's' : ''}){' '}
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
        item={flight}
        mode="AIRWAY"
        unitIds={selectedUnits.map((u) => u.id)}
        seatLabels={selectedUnits.map((u) => u.unitLabel)}
        travelersCount={passengers.length}
        initialContact={{ name: passengers[0]?.name || '', email, phone }}
        initialPassengerDetails={passengers}
        passengerGenders={passengers.map((p) => p.gender)}
        familyBooking={false}
        tripType={draft?.tripType || 'ONE_WAY'}
      />
    </div>
  );
}

export default AirwaysBookingPage;
