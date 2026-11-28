import { Users } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';

export function GroupBookingSplitPage() {
  return (
    <div data-mode="packages" className="relative min-h-screen overflow-x-hidden bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <section className="relative overflow-hidden pb-12 pt-28">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-violet-100/60 via-[#F4F7FB]/85 to-[#F4F7FB]" />
        <div className="relative z-10 mx-auto max-w-4xl space-y-2 px-4 text-center sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-violet-700 shadow-sm"><Users className="h-3.5 w-3.5" /> Group Split Checkout</span>
          <h1 className="font-['Sora'] text-3xl font-extrabold text-slate-900 sm:text-4xl">Split Your Trip, Not the Vibe</h1>
          <p className="mx-auto max-w-xl text-sm text-slate-600">Group payment links and participant settlement are not currently supported by the connected backend.</p>
        </div>
      </section>
      <main className="mx-auto max-w-4xl px-4 pb-20 sm:px-6">
        <p className="vc-card rounded-3xl p-8 text-center text-sm text-slate-600">No group payment records are available. This screen will show live group bookings when a persisted group-split API is provided.</p>
      </main>
      <Footer />
    </div>
  );
}

export default GroupBookingSplitPage;
