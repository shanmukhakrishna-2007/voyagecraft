import { useEffect, useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
import client, { getApiErrorMessage } from '../../shared/api/client';

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export default function AdminReportsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/bookings/admin')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Booking service returned an invalid response.');
        setBookings(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const monthlyRevenue = useMemo(() => {
    const months = new Map();
    bookings.forEach((booking) => {
      const date = new Date(booking.createdAt);
      if (Number.isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const row = months.get(key) || {
        month: date.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
        timestamp: new Date(date.getFullYear(), date.getMonth(), 1).getTime(),
        revenue: 0,
      };
      row.revenue += Number(booking.paidAmount || 0);
      months.set(key, row);
    });
    return [...months.values()].sort((first, second) => first.timestamp - second.timestamp);
  }, [bookings]);

  const exportCsv = () => {
    const header = ['Booking Reference', 'Created At', 'Customer Email', 'Status', 'Travellers', 'Total Amount', 'Paid Amount'];
    const rows = bookings.map((booking) => [
      booking.bookingReference,
      booking.createdAt,
      booking.customerEmail,
      booking.status,
      booking.travelersCount,
      booking.totalAmount,
      booking.paidAmount,
    ]);
    const blob = new Blob([[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'voyagecraft-bookings.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Operational Reports</h1>
        <div className="flex gap-2">
          <button disabled={!bookings.length} onClick={exportCsv} className="flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-bold text-black disabled:opacity-50"><Download className="h-4 w-4" /> Export bookings CSV</button>
          <button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold"><Printer className="h-4 w-4" /> Print</button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      <section className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-5">
        <h2 className="mb-4 font-['Space_Grotesk'] text-sm font-bold text-white">Monthly paid booking totals (₹)</h2>
        {loading ? <p role="status" className="text-sm text-slate-400">Loading booking data…</p> : monthlyRevenue.length ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyRevenue}>
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} />
                <Tooltip contentStyle={{ backgroundColor: 'rgba(255,255,255,0.94)', borderColor: 'rgba(148,163,184,0.25)', color: '#334155', backdropFilter: 'blur(24px)', borderRadius: 12, fontSize: 12 }} />
                <Line type="monotone" dataKey="revenue" stroke="#059669" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : !loading && <p className="text-sm text-slate-400">No booking revenue data returned by the service.</p>}
      </section>
    </div>
  );
}
