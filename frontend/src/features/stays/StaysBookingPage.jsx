import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Minus, Plus, Users } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import StaysRoomSelector from '../../shared/components/StaysRoomSelector';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useAuthStore from '../../shared/store/authStore';
import SavedTravelerChips from '../../shared/components/SavedTravelerChips';
import ModeCheckoutModal from '../booking/ModeCheckoutModal';

const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || '');

export function StaysBookingPage() {
  const navigate = useNavigate();
  const { draft, setDraft } = useBookingDraftStore();
  const user = useAuthStore((state) => state.session?.user);

  const stay = draft?.stay;
  const inventoryId = stay?.backendId || (isUuid(stay?.id) ? stay.id : null);
  const search = draft?.staySearch || {};

  // Room count stepper (1 to 6)
  const initialRoomCount = Math.min(6, Math.max(1, Number(draft?.stayBooking?.roomCount || 1)));
  const [roomCount, setRoomCount] = useState(initialRoomCount);

  // Dynamic guest list (one primary guest per room)
  const [passengers, setPassengers] = useState(() => {
    return Array.from({ length: initialRoomCount }, (_, idx) => ({
      name: idx === 0 ? user?.fullName || user?.name || '' : '',
      age: '',
      gender: '',
    }));
  });

  const [activeGuestIdx, setActiveGuestIdx] = useState(0);

  // Selected rooms
  const [selectedUnits, setSelectedUnits] = useState(() => {
    if (draft?.stayBooking?.units?.length) return draft.stayBooking.units;
    if (draft?.stayBooking?.unit) return [draft.stayBooking.unit];
    return [];
  });

  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState(user?.phone || '');
  const [occupancy, setOccupancy] = useState({
    adults: Math.max(1, Number(draft?.stayBooking?.occupancy?.adults || search.adults || 1)),
    children: Math.max(0, Number(draft?.stayBooking?.occupancy?.children ?? search.children ?? 0)),
  });
  const [mealPlan, setMealPlan] = useState(draft?.stayBooking?.mealPlan || 'NO_PREFERENCE');
  const [checkIn, setCheckIn] = useState(draft?.stayBooking?.checkIn || search.checkIn || '');
  const [checkOut, setCheckOut] = useState(draft?.stayBooking?.checkOut || search.checkOut || '');
  const [specialRequests, setSpecialRequests] = useState(draft?.stayBooking?.specialRequests || '');
  const [selectionError, setSelectionError] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const handleRoomCountChange = (newCount) => {
    const clamped = Math.min(6, Math.max(1, newCount));
    if (clamped === roomCount) return;

    setRoomCount(clamped);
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

    setSelectedUnits((prev) => (prev.length > clamped ? prev.slice(0, clamped) : prev));
    setSelectionError('');
    if (activeGuestIdx >= clamped) {
      setActiveGuestIdx(clamped - 1);
    }
  };

  const updatePassenger = (index, field, value) => {
    setPassengers((prev) =>
      prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    );
  };

  const handleSavedTravelerSelect = (traveler) => {
    const targetIdx =
      passengers[activeGuestIdx]?.name === ''
        ? activeGuestIdx
        : passengers.findIndex((p) => !p.name.trim()) !== -1
          ? passengers.findIndex((p) => !p.name.trim())
          : activeGuestIdx;

    updatePassenger(targetIdx, 'name', traveler.fullName || traveler.name || '');
    if (traveler.email && !guestEmail) setGuestEmail(traveler.email);
    if (traveler.phone && !guestPhone) setGuestPhone(traveler.phone);
  };

  const handleToggleUnit = (unit) => {
    setSelectedUnits((prev) => {
      const exists = prev.some((u) => u.id === unit.id);
      if (exists) {
        setSelectionError('');
        return prev.filter((u) => u.id !== unit.id);
      }
      if (prev.length >= roomCount) {
        setSelectionError(
          `Selected ${roomCount} of ${roomCount} rooms — deselect one to change`,
        );
        return prev;
      }
      setSelectionError('');
      return [...prev, unit];
    });
  };

  const basePrice = Number(stay?.price || stay?.basePrice || 0);
  const unitsTotal = selectedUnits.reduce((sum, u) => {
    const mult = Number(u.priceMultiplier || 1);
    const fee = Number(u.extraFee || 0);
    return sum + basePrice * mult + fee;
  }, 0);

  const estimatedTotal = selectedUnits.length > 0 ? unitsTotal : basePrice * roomCount;

  const handleSave = (event) => {
    event.preventDefault();
    if (selectedUnits.length < roomCount) {
      setSelectionError(
        `Please select ${roomCount - selectedUnits.length} more room(s) to match your ${roomCount} room selection.`,
      );
      return;
    }
    if (!checkIn || !checkOut || new Date(checkOut) <= new Date(checkIn)) {
      setSelectionError('Enter valid check-in and check-out dates.');
      return;
    }
    if (passengers.some((p) => !p.name.trim())) {
      setSelectionError('Enter guest names for all rooms.');
      return;
    }

    setDraft({
      ...draft,
      stayBooking: {
        units: selectedUnits,
        unitIds: selectedUnits.map((u) => u.id),
        unitId: selectedUnits[0]?.id,
        unit: selectedUnits[0],
        roomCount,
        passengers,
        occupancy,
        mealPlan,
        checkIn,
        checkOut,
        specialRequests,
        guest: { name: passengers[0]?.name || '', email: guestEmail, phone: guestPhone },
      },
    });
    setSelectionError('');
    setCheckoutOpen(true);
  };

  return (
    <div data-mode="stays" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button
          onClick={() => navigate(-1)}
          className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Room Selection
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-['Sora'] text-3xl font-bold">Stay Details &amp; Room Selection</h1>
            <p className="mt-1 text-sm text-slate-600">{stay?.name || stay?.title || 'Selected Stay Property'}</p>
          </div>

          {/* Room Stepper */}
          <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Users className="w-4 h-4 text-rose-600" />
              <span>Rooms:</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={roomCount <= 1}
                onClick={() => handleRoomCountChange(roomCount - 1)}
                className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold disabled:opacity-40"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-['Space_Grotesk'] font-bold text-base w-5 text-center">
                {roomCount}
              </span>
              <button
                type="button"
                disabled={roomCount >= 6}
                onClick={() => handleRoomCountChange(roomCount + 1)}
                className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            <div className="vc-card p-6 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-['Sora'] font-bold text-base">Room Availability</h2>
                  <p className="text-xs text-slate-500">
                    Selected {selectedUnits.length} of {roomCount} required rooms
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {selectedUnits.length > 0 ? (
                    selectedUnits.map((u) => (
                      <span
                        key={u.id}
                        className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold font-mono"
                      >
                        {u.unitLabel}
                      </span>
                    ))
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold">
                      No rooms selected
                    </span>
                  )}
                </div>
              </div>

              <StaysRoomSelector
                inventoryId={inventoryId}
                selectedUnitIds={selectedUnits.map((u) => u.id)}
                maxSelect={roomCount}
                onToggleUnit={handleToggleUnit}
                occupancy={occupancy}
                onOccupancyChange={setOccupancy}
                mealPlan={mealPlan}
                onMealPlanChange={setMealPlan}
                checkIn={checkIn}
                checkOut={checkOut}
                onDateChange={(patch) => {
                  if (patch.checkIn !== undefined) setCheckIn(patch.checkIn);
                  if (patch.checkOut !== undefined) setCheckOut(patch.checkOut);
                }}
                specialRequests={specialRequests}
                onSpecialRequestsChange={setSpecialRequests}
              />

              {selectedUnits.length < roomCount && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                  Please select {roomCount - selectedUnits.length} more room(s) to match your {roomCount} room selection.
                </div>
              )}

              {selectionError && (
                <p role="alert" className="text-xs text-red-700 font-semibold bg-red-50 p-2.5 rounded-xl border border-red-200">
                  {selectionError}
                </p>
              )}
            </div>

            {/* Guest Details per Room */}
            <div className="vc-card p-6 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-['Sora'] font-bold text-base">Lead Guests per Room</h2>
                <span className="text-xs font-semibold text-slate-500">
                  {passengers.length} Room{passengers.length > 1 ? 's' : ''}
                </span>
              </div>

              <SavedTravelerChips onSelect={handleSavedTravelerSelect} />

              <div className="space-y-3">
                {passengers.map((passenger, idx) => (
                  <div
                    key={idx}
                    onClick={() => setActiveGuestIdx(idx)}
                    className={`rounded-2xl border p-4 transition ${
                      activeGuestIdx === idx
                        ? 'border-rose-500 bg-rose-50/40 shadow-xs'
                        : 'border-slate-200 bg-white/70'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Room {idx + 1} Lead Guest {idx === 0 ? '(Primary Contact)' : ''}
                      </span>
                      {selectedUnits[idx] && (
                        <span className="text-xs font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded-md border border-rose-300">
                          Assigned: {selectedUnits[idx].unitLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        required
                        value={passenger.name}
                        onChange={(e) => updatePassenger(idx, 'name', e.target.value)}
                        placeholder="Guest Full Name"
                        className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-rose-500"
                      />
                      <input
                        type="number"
                        min="0"
                        max="120"
                        value={passenger.age}
                        onChange={(e) => updatePassenger(idx, 'age', e.target.value)}
                        placeholder="Age"
                        className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-rose-500"
                      />
                      <select
                        value={passenger.gender}
                        onChange={(e) => updatePassenger(idx, 'gender', e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:border-rose-500"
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

              {/* Contact Information */}
              <div className="pt-2 border-t border-slate-200/70">
                <p className="text-xs font-bold text-slate-700 mb-2">Reservation Dispatch Contact</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <input
                    required
                    type="email"
                    value={guestEmail}
                    onChange={(event) => setGuestEmail(event.target.value)}
                    placeholder="Email Address"
                    className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm"
                  />
                  <input
                    required
                    value={guestPhone}
                    onChange={(event) => setGuestPhone(event.target.value)}
                    placeholder="Mobile Number"
                    className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <aside className="lg:col-span-5">
            <div className="vc-card p-6 rounded-3xl space-y-4 sticky top-24">
              <div>
                <h2 className="font-['Sora'] font-bold text-base">Reservation Summary</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Live inventory room hold for 10 minutes upon checkout initiation.
                </p>
              </div>

              {selectedUnits.length > 0 && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-1">
                  <p className="font-bold">Selected Rooms:</p>
                  <p className="font-mono text-sm">{selectedUnits.map((u) => u.unitLabel).join(', ')}</p>
                </div>
              )}

              <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-200">
                <div className="flex justify-between">
                  <span>Room Total ({roomCount} rooms)</span>
                  <span>₹{(basePrice * roomCount).toLocaleString('en-IN')}</span>
                </div>
                {selectedUnits.some((u) => Number(u.extraFee || 0) > 0) && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Room Upgrades</span>
                    <span>
                      +₹{selectedUnits.reduce((s, u) => s + Number(u.extraFee || 0), 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Estimated Total</span>
                  <span className="font-['Space_Grotesk'] text-rose-700 text-lg">
                    ₹{estimatedTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={selectedUnits.length !== roomCount}
                className="w-full py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue to Checkout ({selectedUnits.length} Room{selectedUnits.length > 1 ? 's' : ''}){' '}
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-slate-500 text-center">
                A room is reserved only after booking saga execution.
              </p>
            </div>
          </aside>
        </form>
      </main>

      <Footer />
      <ModeCheckoutModal
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        item={stay}
        mode="ACCOMMODATION"
        unitIds={selectedUnits.map((u) => u.id)}
        seatLabels={selectedUnits.map((u) => u.unitLabel)}
        travelersCount={passengers.length}
        passengerGenders={passengers.map((p) => p.gender)}
        initialContact={{ name: passengers[0]?.name || '', email: guestEmail, phone: guestPhone }}
        initialPassengerDetails={passengers}
        bookingOptions={{
          mealPlan,
          stayOptions: JSON.stringify({ occupancy, checkIn, checkOut, roomCount }),
          specialRequests,
        }}
        tripType="ONE_WAY"
      />
    </div>
  );
}

export default StaysBookingPage;
