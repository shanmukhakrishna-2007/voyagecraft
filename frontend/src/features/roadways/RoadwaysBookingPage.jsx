import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useAuthStore from '../../shared/store/authStore';
import RoadwaysSeatMap from '../../shared/components/RoadwaysSeatMap';
import SavedTravelerChips from '../../shared/components/SavedTravelerChips';
import ModeCheckoutModal from '../booking/ModeCheckoutModal';

export function RoadwaysBookingPage() {
  const navigate = useNavigate();
  const { draft, setDraft } = useBookingDraftStore();
  const user = useAuthStore((s) => s.session?.user);

  const bus = draft?.selectedBus;
  const inventoryId = bus?.backendId || bus?.id;
  const [selectedUnits, setSelectedUnits] = useState(
    draft?.roadBooking?.berthUnits
      || (draft?.roadBooking?.berthUnit ? [draft.roadBooking.berthUnit] : []),
  );
  const [passengerGender, setPassengerGender] = useState(
    String(draft?.roadBooking?.passengerGender || draft?.roadBooking?.passenger?.gender || draft?.passengers?.[0]?.gender || 'OTHER').toUpperCase(),
  );
  const [familyBooking, setFamilyBooking] = useState(Boolean(draft?.roadBooking?.familyBooking));
  const [boarding, setBoarding] = useState('Gachibowli Hub (21:30)');
  const [dropping, setDropping] = useState('Silk Board Jn (06:15)');
  const [name, setName] = useState(user?.fullName || user?.name || '');
  const [phone, setPhone] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const selectedUnitIds = selectedUnits.map((unit) => unit.id);
  const selectedBerth = selectedUnits.map((unit) => unit.unitLabel).filter(Boolean).join(', ');
  const deck = [...new Set(selectedUnits.map((unit) => unit.deck).filter(Boolean))].join(', ');

  const toggleUnit = useCallback((unit) => {
    setSelectedUnits((current) => (
      current.some((selected) => selected.id === unit.id)
        ? current.filter((selected) => selected.id !== unit.id)
        : [...current, unit]
    ));
  }, []);

  const handleContinue = (e) => {
    e.preventDefault();
    if (!selectedUnits.length) return;
    setDraft({
      ...draft,
      roadBooking: {
        berth: selectedBerth,
        berthUnitId: selectedUnits[0].id,
        berthUnit: selectedUnits[0],
        berthUnitIds: selectedUnitIds,
        berthUnits: selectedUnits,
        deck,
        passengerGender,
        familyBooking,
        boarding,
        dropping,
        passenger: { name, phone, gender: passengerGender },
      },
    });
    setCheckoutOpen(true);
  };

  return (
    <div data-mode="roadways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button onClick={() => navigate(-1)} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Coaches
        </button>

        <h1 className="font-['Sora'] text-3xl font-bold">Select Sleeper Berth &amp; Boarding Point</h1>

        <form onSubmit={handleContinue} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 vc-card p-6 rounded-3xl space-y-5">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                {selectedBerth ? `${deck ? `${deck} · ` : ''}${selectedBerth}` : 'No berth selected'}
              </span>
            </div>
            <RoadwaysSeatMap
              inventoryId={inventoryId}
              selectedUnitIds={selectedUnitIds}
              onToggle={toggleUnit}
              onClearSelection={() => setSelectedUnits([])}
              passengerGender={passengerGender}
              onPassengerGenderChange={setPassengerGender}
              familyBooking={familyBooking}
              onFamilyBookingChange={setFamilyBooking}
            />
          </div>

          {/* Boarding & Passenger */}
          <div className="lg:col-span-7 vc-card p-6 rounded-3xl space-y-5">
            <div className="space-y-3">
              <h2 className="font-['Sora'] font-bold text-base flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-600" /> Boarding &amp; Dropping Points
              </h2>
              <select value={boarding} onChange={(e) => setBoarding(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm">
                <option>Gachibowli Hub (21:30)</option>
                <option>Miyapur X Roads (21:00)</option>
                <option>Lakdikapul Lounge (21:50)</option>
              </select>
              <select value={dropping} onChange={(e) => setDropping(e.target.value)} className="w-full px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm">
                <option>Silk Board Jn (06:15)</option>
                <option>Madiwala (06:00)</option>
                <option>Majestic Terminal (06:40)</option>
              </select>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-200/70">
              <h2 className="font-['Sora'] font-bold text-base">Passenger Details</h2>
              <SavedTravelerChips onSelect={(traveler) => {
                setName(traveler.fullName || traveler.name || '');
                setPhone(traveler.phone || '');
              }} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Passenger Name" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile Number" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
              </div>
            </div>

            <button type="submit" disabled={!selectedUnits.length} className="w-full py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
              Continue to Review &amp; Pay <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </main>

      <Footer />
      <ModeCheckoutModal
        key={inventoryId || 'roadways-checkout'}
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        item={bus}
        mode="ROADWAY"
        unitIds={selectedUnitIds}
        seatLabels={selectedUnits.map((unit) => unit.unitLabel).filter(Boolean)}
        passengerGenders={selectedUnits.map((_, index) => (index === 0 ? passengerGender : ''))}
        familyBooking={familyBooking}
        initialContact={{ name, email: user?.email || '', phone }}
        initialPassengerDetails={selectedUnits.map((_, index) => ({
          name: index === 0 ? name : '',
          age: '',
          gender: index === 0 ? passengerGender : '',
          berthPreference: '',
        }))}
        tripType={draft?.tripType || 'ONE_WAY'}
      />
    </div>
  );
}

export default RoadwaysBookingPage;