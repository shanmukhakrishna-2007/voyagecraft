import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';
import ModeCheckoutModal from '../booking/ModeCheckoutModal';

export function WaterwaysReviewPage() {
  const navigate = useNavigate();
  const draft = useBookingDraftStore((state) => state.draft);
  const voyage = draft?.selectedVoyage;
  const booking = draft?.waterBooking;
  const canCheckout = Boolean(voyage && booking?.cabinUnitId);

  return (
    <div data-mode="waterways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-4 px-4 pb-20 pt-28 sm:px-6">
        <h1 className="font-['Sora'] text-3xl font-bold">Waterways checkout</h1>
        {canCheckout ? (
          <p className="text-sm text-slate-600">
            Confirm the guest details and complete payment to book the selected live unit.
          </p>
        ) : (
          <div className="vc-card space-y-3 rounded-2xl p-6">
            <p role="status" className="text-sm text-slate-700">
              No live sailing and cabin selection is available for checkout.
            </p>
            <Link to="/waterways/results" className="inline-flex rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white">
              Return to sailing results
            </Link>
          </div>
        )}
      </main>
      <Footer />
      {canCheckout && (
        <ModeCheckoutModal
          open
          onClose={() => navigate('/waterways/booking')}
          item={voyage}
          mode="WATERWAY"
          unitIds={[booking.cabinUnitId]}
          seatLabels={[booking.cabin?.name || '']}
          initialContact={{
            name: booking.guest?.name || '',
            email: booking.guest?.email || '',
          }}
          initialPassengerDetails={[{
            name: booking.guest?.name || '',
            age: '',
            gender: '',
            berthPreference: '',
          }]}
          tripType={draft.tripType || 'ONE_WAY'}
        />
      )}
    </div>
  );
}

export default WaterwaysReviewPage;
