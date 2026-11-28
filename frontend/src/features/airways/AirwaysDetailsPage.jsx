import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plane, Briefcase, ShieldCheck, Clock, ArrowRight } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useBookingDraftStore from '../../shared/store/bookingDraftStore';

export function AirwaysDetailsPage() {
  const { flightId } = useParams();
  const navigate = useNavigate();
  const { draft } = useBookingDraftStore();

  const flight = draft?.selectedFlight || {
    id: flightId || '6E-204',
    airline: 'IndiGo',
    from: 'DEL',
    to: 'GOI',
    dep: '06:40',
    arr: '09:10',
    dur: '2h 30m',
    stops: 'Non-stop',
    price: 4299,
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <button onClick={() => navigate(-1)} className="text-xs text-slate-500 hover:text-slate-900 flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Results
        </button>

        <div className="vc-card p-7 rounded-3xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200/70">
            <div>
              <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-700 text-xs font-bold">{flight.airline} • {flight.id}</span>
              <h1 className="font-['Sora'] text-3xl font-bold mt-2">{flight.from} → {flight.to}</h1>
              <p className="text-xs text-slate-500 mt-1">Airbus A320neo • {flight.stops} • {flight.dur}</p>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500">Base Fare</span>
              <p className="font-['Space_Grotesk'] text-3xl font-bold text-sky-700">₹{flight.price.toLocaleString('en-IN')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white/80 border border-slate-200/70 space-y-1">
              <Clock className="w-4 h-4 text-sky-600" />
              <p className="font-bold text-sm">Schedule</p>
              <p className="text-xs text-slate-600">Takeoff {flight.dep} • Landing {flight.arr}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/80 border border-slate-200/70 space-y-1">
              <Briefcase className="w-4 h-4 text-sky-600" />
              <p className="font-bold text-sm">Baggage Allowance</p>
              <p className="text-xs text-slate-600">15 kg Check-in • 7 kg Cabin</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/80 border border-slate-200/70 space-y-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <p className="font-bold text-sm">Cancellation Policy</p>
              <p className="text-xs text-slate-600">Free reschedule up to 24h before departure</p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button onClick={() => navigate('/airways/booking')} className="px-7 py-3.5 rounded-2xl mode-btn font-bold text-sm flex items-center gap-2">
              <Plane className="w-4 h-4" /> Choose Seats &amp; Add-ons <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default AirwaysDetailsPage;