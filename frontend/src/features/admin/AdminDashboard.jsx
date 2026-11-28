import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IndianRupee, TicketCheck, AlertTriangle, LifeBuoy, Plus } from 'lucide-react';
import KpiCard from '../portal/components/KpiCard';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

const currency = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      client.get('/api/admin/dashboard'),
      client.get('/api/admin/tickets'),
    ]).then(([dashboardResult, ticketsResult]) => {
      if (!active) return;
      const failures = [];
      if (dashboardResult.status === 'fulfilled' && dashboardResult.value.data) {
        setDashboard(dashboardResult.value.data);
      } else {
        failures.push(`Operations: ${dashboardResult.status === 'rejected'
          ? getApiErrorMessage(dashboardResult.reason)
          : 'service returned no dashboard data.'}`);
      }
      if (ticketsResult.status === 'fulfilled' && Array.isArray(ticketsResult.value.data)) {
        setTickets(ticketsResult.value.data);
      } else {
        failures.push(`Support tickets: ${ticketsResult.status === 'rejected'
          ? getApiErrorMessage(ticketsResult.reason)
          : 'service returned an invalid response.'}`);
      }
      setError(failures.join(' '));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const recentBookings = Array.isArray(dashboard?.recentBookings) ? dashboard.recentBookings : [];
  const lowCapacity = Array.isArray(dashboard?.lowCapacityItems) ? dashboard.lowCapacityItems : [];
  const openTickets = tickets.filter((ticket) => !['RESOLVED', 'CLOSED'].includes(String(ticket.status).toUpperCase())).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Command Overview</h1>
          <p className="text-xs text-slate-400">Live operational metrics from VoyageCraft services</p>
        </div>
        <button
          onClick={() => navigate('/admin/inventory')}
          className="flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-black transition duration-200 hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" /> Add Inventory
        </button>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Bookings" value={loading ? '…' : String(dashboard?.totalBookings ?? '—')} icon={TicketCheck} subtext="All booking records" />
        <KpiCard title="Inventory Items" value={loading ? '…' : String(dashboard?.totalInventoryItems ?? '—')} icon={IndianRupee} subtext="Live catalog" />
        <KpiCard title="Low Capacity" value={loading ? '…' : String(dashboard?.lowCapacityAlerts ?? '—')} alert icon={AlertTriangle} subtext="2 or fewer available units" onClick={() => navigate('/admin/inventory')} />
        <KpiCard title="Open Tickets" value={loading ? '…' : String(openTickets)} icon={LifeBuoy} subtext="Awaiting resolution" onClick={() => navigate('/admin/tickets')} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-['Space_Grotesk'] text-sm font-bold text-white">Recent Bookings</h2>
            <button onClick={() => navigate('/admin/bookings')} className="text-xs text-[#10B981] hover:underline">View All</button>
          </div>
          {loading ? <p className="text-xs text-slate-400">Loading bookings…</p> : recentBookings.length ? (
            <div className="space-y-2.5">
              {recentBookings.filter(Boolean).map((booking) => (
                <div key={booking.id || booking.bookingReference} className="flex items-center justify-between rounded-lg border border-white/[0.05] bg-white/[0.02] p-3 text-xs">
                  <div>
                    <p className="font-['Space_Grotesk'] font-bold text-white">{booking.bookingReference || booking.id}</p>
                    <p className="text-slate-400">{booking.customerName || booking.customerEmail || 'Customer'} · {booking.bookingType || 'Booking'}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-['Space_Grotesk'] font-bold">{currency(booking.totalAmount)}</span>
                    <StatusPill status={booking.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="text-xs text-slate-400">No bookings returned by the service.</p>}
        </section>

        <section className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-5 lg:col-span-5">
          <h2 className="mb-4 font-['Space_Grotesk'] text-sm font-bold text-white">Low Capacity Items</h2>
          {loading ? <p className="text-xs text-slate-400">Loading inventory…</p> : lowCapacity.length ? (
            <div className="space-y-4">
              {lowCapacity.filter(Boolean).map((item) => {
                const available = Number(item.availableUnits || 0);
                const total = Number(item.totalUnits || 0);
                const pct = total > 0 ? Math.round((available / total) * 100) : 0;
                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex justify-between gap-3 text-xs">
                      <span className="font-medium text-white">{item.title || item.name || item.destination || item.id}</span>
                      <span className="shrink-0 font-bold text-red-400">{available} left</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-red-500" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
                    </div>
                  </div>
                );
              })}
              <button
                onClick={() => navigate('/admin/inventory')}
                className="w-full rounded-lg border border-emerald-500/40 py-2 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/10"
              >
                Replenish Inventory
              </button>
            </div>
          ) : <p className="text-xs text-slate-400">No low-capacity items.</p>}
        </section>
      </div>
    </div>
  );
}
