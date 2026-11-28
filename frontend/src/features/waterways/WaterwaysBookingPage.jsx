import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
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

  const [selectedUnit, setSelectedUnit] = useState(draft?.waterBooking?.cabin?.unit || null);
  const [name, setName] = useState(user?.fullName || user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [idProof, setIdProof] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const handleContinue = (e) => {
    e.preventDefault();
    if (!selectedUnit) return;
    const cabin = {
      id: selectedUnit.id,
      name: selectedUnit.unitLabel,
      deck: selectedUnit.deck || '',
      add: Number(selectedUnit.extraFee || 0),
      unit: selectedUnit,
    };
    setDraft({
      ...draft,
      waterBooking: {
        cabin,
        cabinUnitId: selectedUnit.id,
        guest: { name, email, idProof },
      },
    });
    setCheckoutOpen(true);
  };

  return (
    <div data-mode="waterways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button onClick={() => navigate(-1)} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Sailings
        </button>

        <h1 className="font-['Sora'] text-3xl font-bold">Select a Cabin or Seat</h1>

        <form onSubmit={handleContinue} className="space-y-6">
          <div className="vc-card p-6 rounded-3xl space-y-4">
            <WaterwaysCabinMap
              inventoryId={inventoryId}
              selectedUnitId={selectedUnit?.id}
              onSelect={setSelectedUnit}
            />
          </div>

          <div className="vc-card p-6 rounded-3xl space-y-4">
            <h2 className="font-['Sora'] font-bold text-base">Lead Guest &amp; Port Manifest ID</h2>
            <SavedTravelerChips onSelect={(traveler) => {
              setName(traveler.fullName || traveler.name || '');
              setEmail(traveler.email || '');
            }} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
              <input required value={idProof} onChange={(e) => setIdProof(e.target.value)} placeholder="Passport / Aadhaar Last 4" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" disabled={!selectedUnit} className="px-7 py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
                Review &amp; Pay <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </main>

      <Footer />
      <ModeCheckoutModal
        key={inventoryId || 'waterways-checkout'}
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        item={voyage}
        mode="WATERWAY"
        unitIds={selectedUnit?.id ? [selectedUnit.id] : []}
        seatLabels={selectedUnit?.unitLabel ? [selectedUnit.unitLabel] : []}
        initialContact={{ name, email, phone: '' }}
        initialPassengerDetails={[{ name, age: '', gender: '', berthPreference: '' }]}
        tripType={draft?.tripType || 'ONE_WAY'}
      />
    </div>
  );
}

export default WaterwaysBookingPage;