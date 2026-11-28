import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plane, Train, Bus, Ship, Hotel, Sparkles, Search,
  ShieldCheck, Globe2, ArrowRight, Clock, Compass
} from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import RouteMapAnimation from './components/RouteMapAnimation';
import WondersCarousel from './components/WondersCarousel';

const HERO_PHRASES = [
  'Fly Above the Clouds.',
  'Ride Across Scenic Valleys.',
  'Sail Into Endless Horizons.',
  'Wake Up Inside Seven Wonders.',
];

const BG_PHOTOS = [
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1800&q=85',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1800&q=85',
  'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1800&q=85',
];

const MODES = [
  { id: 'airways', label: 'Airways', path: '/airways', icon: Plane, color: 'text-sky-600 bg-sky-100/80', desc: 'Flights & smart fare calendars' },
  { id: 'railways', label: 'Railways', path: '/railways', icon: Train, color: 'text-emerald-600 bg-emerald-100/80', desc: 'Trains, PNR & live status' },
  { id: 'roadways', label: 'Roadways', path: '/roadways', icon: Bus, color: 'text-amber-600 bg-amber-100/80', desc: 'Luxury sleepers & cabs' },
  { id: 'waterways', label: 'Waterways', path: '/waterways', icon: Ship, color: 'text-cyan-600 bg-cyan-100/80', desc: 'Ocean cruises & ferries' },
  { id: 'stays', label: 'Stays', path: '/stays', icon: Hotel, color: 'text-rose-600 bg-rose-100/80', desc: 'Cliffside resorts & villas' },
];

export function LandingPage() {
  const navigate = useNavigate();
  const [activeMode, setActiveMode] = useState('airways');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [bgIdx, setBgIdx] = useState(0);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');

  useEffect(() => {
    const t1 = setInterval(() => setPhraseIdx((i) => (i + 1) % HERO_PHRASES.length), 3200);
    const t2 = setInterval(() => setBgIdx((i) => (i + 1) % BG_PHOTOS.length), 7000);
    return () => {
      clearInterval(t1);
      clearInterval(t2);
    };
  }, []);

  const currentMode = MODES.find((m) => m.id === activeMode) || MODES[0];

  return (
    <div data-mode={activeMode} className="min-h-screen bg-[#F4F7FB] text-slate-900 relative overflow-x-hidden">
      <Navbar />

      {/* HERO WITH CLEAR SCENIC TRAVEL BACKGROUND + APPLE GLASS */}
      <section className="relative pt-28 pb-20 overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.img
            key={bgIdx}
            src={BG_PHOTOS[bgIdx]}
            alt="Travel scenery"
            initial={{ opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2 }}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
        </AnimatePresence>
        {/* Soft Apple Luminous Wash for crisp readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-white/55 via-white/45 to-[#F4F7FB] backdrop-blur-[2px] pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Frosted Glass Hero Card */}
            <div className="lg:col-span-6 vc-card rounded-3xl p-7 sm:p-9 space-y-6">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 border border-white text-sky-700 text-xs font-semibold shadow-sm">
                <Globe2 className="w-3.5 h-3.5" /> VoyageCraft • One Globe, Five Worlds
              </span>

              <div className="space-y-1.5">
                <h1 className="font-['Sora'] text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
                  One Ticket. Every Journey.
                </h1>
                <div className="h-9 overflow-hidden flex items-center">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={phraseIdx}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      transition={{ duration: 0.35 }}
                      className="font-['Playfair_Display'] italic text-2xl mode-text font-semibold"
                    >
                      {HERO_PHRASES[phraseIdx]}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                VoyageCraft unites <strong>Airways, Railways, Roadways, Waterways, and Stays</strong> in one calm, Apple-inspired booking hub with live 10-minute seat locks and Saga refund protection.
              </p>

              {/* Search Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigate(currentMode.path);
                }}
                className="p-3 rounded-2xl bg-white/75 border border-white/90 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap gap-1.5">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setActiveMode(m.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                        activeMode === m.id ? 'mode-btn' : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      <m.icon className="w-3.5 h-3.5" /> {m.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="From"
                    className="sm:col-span-4 px-3.5 py-2.5 rounded-xl bg-white/90 border border-slate-200/80 text-sm focus:outline-none focus:border-sky-500"
                  />
                  <input
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="To"
                    className="sm:col-span-4 px-3.5 py-2.5 rounded-xl bg-white/90 border border-slate-200/80 text-sm focus:outline-none focus:border-sky-500"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-4 py-2.5 px-4 rounded-xl mode-btn font-bold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Search className="w-3.5 h-3.5" /> Explore {currentMode.label}
                  </button>
                </div>
              </form>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-medium">
                <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Saga Protected</span>
                <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-sky-600" /> 10-Min Lock</span>
                <button onClick={() => navigate('/ai-planner')} className="text-violet-700 font-semibold flex items-center gap-1 hover:underline">
                  <Sparkles className="w-3.5 h-3.5" /> AI Planner
                </button>
              </div>
            </div>

            {/* Right Column: Simple Animated Route Map */}
            <div className="lg:col-span-6">
              <RouteMapAnimation />
            </div>
          </div>
        </div>
      </section>

      {/* 5 WORLDS INTRODUCTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-sky-600 inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" /> Five Worlds, One Platform
          </span>
          <h2 className="font-['Sora'] text-3xl font-bold text-slate-900">Built for Every Way You Move</h2>
          <p className="text-sm text-slate-600">
            Book flights, trains, luxury sleepers, ocean cruises, and stays under one unified journey.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => navigate(m.path)}
              className="vc-card p-6 rounded-2xl text-left hover:-translate-y-1 transition-all group flex flex-col justify-between"
            >
              <div>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${m.color}`}>
                  <m.icon className="w-5 h-5" />
                </div>
                <h3 className="font-['Sora'] font-bold text-base text-slate-900">{m.label}</h3>
                <p className="text-xs text-slate-500 mt-1">{m.desc}</p>
              </div>
              <span className="text-xs font-semibold text-sky-600 mt-4 inline-flex items-center gap-1">
                Explore <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* SEVEN WONDERS / NATIONAL / INTERNATIONAL */}
      <WondersCarousel />

      {/* BOOKING CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        <div className="vc-card rounded-3xl p-8 sm:p-12 flex flex-wrap items-center justify-between gap-6 border border-white">
          <div className="max-w-xl space-y-2">
            <p className="font-['Playfair_Display'] italic text-lg text-sky-700">
              “Travel is the only thing you buy that makes you richer.”
            </p>
            <h2 className="font-['Sora'] text-2xl sm:text-3xl font-bold text-slate-900">
              Ready to Craft Your Next Journey?
            </h2>
          </div>
          <div className="flex gap-3">
            <button onClick={() => navigate('/packages')} className="px-6 py-3 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center gap-1.5">
              Browse Packages <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

export default LandingPage;