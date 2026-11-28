import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bus, Plane, Ship, Train } from 'lucide-react';

const STAGES = [
  { label: 'Syncing Airways...', Icon: Plane, color: '#38BDF8' },
  { label: 'Checking Rail Corridors...', Icon: Train, color: '#10B981' },
  { label: 'Loading Sleeper Coaches...', Icon: Bus, color: '#F59E0B' },
  { label: 'Connecting Waterways...', Icon: Ship, color: '#06B6D4' },
];

export function TravelLoader({ text }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIndex((prev) => (prev + 1) % STAGES.length), 850);
    return () => clearInterval(id);
  }, []);

  const current = STAGES[index];
  const Icon = current.Icon;

  return (
    <div className="fixed inset-0 z-50 bg-[#070B14]/90 backdrop-blur-xl flex flex-col items-center justify-center p-6">
      <div style={{ perspective: 900 }} className="relative flex flex-col items-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            initial={{ opacity: 0, rotateY: -90, scale: 0.75 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, rotateY: 90, scale: 0.75 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="w-24 h-24 rounded-2xl bg-[#0F1626] border border-white/15 flex items-center justify-center"
            style={{ boxShadow: `0 0 40px ${current.color}55`, borderColor: current.color }}
          >
            <Icon className="w-11 h-11" style={{ color: current.color }} />
          </motion.div>
        </AnimatePresence>

        <p className="mt-5 text-sm font-semibold text-white font-num">
          {text || current.label}
        </p>

        <div className="flex items-center gap-1.5 mt-3">
          {STAGES.map((s, i) => (
            <span
              key={i}
              className="h-1.5 rounded-full transition-all duration-300"
              style={{
                width: i === index ? 24 : 6,
                backgroundColor: i === index ? s.color : 'rgba(255,255,255,0.2)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
export default TravelLoader;
