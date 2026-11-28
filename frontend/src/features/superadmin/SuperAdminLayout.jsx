import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity, Users, Server, FileSearch, Sliders, ShieldAlert,
  CheckSquare, Megaphone, Flag, LogOut
} from 'lucide-react';
import useAuthStore from '../../shared/store/authStore';

const NAV = [
  { to: '/superadmin', label: 'System Overview', icon: Activity, end: true },
  { to: '/superadmin/admins', label: 'Admin Management', icon: Users },
  { to: '/superadmin/health', label: 'Service Health', icon: Server },
  { to: '/superadmin/audit', label: 'Audit Logs', icon: FileSearch },
  { to: '/superadmin/config', label: 'Global Config', icon: Sliders },
  { to: '/superadmin/users', label: 'Users & Security', icon: ShieldAlert },
  { to: '/superadmin/approvals', label: 'Approvals', icon: CheckSquare },
  { to: '/superadmin/broadcast', label: 'Broadcast', icon: Megaphone },
  { to: '/superadmin/flags', label: 'Feature Flags', icon: Flag },
];

export default function SuperAdminLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.session?.user);
  const logout = useAuthStore((s) => s.logout);

  return (
    <div data-portal="superadmin" className="min-h-screen bg-[#F4F7FB] text-slate-700 font-['Inter'] flex">
      <aside className="w-[260px] fixed inset-y-0 left-0 border-r flex flex-col z-30">
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#E11D48] text-white font-bold flex items-center justify-center text-xs">VC</div>
            <span className="font-['Space_Grotesk'] font-bold text-sm tracking-tight text-slate-800">VoyageCraft</span>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            SUPERADMIN
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center px-3 py-2.5 rounded-xl text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-rose-50 text-[#E11D48] border border-rose-100'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                }`
              }
            >
              <span className="flex items-center gap-2.5">
                <item.icon className="w-4 h-4" />
                {item.label}
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-white/[0.08]">
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" /> Terminate Session
          </button>
        </div>
      </aside>

      <div className="flex-1 pl-[240px] flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-20 border-t-2 border-t-[#E11D48] border-b px-6 flex items-center justify-between">
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-2 font-semibold text-emerald-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              ALL SYSTEMS OPERATIONAL
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-500 font-mono text-[11px]">
              ENV: PRODUCTION
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-xs">
            <div className="text-right">
              <p className="font-semibold text-slate-800">{user?.fullName || user?.name || 'Root Controller'}</p>
              <p className="text-[10px] text-[#E11D48] font-bold">SUPER_ADMIN</p>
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