import { BellRing } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';

export function FareAlertsPage() {
  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-5xl space-y-6 px-4 pb-20 pt-28 sm:px-6">
        <div>
          <h1 className="flex items-center gap-2.5 font-['Sora'] text-3xl font-bold"><BellRing className="h-7 w-7 text-sky-600" /> Price Drop &amp; Fare Alerts</h1>
          <p className="mt-1 text-xs text-slate-500">Fare-alert storage and delivery are not currently exposed by the connected backend services.</p>
        </div>
        <p className="vc-card rounded-2xl p-6 text-sm text-slate-600">No alerts are available. This page will show persisted alerts once the fare-alert API is enabled.</p>
      </main>
      <Footer />
    </div>
  );
}

export default FareAlertsPage;
