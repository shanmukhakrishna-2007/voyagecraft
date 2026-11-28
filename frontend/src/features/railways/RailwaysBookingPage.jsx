import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import useAuthStore from '../../shared/store/authStore';
import RailwaysSeatMap from '../../shared/components/RailwaysSeatMap';
import { getPassengerAgeLabel, isChairCarUnit } from '../../shared/utils/inventoryUnits';
import SavedTravelerChips from '../../shared/components/SavedTravelerChips';
import ModeCheckoutModal from '../booking/ModeCheckoutModal';

export function RailwaysBookingPage() {
  const navigate = useNavigate();
  const { draft, setDraft } = useBookingDraftStore();
  const user = useAuthStore((s) => s.session?.user);

  const train = draft?.selectedTrain || {};
  const cls = draft?.selectedClass || {};
  const inventoryId = train.backendId || train.id;

  const [name, setName] = useState(draft?.railBooking?.passenger?.name || user?.fullName || user?.name || '');
  const [age, setAge] = useState(String(draft?.railBooking?.passenger?.age ?? ''));
  const [gender, setGender] = useState(draft?.railBooking?.passenger?.gender || 'OTHER');
  const [berth, setBerth] = useState(
    draft?.railBooking?.berthPreference || (/CHAIR|(^|[^A-Z])CC([^A-Z]|$)|(^|[^A-Z])EC([^A-Z]|$)/i.test(cls.code || '') ? 'Window' : 'Lower'),
  );
  const [selectedUnit, setSelectedUnit] = useState(draft?.railBooking?.unit || null);
  const [meal, setMeal] = useState(true);
  const [error, setError] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const ageCategory = getPassengerAgeLabel(age);
  const chairCar = isChairCarUnit({ coachClass: cls.code, seatType: selectedUnit?.seatType });
  const total = Number(cls.price || 0);

  const handleUnitSelect = (unit) => {
    setSelectedUnit(unit);
    setBerth(isChairCarUnit({ coachClass: cls.code, seatType: unit?.seatType }) ? 'Window' : 'Lower');
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    setError('');
    if (!selectedUnit) {
      setError('Select an available unit from live inventory before continuing.');
      return;
    }
    setDraft({
      ...draft,
      railBooking: {
        unitId: selectedUnit.id,
        unit: selectedUnit,
        passenger: { name, age: Number(age), ageCategory, gender },
        berthPreference: berth,
        meal,
      },
    });
    setCheckoutOpen(true);
  };

  return (
    <div data-mode="railways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button onClick={() => navigate(-1)} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Trains
        </button>

        <h1 className="font-['Sora'] text-3xl font-bold">Passenger Details &amp; Berth Preference</h1>

        <form onSubmit={handleConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 vc-card p-6 rounded-3xl space-y-4">
            <h2 className="font-['Sora'] font-bold text-base">Traveller Information</h2>
            <SavedTravelerChips onSelect={(traveler) => setName(traveler.fullName || traveler.name || '')} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Passenger Name" className="px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
              <label className="text-xs font-semibold text-slate-700">
                Age
                <input required type="number" min="0" max="120" value={age} onChange={(e) => setAge(e.target.value)} placeholder="Age" className="mt-1 block w-full px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm" />
                <span className="mt-1 block font-normal text-slate-500">{ageCategory || 'Enter age to show passenger category'}</span>
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Gender
                <select value={gender} onChange={(e) => setGender(e.target.value)} className="mt-1 block w-full px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm">
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Other / prefer not to say</option>
                </select>
              </label>
              <select value={berth} onChange={(e) => setBerth(e.target.value)} className="sm:col-span-2 px-4 py-3 rounded-xl bg-white/90 border border-slate-200 text-sm">
                {(chairCar
                  ? ['Window', 'Aisle']
                  : ['Lower', 'Middle', 'Upper', 'Side Lower', 'Side Upper']
                ).map((preference) => <option key={preference}>{preference}</option>)}
              </select>
            </div>

            <RailwaysSeatMap
              inventoryId={inventoryId}
              selectedClass={cls.code}
              selectedUnitId={selectedUnit?.id}
              onSelect={handleUnitSelect}
            />
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/80 border border-slate-200 text-xs cursor-pointer">
              <span className="font-semibold text-slate-700">Request onboard meal (availability and price require confirmation)</span>
              <input type="checkbox" checked={meal} onChange={(e) => setMeal(e.target.checked)} className="accent-emerald-600" />
            </label>

            {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
          </div>

          <div className="lg:col-span-5 vc-card p-6 rounded-3xl space-y-4 h-fit">
            <div>
              <h3 className="font-['Sora'] font-bold">{train.no} • {train.name}</h3>
              <p className="text-xs text-slate-500">{train.from} → {train.to} • Class {cls.code}</p>
            </div>

            <div className="space-y-2 text-xs text-slate-600 pt-2 border-t border-slate-200/70">
              <div className="flex justify-between"><span>Listed Fare ({cls.code || '—'})</span><span>₹{total.toLocaleString('en-IN')}</span></div>
              {meal && <div className="flex justify-between"><span>Meal request</span><span>Subject to confirmation</span></div>}
              <div className="flex justify-between text-base font-bold text-slate-900 pt-3 border-t border-slate-200/70">
                <span>Fare shown</span>
                <span className="font-['Space_Grotesk'] text-emerald-700">₹{total.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <button type="submit" disabled={!selectedUnit} className="w-full py-3.5 rounded-2xl mode-btn font-bold text-sm disabled:cursor-not-allowed disabled:opacity-50">
              Save Selection
            </button>
            <p className="text-[11px] text-slate-500">No reservation or payment is made on this page.</p>
          </div>
        </form>
      </main>

      <Footer />
      <ModeCheckoutModal
        key={`${inventoryId || 'missing'}-${selectedUnit?.id || 'unselected'}`}
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        item={train}
        mode="RAILWAY"
        unitIds={selectedUnit?.id ? [selectedUnit.id] : []}
        seatLabels={selectedUnit?.unitLabel ? [selectedUnit.unitLabel] : []}
        passengerGenders={[gender]}
        initialContact={{ name, email: user?.email || '', phone: '' }}
        initialPassengerDetails={[{ name, age, gender, berthPreference: berth }]}
        tripType={draft?.tripType || 'ONE_WAY'}
      />
    </div>
  );
}

export default RailwaysBookingPage;