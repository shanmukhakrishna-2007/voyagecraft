import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Boxes, Package, TicketCheck, GitBranch, CreditCard, UserRoundPlus,
  Tag, LifeBuoy, MessageSquare, BarChart3, Search, LogOut, Activity, QrCode
} from 'lucide-react';
import useAuthStore from '../../shared/store/authStore';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/verify', label: 'Gate QR Scanner', icon: QrCode },
  { to: '/admin/packages', label: 'Packages', icon: Package },
  { to: '/admin/bookings', label: 'Bookings', icon: TicketCheck },
  { to: '/admin/assisted-booking', label: 'Assisted Booking', icon: UserRoundPlus },
  { to: '/admin/saga', label: 'Saga Monitor', icon: GitBranch },
  { to: '/admin/payments', label: 'Payments / Refunds', icon: CreditCard },
  { to: '/admin/promos', label: 'Promo Codes', icon: Tag },
  { to: '/admin/tickets', label: 'Support Tickets', icon: LifeBuoy },
  { to: '/admin/reviews', label: 'Reviews', icon: MessageSquare },
  { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.session?.user);
  const logout = useAuthStore((s) => s.logout);
  const [search, setSearch] = useState('');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div data-portal="admin" className="min-h-screen bg-[#F4F7FB] text-slate-700 font-['Inter'] flex">
      <aside className="w-[260px] fixed inset-y-0 left-0 border-r flex flex-col z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#059669] text-white font-bold flex items-center justify-center text-xs">
              VC
            </div>
            <span className="font-['Space_Grotesk'] font-bold text-sm tracking-tight text-slate-800">
              VoyageCraft
            </span>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            ADMIN
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-emerald-50 text-[#059669] border-l-2 border-[#059669]'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                }`
              }
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-white/[0.07] text-[11px] text-slate-400 space-y-2">
          <div className="flex items-center justify-between">
            <span>Command v2.4</span>
            <span className="flex items-center gap-1 text-emerald-400">
              <Activity className="w-3 h-3" /> Healthy
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full py-2 rounded-lg bg-white/[0.04] hover:bg-red-500/15 hover:text-red-400 text-xs font-medium flex items-center justify-center gap-2 transition duration-200"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 pl-[260px] flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-20 border-b px-6 flex items-center justify-between gap-4">
          <div className="relative w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Quick search PNR, route, or ticket..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/80 border border-slate-200 text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:border-[#059669]"
            />
          </div>

          <div className="flex items-center gap-4">
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              GATEWAY LIVE
            </span>
            <div className="flex items-center gap-2.5 pl-3 border-l border-white/10">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center">
                {(user?.fullName || user?.name || 'AD').slice(0, 2).toUpperCase()}
              </div>
              <div className="text-xs">
                <p className="font-semibold text-slate-800">{user?.fullName || user?.name || 'Ops Admin'}</p>
                <p className="text-[10px] text-slate-400">{user?.role || 'ADMIN'}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}