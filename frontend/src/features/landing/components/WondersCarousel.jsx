import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, ArrowRight, ChevronLeft, ChevronRight, Sparkles, Quote, Pause, Play } from 'lucide-react';

const WONDERS_LIST = [
  // Seven Wonders
  {
    id: 'taj-mahal',
    name: 'Taj Mahal',
    location: 'Agra, India',
    category: 'Seven Wonders',
    tag: 'Wonder of the World',
    quote: 'A teardrop on the cheek of time — where marble catches the first blush of dawn.',
    description: 'Ivory-white marble mausoleum on the southern bank of the Yamuna, celebrated for its flawless symmetry and Mughal artistry.',
    image: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/railways',
  },
  {
    id: 'petra',
    name: 'Petra — The Rose City',
    location: 'Ma’an, Jordan',
    category: 'Seven Wonders',
    tag: 'Wonder of the World',
    quote: 'Carved straight into rose-red canyon stone, waiting patiently across millennia.',
    description: 'Ancient Nabataean rock-cut city reached through the dramatic Siq gorge, opening onto the iconic Treasury facade.',
    image: 'https://images.unsplash.com/photo-1579606032821-4e6161c81bd3?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/airways',
  },
  {
    id: 'colosseum',
    name: 'The Colosseum',
    location: 'Rome, Italy',
    category: 'Seven Wonders',
    tag: 'Wonder of the World',
    quote: 'Every arch echoes two thousand years of history under the golden Roman sun.',
    description: 'The largest ancient amphitheatre ever built, standing at the heart of Rome as an enduring emblem of classical engineering.',
    image: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/airways',
  },
  {
    id: 'machu-picchu',
    name: 'Machu Picchu',
    location: 'Cusco Region, Peru',
    category: 'Seven Wonders',
    tag: 'Wonder of the World',
    quote: 'Above the clouds, stone terraces meet the mist of the sacred Andes.',
    description: '15th-century Inca citadel perched high on an Andean mountain ridge, framed by emerald peaks and dramatic valleys.',
    image: 'https://images.unsplash.com/photo-1587595431973-160d0d94add1?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/packages',
  },
  {
    id: 'great-wall',
    name: 'Great Wall of China',
    location: 'Beijing, China',
    category: 'Seven Wonders',
    tag: 'Wonder of the World',
    quote: 'A stone ribbon winding across mountain ridges as far as the horizon stretches.',
    description: 'Historic fortifications stretching thousands of kilometres across rugged northern ridges and watchtowers.',
    image: 'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/airways',
  },
  {
    id: 'chichen-itza',
    name: 'Chichén Itzá',
    location: 'Yucatán, Mexico',
    category: 'Seven Wonders',
    tag: 'Wonder of the World',
    quote: 'Where ancient astronomy and stepped stone align with every equinox.',
    description: 'Iconic Mayan temple city crowned by El Castillo, renowned for its acoustic precision and celestial architecture.',
    image: 'https://images.unsplash.com/photo-1518638150340-f706e86654de?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/packages',
  },
  {
    id: 'christ-redeemer',
    name: 'Christ the Redeemer',
    location: 'Rio de Janeiro, Brazil',
    category: 'Seven Wonders',
    tag: 'Wonder of the World',
    quote: 'Open arms over Guanabara Bay, framed by tropical peaks and Atlantic light.',
    description: 'Art Deco statue atop Mount Corcovado offering sweeping 360-degree panoramas of Rio’s coastline and rainforest.',
    image: 'https://images.unsplash.com/photo-1483729558449-99ef09a8c325?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/airways',
  },

  // National (India)
  {
    id: 'kerala-backwaters',
    name: 'Alleppey Backwaters',
    location: 'Kerala, India',
    category: 'National',
    tag: 'Incredible India',
    quote: 'Drift slowly past emerald palms where water replaces every road.',
    description: 'Serene network of lagoons, canals, and traditional wooden houseboats gliding through lush coastal villages.',
    image: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/waterways',
  },
  {
    id: 'ladakh-pangong',
    name: 'Pangong Lake & Leh',
    location: 'Ladakh, India',
    category: 'National',
    tag: 'Incredible India',
    quote: 'High-altitude silence painted in shifting shades of cobalt and turquoise.',
    description: 'Himalayan alpine lake surrounded by dramatic barren peaks, monasteries, and unforgettable high-pass road trips.',
    image: 'https://images.unsplash.com/photo-1506038634487-60a69ae4b7b1?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/roadways',
  },
  {
    id: 'goa-coast',
    name: 'Goa Golden Coast',
    location: 'Goa, India',
    category: 'National',
    tag: 'Incredible India',
    quote: 'Warm sea breeze, pastel heritage lanes, and sunsets that never rush.',
    description: 'Sun-drenched beaches, Portuguese-era quarters, cliffside resorts, and coastal cruises along the Arabian Sea.',
    image: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/stays',
  },
  {
    id: 'jaipur-palaces',
    name: 'Jaipur — The Pink City',
    location: 'Rajasthan, India',
    category: 'National',
    tag: 'Incredible India',
    quote: 'Terracotta palaces, hilltop forts, and royal craft alive in every bazaar.',
    description: 'Rajasthan’s storied capital blending Amber Fort, Hawa Mahal, and vibrant heritage hospitality.',
    image: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/railways',
  },

  // International
  {
    id: 'santorini',
    name: 'Santorini Caldera',
    location: 'Cyclades, Greece',
    category: 'International',
    tag: 'Global Icon',
    quote: 'Whitewashed cliffs suspended between deep Aegean blue and amber dusk.',
    description: 'Volcanic island jewel famed for cliffside villages, blue-domed chapels, and sunset sailing across the caldera.',
    image: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/waterways',
  },
  {
    id: 'kyoto',
    name: 'Kyoto Historic District',
    location: 'Kyoto, Japan',
    category: 'International',
    tag: 'Global Icon',
    quote: 'Lantern-lit timber alleys, vermilion gates, and tranquil cedar temples.',
    description: 'Japan’s cultural heartland uniting centuries-old shrines, bamboo groves, and seamless bullet-train access.',
    image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/packages',
  },
  {
    id: 'swiss-alps',
    name: 'Interlaken & Swiss Alps',
    location: 'Bernese Oberland, Switzerland',
    category: 'International',
    tag: 'Global Icon',
    quote: 'Snow-dusted peaks mirrored in glacier-fed lakes beside panoramic rail lines.',
    description: 'Alpine meadows, scenic mountain railways, and crisp lakeside retreats across the heart of Switzerland.',
    image: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/railways',
  },
  {
    id: 'bali',
    name: 'Ubud & Bali Coast',
    location: 'Bali, Indonesia',
    category: 'International',
    tag: 'Global Icon',
    quote: 'Emerald rice terraces at sunrise, volcanic cliffs and ocean calm by dusk.',
    description: 'Tropical island sanctuary blending cliffside villas, sacred water temples, and serene coastal escapes.',
    image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&h=800&q=80',
    route: '/stays',
  },
];

const CATEGORIES = ['All', 'Seven Wonders', 'National', 'International'];

export function WondersCarousel() {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('All');
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const list = useMemo(
    () => (filter === 'All' ? WONDERS_LIST : WONDERS_LIST.filter((item) => item.category === filter)),
    [filter]
  );

  const safeIndex = index % Math.max(list.length, 1);
  const current = list[safeIndex];

  useEffect(() => {
    if (paused || list.length < 2) return undefined;
    const nextItem = list[(safeIndex + 1) % list.length];
    if (nextItem?.image) {
      const img = new Image();
      img.src = nextItem.image;
    }
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % list.length);
    }, 3500);
    return () => clearInterval(timer);
  }, [paused, list, safeIndex]);

  const handleFilterChange = (category) => {
    setFilter(category);
    setIndex(0);
  };

  if (!current) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-sky-600 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Curated Inspiration
          </span>
          <h2 className="font-['Sora'] text-3xl sm:text-4xl font-bold text-slate-900 mt-1">
            Wonders & Iconic Destinations
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => handleFilterChange(category)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition ${
                filter === category
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white/75 backdrop-blur-md border border-white/70 text-slate-700 hover:bg-white'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </div>

      <div className="vc-card rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Uniform-height destination photography */}
        <div className="lg:col-span-7 relative h-[320px] sm:h-[420px] w-full overflow-hidden bg-slate-200">
          <AnimatePresence mode="wait">
            <motion.img
              key={current.id}
              src={current.image}
              alt={current.name}
              initial={{ opacity: 0.35, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.35 }}
              transition={{ duration: 0.55 }}
              className="w-full h-full object-cover object-center"
            />
          </AnimatePresence>

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent pointer-events-none" />

          <span className="absolute top-4 left-4 px-3.5 py-1 rounded-full text-xs font-bold bg-white/85 backdrop-blur-md text-slate-900 shadow-sm">
            {current.tag}
          </span>

          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">
            <span className="text-xs font-semibold bg-slate-900/55 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-sky-300" /> {current.location}
            </span>
            <span className="text-xs font-medium bg-slate-900/55 backdrop-blur-md px-2.5 py-1 rounded-full">
              {safeIndex + 1} / {list.length}
            </span>
          </div>
        </div>

        {/* Editorial details & quote */}
        <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-between">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="space-y-4"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-sky-600">
                {current.category}
              </p>
              <h3 className="font-['Sora'] text-2xl sm:text-3xl font-bold text-slate-900">
                {current.name}
              </h3>

              <blockquote className="relative pl-4 border-l-2 border-sky-500/70">
                <Quote className="w-4 h-4 text-sky-500/60 mb-1" />
                <p className="font-['Playfair_Display'] italic text-base sm:text-lg text-slate-800 leading-relaxed">
                  “{current.quote}”
                </p>
              </blockquote>

              <p className="text-sm text-slate-600 leading-relaxed">
                {current.description}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="pt-6 mt-6 border-t border-slate-200/70 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1.5">
              {list.slice(0, 7).map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIndex(idx)}
                  aria-label={`Show ${item.name}`}
                  className={`h-1.5 rounded-full transition-all ${
                    safeIndex === idx ? 'w-6 bg-sky-600' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Resume slideshow' : 'Pause slideshow'}
                className="p-2.5 rounded-full bg-white/80 border border-slate-200 hover:bg-white text-slate-700 transition"
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev - 1 + list.length) % list.length)}
                aria-label="Previous destination"
                className="p-2.5 rounded-full bg-white/80 border border-slate-200 hover:bg-white text-slate-700 transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev + 1) % list.length)}
                aria-label="Next destination"
                className="p-2.5 rounded-full bg-white/80 border border-slate-200 hover:bg-white text-slate-700 transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate(current.route || '/packages')}
                className="px-5 py-2.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition"
              >
                Explore <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default WondersCarousel;