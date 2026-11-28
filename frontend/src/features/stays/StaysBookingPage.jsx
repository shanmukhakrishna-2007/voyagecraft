import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import StaysRoomSelector from '../../shared/components/StaysRoomSelector';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useAuthStore from '../../shared/store/authStore';
import SavedTravelerChips from '../../shared/components/SavedTravelerChips';
import ModeCheckoutModal from '../booking/ModeCheckoutModal';

const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || '');

export function StaysBookingPage() {
  const navigate = useNavigate();
  const { draft, setDraft } = useBookingDraftStore();
  const user = useAuthStore((state) => state.session?.user);

  const stay = draft?.stay;
  const inventoryId = stay?.backendId || (isUuid(stay?.id) ? stay.id : null);
  const search = draft?.staySearch || {};
  const [selectedUnit, setSelectedUnit] = useState(draft?.stayBooking?.unit || null);
  const [guestName, setGuestName] = useState(user?.fullName || user?.name || '');
  const [guestEmail, setGuestEmail] = useState(user?.email || '');
  const [guestPhone, setGuestPhone] = useState('');
  const [occupancy, setOccupancy] = useState({
    adults: Math.max(1, Number(draft?.stayBooking?.occupancy?.adults || search.adults || 1)),
    children: Math.max(0, Number(draft?.stayBooking?.occupancy?.children ?? search.children ?? 0)),
  });
  const [mealPlan, setMealPlan] = useState(draft?.stayBooking?.mealPlan || 'NO_PREFERENCE');
  const [checkIn, setCheckIn] = useState(draft?.stayBooking?.checkIn || search.checkIn || '');
  const [checkOut, setCheckOut] = useState(draft?.stayBooking?.checkOut || search.checkOut || '');
  const [specialRequests, setSpecialRequests] = useState(draft?.stayBooking?.specialRequests || '');
  const [message, setMessage] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const handleSave = (event) => {
    event.preventDefault();
    if (!selectedUnit) {
      setMessage('Select an available room from live inventory first.');
      return;
    }
    if (!checkIn || !checkOut || new Date(checkOut) <= new Date(checkIn)) {
      setMessage('Enter valid check-in and check-out dates.');
      return;
    }
    if (occupancy.adults < 1 || occupancy.children < 0) {
      setMessage('At least one adult is required.');
      return;
    }

    setDraft({
      ...draft,
      stayBooking: {
        unitId: selectedUnit.id,
        unit: selectedUnit,
        guest: { name: guestName, email: guestEmail, phone: guestPhone },
        occupancy,
        mealPlan,
        checkIn,
        checkOut,
        specialRequests,
      },
    });
    setMessage('');
    setCheckoutOpen(true);
  };

  return (
    <div data-mode="stays" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button onClick={() => navigate(-1)} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Room Selection
        </button>

        <div>
          <h1 className="font-['Sora'] text-3xl font-bold">Stay Details &amp; Room Selection</h1>
          <p className="mt-1 text-sm text-slate-600">{stay?.name || 'No stay selected'}</p>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            <div className="vc-card p-6 rounded-3xl">
              <StaysRoomSelector
                inventoryId={inventoryId}
                selectedUnitId={selectedUnit?.id}
                onSelect={setSelectedUnit}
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
            </div>

            <div className="vc-card p-6 rounded-3xl space-y-4">
              <h2 className="font-['Sora'] font-bold text-base">Lead Guest Details</h2>
              <SavedTravelerChips onSelect={(traveler) => {
                setGuestName(traveler.fullName || traveler.name || '');
                setGuestEmail(traveler.email || '');
                setGuestPhone(traveler.phone || '');
              }} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input required value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder="Full Name" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
                <input required type="email" value={guestEmail} onChange={(event) => setGuestEmail(event.target.value)} placeholder="Email Address" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
                <input required value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} placeholder="Mobile Number" className="sm:col-span-2 px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
              </div>
            </div>
          </div>

          <aside className="lg:col-span-5">
            <div className="vc-card p-6 rounded-3xl space-y-4 sticky top-24">
              <div>
                <h2 className="font-['Sora'] font-bold">Reservation status</h2>
                <p className="mt-2 text-sm text-slate-600">
                  The selected room will be held for ten minutes while you complete the live payment flow.
                </p>
              </div>
              {selectedUnit && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
                  Selected unit: <strong>{selectedUnit.unitLabel}</strong>
                </div>
              )}
              {message && <p role="status" className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">{message}</p>}
              <button type="submit" disabled={!selectedUnit} className="w-full py-3.5 rounded-2xl mode-btn font-bold text-sm disabled:cursor-not-allowed disabled:opacity-50">
                Continue to checkout
              </button>
              <p className="text-[11px] text-slate-500">A room is reserved only after payment succeeds.</p>
            </div>
          </aside>
        </form>
      </main>

      <Footer />
      <ModeCheckoutModal
        key={inventoryId || 'stays-checkout'}
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        item={stay}
        mode="ACCOMMODATION"
        unitIds={selectedUnit?.id ? [selectedUnit.id] : []}
        seatLabels={selectedUnit?.unitLabel ? [selectedUnit.unitLabel] : []}
        initialContact={{ name: guestName, email: guestEmail, phone: guestPhone }}
        initialPassengerDetails={[{ name: guestName, age: '', gender: '', berthPreference: '' }]}
        bookingOptions={{
          mealPlan,
          stayOptions: JSON.stringify({ occupancy, checkIn, checkOut }),
          specialRequests,
        }}
        tripType="ONE_WAY"
      />
    </div>
  );
}

export default StaysBookingPage;
