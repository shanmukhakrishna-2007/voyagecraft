import { useNavigate } from 'react-router-dom';
import { Heart, Trash2, ArrowRight } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import useWishlistStore from '../../shared/store/wishlistStore';

export function WishlistPage() {
  const navigate = useNavigate();
  const { items, toggleWishlist } = useWishlistStore();

  return (
    <div data-mode="stays" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <div>
          <h1 className="font-['Sora'] text-3xl font-bold flex items-center gap-2.5">
            <Heart className="w-7 h-7 text-rose-500 fill-current" /> Saved Wishlist
          </h1>
          <p className="text-xs text-slate-500 mt-1">Routes, stays, and packages saved for your upcoming trips</p>
        </div>

        {items.length === 0 ? (
          <div className="vc-card rounded-3xl p-14 text-center space-y-4">
            <Heart className="w-10 h-10 text-rose-500 mx-auto opacity-80" />
            <h2 className="font-['Sora'] text-xl font-bold text-slate-900">No saved trips yet</h2>
            <p className="text-xs text-slate-500">Tap the heart icon on any stay, cruise, or route to save it here.</p>
            <button onClick={() => navigate('/stays')} className="px-5 py-2.5 rounded-full mode-btn font-bold text-xs">
              Explore Stays &amp; Routes
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {items.map((item) => (
              <div key={item.id} className="vc-card p-5 rounded-3xl flex flex-col justify-between space-y-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                    {item.mode || 'SAVED'}
                  </span>
                  <h3 className="font-['Sora'] font-bold text-lg text-slate-900 mt-2">{item.title || item.name}</h3>
                  <p className="text-xs text-slate-500">{item.city || item.route || 'VoyageCraft Selection'}</p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-200/70">
                  <span className="font-['Space_Grotesk'] font-bold text-lg text-slate-900">
                    ₹{Number(item.price || 4999).toLocaleString('en-IN')}
                  </span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => toggleWishlist(item)} className="p-2 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => navigate('/stays')} className="px-3.5 py-2 rounded-xl mode-btn font-bold text-xs flex items-center gap-1">
                      Book <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default WishlistPage;