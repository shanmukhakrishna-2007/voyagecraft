import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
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
  const [selectedUnit, setSelectedUnit] = useState(draft?.airBooking?.seatUnit || null);
  const [selectionError, setSelectionError] = useState('');
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [name, setName] = useState(user?.fullName || user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const toggleAddon = (id) =>
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const selectedSeat = selectedUnit?.unitLabel || '';
  const multiplier = Number(selectedUnit?.priceMultiplier || 1);
  const seatFee = selectedUnit
    ? Number(selectedUnit.extraFee || 0) + Number(flight?.price || 0) * (multiplier - 1)
    : 0;

  const handleContinue = (e) => {
    e.preventDefault();
    if (!selectedUnit) {
      setSelectionError('Select an available seat from live inventory before continuing.');
      return;
    }
    setSelectionError('');
    setDraft({
      ...draft,
      airBooking: {
        seat: selectedSeat,
        seatUnitId: selectedUnit.id,
        seatUnit: selectedUnit,
        seatFee,
        addons: ADDONS.filter((a) => selectedAddons.includes(a.id)),
        passenger: { name, email, phone },
      },
    });
    setCheckoutOpen(true);
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button onClick={() => navigate(-1)} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Flight Details
        </button>

        <h1 className="font-['Sora'] text-3xl font-bold">Seat Selection, Passenger &amp; Add-ons</h1>

        <form onSubmit={handleContinue} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 vc-card p-6 rounded-3xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-['Sora'] font-bold text-base">Cabin Seat Map</h2>
              <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-700 text-xs font-bold">
                {selectedSeat ? `Seat ${selectedSeat}` : 'No seat selected'}
              </span>
            </div>
            <AirwaysSeatMap
              inventoryId={inventoryId}
              selectedUnitId={selectedUnit?.id}
              onSelect={(unit) => {
                if (checkoutOpen && !unit) return;
                setSelectedUnit(unit);
                setSelectionError('');
              }}
            />
            {selectionError && <p role="alert" className="text-xs text-red-700">{selectionError}</p>}
          </div>

          {/* Passenger + Add-ons */}
          <div className="lg:col-span-7 space-y-5">
            <div className="vc-card p-6 rounded-3xl space-y-4">
              <h2 className="font-['Sora'] font-bold text-base">Passenger &amp; Contact Details</h2>
              <SavedTravelerChips onSelect={(traveler) => {
                setName(traveler.fullName || traveler.name || '');
                setEmail(traveler.email || '');
                setPhone(traveler.phone || '');
              }} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Passenger Full Name" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm focus:outline-none focus:border-sky-500" />
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for E-Ticket" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm focus:outline-none focus:border-sky-500" />
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile Number" className="sm:col-span-2 px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm focus:outline-none focus:border-sky-500" />
              </div>
            </div>

            <div className="vc-card p-6 rounded-3xl space-y-4">
              <h2 className="font-['Sora'] font-bold text-base flex items-center gap-2"><Sparkles className="w-4 h-4 text-sky-600" /> Optional Flight Add-ons</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ADDONS.map((a) => {
                  const active = selectedAddons.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleAddon(a.id)}
                      className={`p-3.5 rounded-xl border text-left text-xs flex items-center justify-between transition ${
                        active ? 'bg-sky-50 border-sky-500 text-sky-900 font-semibold' : 'bg-white/80 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span>{a.label}</span>
                      <span className="font-['Space_Grotesk'] font-bold text-sky-700">+₹{a.price}</span>
                    </button>
                  );
                })}
              </div>

              <button type="submit" disabled={!selectedUnit} className="w-full py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
                Review &amp; Pay <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </main>

      <Footer />
      <ModeCheckoutModal
        key={inventoryId || 'airways-checkout'}
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        item={flight}
        mode="AIRWAY"
        unitIds={selectedUnit?.id ? [selectedUnit.id] : []}
        seatLabels={selectedSeat ? [selectedSeat] : []}
        initialContact={{ name, email, phone }}
        initialPassengerDetails={[{ name, age: '', gender: '', berthPreference: '' }]}
        tripType={draft?.tripType || 'ONE_WAY'}
      />
    </div>
  );
}

export default AirwaysBookingPage;