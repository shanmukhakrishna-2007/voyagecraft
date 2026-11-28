import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import ModeCheckoutModal from '../booking/ModeCheckoutModal';

export function RoadwaysReviewPage() {
  const navigate = useNavigate();
  const draft = useBookingDraftStore((state) => state.draft);
  const bus = draft?.selectedBus;
  const booking = draft?.roadBooking;
  const canCheckout = Boolean(bus && booking?.berthUnitId);

  return (
    <div data-mode="roadways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-4 px-4 pb-20 pt-28 sm:px-6">
        <h1 className="font-['Sora'] text-3xl font-bold">Roadways checkout</h1>
        {canCheckout ? (
          <p className="text-sm text-slate-600">
            Confirm the passenger details and complete payment to book the selected live unit.
          </p>
        ) : (
          <div className="vc-card space-y-3 rounded-2xl p-6">
            <p role="status" className="text-sm text-slate-700">
              No live coach and seat selection is available for checkout.
            </p>
            <Link to="/roadways/results" className="inline-flex rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white">
              Return to bus results
            </Link>
          </div>
        )}
      </main>
      <Footer />
      {canCheckout && (
        <ModeCheckoutModal
          open
          onClose={() => navigate('/roadways/booking')}
          item={bus}
          mode="ROADWAY"
          unitIds={[booking.berthUnitId]}
          seatLabels={[booking.berth]}
          passengerGenders={[booking.passengerGender || booking.passenger?.gender || '']}
          familyBooking={Boolean(booking.familyBooking)}
          initialContact={{ name: booking.passenger?.name || '', phone: booking.passenger?.phone || '' }}
          initialPassengerDetails={[{
            name: booking.passenger?.name || '',
            age: '',
            gender: booking.passengerGender || booking.passenger?.gender || '',
            berthPreference: '',
          }]}
          tripType={draft.tripType || 'ONE_WAY'}
        />
      )}
    </div>
  );
}

export default RoadwaysReviewPage;
