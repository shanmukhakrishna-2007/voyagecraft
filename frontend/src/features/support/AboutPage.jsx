import { Globe2, ShieldCheck, Cpu, Layers } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';

export function AboutPage() {
  return (
    <div data-mode="packages" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-10">
        <div className="text-center space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-sky-700 text-xs font-semibold shadow-sm">
            <Globe2 className="w-3.5 h-3.5" /> About VoyageCraft
          </span>
          <h1 className="font-['Sora'] text-4xl font-extrabold text-slate-900">
            One Globe. <span className="text-sky-600">Five Travel Worlds.</span>
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
            VoyageCraft is an event-driven multi-modal travel orchestration platform uniting Airways, Railways, Roadways, Waterways, and Stays under atomic Saga-protected checkout.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            { icon: Layers, title: '8-Microservice Spring Cloud Architecture', desc: 'Eureka service discovery, Reactive API Gateway with rate limiting, and database-per-service PostgreSQL isolation.' },
            { icon: ShieldCheck, title: 'Optimistic Locking & Saga Rollbacks', desc: '@Version seat locks (600s TTL) paired with idempotent payments and automatic compensating rollbacks.' },
            { icon: Cpu, title: 'Real-Time SSE Telemetry', desc: 'Live seat availability updates, dynamic surge pricing, and instant PNR route tracking.' },
            { icon: Globe2, title: 'Role-Isolated Governance', desc: 'Apple-glass Customer Worlds, Emerald Admin Command Center, and Red/Black SuperAdmin Control Tower.' },
          ].map((c) => (
            <div key={c.title} className="vc-card p-6 rounded-3xl space-y-2.5">
              <span className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <c.icon className="w-5 h-5" />
              </span>
              <h2 className="font-['Sora'] font-bold text-lg text-slate-900">{c.title}</h2>
              <p className="text-xs text-slate-600 leading-relaxed">{c.desc}</p>
            </div>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default AboutPage;