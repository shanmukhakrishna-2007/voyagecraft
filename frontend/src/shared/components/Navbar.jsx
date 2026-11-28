import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Globe2, Heart, Bell, Sparkles, User, Shield, ChevronDown,
  CreditCard, Users, BellRing, MapPin, QrCode, HelpCircle,
  Info, LayoutDashboard, Menu, X, LogOut
} from 'lucide-react';
import useAuthStore from '../store/authStore';
import useWishlistStore from '../store/wishlistStore';

const MODE_LINKS = [
  { to: '/airways', label: 'Airways' },
  { to: '/railways', label: 'Railways' },
  { to: '/roadways', label: 'Roadways' },
  { to: '/waterways', label: 'Waterways' },
  { to: '/stays', label: 'Stays' },
  { to: '/packages', label: 'Packages' },
];

const MORE_FEATURES = [
  { to: '/dashboard', label: 'My Bookings & Dashboard', icon: LayoutDashboard },
  { to: '/payments', label: 'Payments & Refunds', icon: CreditCard },
  { to: '/group-booking', label: 'Group Split Pay', icon: Users },
  { to: '/alerts', label: 'Fare Drop Alerts', icon: BellRing },
  { to: '/live-tracker', label: 'Live Route Tracker', icon: MapPin },
  { to: '/qr-pass', label: 'QR Boarding Pass', icon: QrCode },
  { to: '/wishlist', label: 'Saved Wishlist', icon: Heart },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/help', label: 'Help & Support', icon: HelpCircle },
  { to: '/about', label: 'About VoyageCraft', icon: Info },
];

export function Navbar() {
  const navigate = useNavigate();
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);
  const user = session?.user;
  const wishlistCount = useWishlistStore((s) => s.items?.length || 0);

  const [scrolled, setScrolled] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    const onClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('scroll', onScroll);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-200 ${
        scrolled
          ? 'bg-white/90 backdrop-blur-2xl border-b border-slate-200/80 shadow-sm'
          : 'bg-white/70 backdrop-blur-2xl border-b border-white/60'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2 font-['Sora'] font-bold text-lg text-slate-900 shrink-0">
          <span className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
            <Globe2 className="w-4 h-4" />
          </span>
          Voyage<span className="text-sky-600">Craft</span>
        </Link>

        {/* Center Navigation */}
        <nav className="hidden xl:flex items-center gap-1">
          {MODE_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-white/80'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}

          <NavLink
            to="/ai-planner"
            className={({ isActive }) =>
              `px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 transition ${
                isActive
                  ? 'bg-violet-600 text-white'
                  : 'text-violet-700 bg-violet-100/70 hover:bg-violet-100'
              }`
            }
          >
            <Sparkles className="w-3.5 h-3.5" /> AI Planner
          </NavLink>

          {/* All Features Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setMoreOpen((v) => !v)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold text-slate-700 hover:bg-white/80 flex items-center gap-1 transition"
            >
              More <ChevronDown className={`w-3.5 h-3.5 transition ${moreOpen ? 'rotate-180' : ''}`} />
            </button>

            {moreOpen && (
              <div className="absolute right-0 mt-2 w-64 p-2 rounded-2xl bg-white/95 backdrop-blur-2xl border border-slate-200/80 shadow-2xl grid grid-cols-1 gap-0.5">
                {MORE_FEATURES.map((f) => (
                  <button
                    key={f.to}
                    onClick={() => {
                      setMoreOpen(false);
                      navigate(f.to);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-slate-700 hover:bg-sky-50 hover:text-sky-700 flex items-center gap-2.5 transition"
                  >
                    <f.icon className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>{f.label}</span>
                  </button>
                ))}
                {user?.role === 'CUSTOMER' && (
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      navigate('/profile');
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-sky-100 text-sky-800 text-xs font-semibold"
                  >
                    My Profile
                  </button>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Right Quick Shortcuts & Auth */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => navigate('/payments')}
            className="hidden sm:flex p-2 rounded-full text-slate-600 hover:bg-white/80 transition"
            title="Payments & Refunds"
          >
            <CreditCard className="w-4 h-4" />
          </button>

          <button
            onClick={() => navigate('/wishlist')}
            className="relative p-2 rounded-full text-slate-600 hover:bg-white/80 transition"
            title="Wishlist"
          >
            <Heart className="w-4 h-4" />
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </button>

          <button
            onClick={() => navigate('/notifications')}
            className="p-2 rounded-full text-slate-600 hover:bg-white/80 transition"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
          </button>

          <button
            onClick={() => navigate('/help')}
            className="hidden sm:flex p-2 rounded-full text-slate-600 hover:bg-white/80 transition"
            title="Help & Support"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {user ? (
            <div className="hidden md:flex items-center gap-1.5 pl-1">
              {user.role === 'SUPER_ADMIN' && (
                <button
                  onClick={() => navigate('/superadmin')}
                  className="px-3 py-1.5 rounded-full bg-red-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Shield className="w-3.5 h-3.5" /> SuperAdmin
                </button>
              )}
              {(user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') && (
                <button
                  onClick={() => navigate('/admin')}
                  className="px-3 py-1.5 rounded-full bg-emerald-600 text-white text-xs font-bold"
                >
                  Admin
                </button>
              )}
              <button
                onClick={() => navigate('/dashboard')}
                className="px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <User className="w-3.5 h-3.5" />
                {user.fullName || user.name || 'Bookings'}
              </button>
              {user.role === 'CUSTOMER' && (
                <button
                  onClick={() => navigate('/profile')}
                  className="px-3 py-1.5 rounded-full bg-sky-50 text-sky-800 text-xs font-semibold"
                >
                  Profile
                </button>
              )}
              <button
                onClick={handleLogout}
                className="p-2 rounded-full text-slate-500 hover:text-red-600 hover:bg-red-50 transition"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition shadow-sm"
            >
              Sign In
            </button>
          )}

          {/* Mobile / Compact Menu Toggle */}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="xl:hidden p-2 rounded-full text-slate-700 hover:bg-white/80"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet All-Features Drawer */}
      {mobileOpen && (
        <div className="xl:hidden bg-white/95 backdrop-blur-2xl border-b border-slate-200 px-4 py-4 space-y-4 shadow-xl max-h-[80vh] overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            {MODE_LINKS.map((item) => (
              <button
                key={item.to}
                onClick={() => {
                  setMobileOpen(false);
                  navigate(item.to);
                }}
                className="px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-800 text-xs font-semibold"
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={() => {
                setMobileOpen(false);
                navigate('/ai-planner');
              }}
              className="px-3.5 py-1.5 rounded-full bg-violet-100 text-violet-700 text-xs font-semibold"
            >
              ✨ AI Planner
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200">
            {MORE_FEATURES.map((f) => (
              <button
                key={f.to}
                onClick={() => {
                  setMobileOpen(false);
                  navigate(f.to);
                }}
                className="p-2.5 rounded-xl bg-slate-50 hover:bg-sky-50 text-left text-xs font-medium text-slate-700 flex items-center gap-2"
              >
                <f.icon className="w-4 h-4 text-sky-600 shrink-0" />
                <span className="truncate">{f.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;