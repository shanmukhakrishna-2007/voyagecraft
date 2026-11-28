import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-white/10 bg-[#070B14]/90 backdrop-blur-xl mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
        <div className="col-span-2 md:col-span-1 space-y-3">
          <div className="flex items-center gap-2 font-bold text-white">
            <Compass className="w-5 h-5 mode-text" />
            VoyageCraft
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            One Globe, 5 Worlds. Atomic multi-modal travel orchestration powered by Spring Boot Saga & React 19.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">5 Worlds</h4>
          <ul className="space-y-2 text-xs text-slate-400">
            <li><Link to="/airways" className="hover:text-sky-400">Airways</Link></li>
            <li><Link to="/railways" className="hover:text-emerald-400">Railways</Link></li>
            <li><Link to="/roadways" className="hover:text-amber-400">Roadways</Link></li>
            <li><Link to="/waterways" className="hover:text-cyan-400">Waterways</Link></li>
            <li><Link to="/stays" className="hover:text-rose-400">Stays & Resorts</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">Platform</h4>
          <ul className="space-y-2 text-xs text-slate-400">
            <li><Link to="/packages" className="hover:text-white">Curated Packages</Link></li>
            <li><Link to="/ai-planner" className="hover:text-white">AI Trip Planner</Link></li>
            <li><Link to="/dashboard" className="hover:text-white">Traveler Dashboard</Link></li>
            <li><Link to="/about" className="hover:text-white">About & Architecture</Link></li>
            <li><Link to="/help" className="hover:text-white">Help Center</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">Engine Guarantees</h4>
          <ul className="space-y-2 text-xs text-slate-400 font-num">
            <li>• Zero Overbooking (@Version)</li>
            <li>• 10-Min Atomic Seat Lock</li>
            <li>• Idempotent Payments</li>
            <li>• Real-Time SSE Streams</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/5 py-5 text-center text-xs text-slate-500">
        © 2026 VoyageCraft Travel Group. One Globe, 5 Worlds.
      </div>
    </footer>
  );
}
export default Footer;
