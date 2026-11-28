import { useEffect, useMemo, useState } from 'react';
import { Eye, X, RotateCcw } from 'lucide-react';
import DataTable from '../portal/components/DataTable';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

const currency = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

  const filtered = useMemo(() => bookings.filter((booking) => {
    const searchText = `${booking.bookingReference || ''} ${booking.customerName || ''} ${booking.customerEmail || ''}`.toLowerCase();
    return !query || searchText.includes(query.toLowerCase());
  }), [bookings, query]);

  const cancelBooking = async () => {
    if (!selected?.id) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await client.post(`/api/bookings/${encodeURIComponent(selected.id)}/cancel`);
      setBookings((current) => current.map((booking) => (booking.id === data.id ? data : booking)));
      setSelected(data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'bookingReference', header: 'Reference', render: (row) => <span className="font-['Space_Grotesk'] font-bold">{row.bookingReference}</span> },
    { key: 'customerName', header: 'Customer', render: (row) => <span>{row.customerName || row.customerEmail || '—'}</span> },
    { key: 'bookingType', header: 'Type' },
    { key: 'travelersCount', header: 'Pax' },
    { key: 'totalAmount', header: 'Amount', render: (row) => <span className="font-['Space_Grotesk'] font-bold">{currency(row.totalAmount)}</span> },
    { key: 'paidAmount', header: 'Paid', render: (row) => currency(row.paidAmount) },
    { key: 'status', header: 'Booking', render: (row) => <StatusPill status={row.status} /> },
    { key: 'view', header: 'Action', render: (row) => <button onClick={() => setSelected(row)} className="flex items-center gap-1 rounded bg-white/5 px-2.5 py-1 text-xs hover:bg-emerald-500/20"><Eye className="h-3.5 w-3.5" /> View</button> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Bookings Management</h1>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reference or customer…" className="rounded-lg border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs focus:border-[#10B981] focus:outline-none" />
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {loading ? <p role="status" className="text-sm text-slate-400">Loading bookings…</p> : filtered.length ? (
        <DataTable columns={columns} data={filtered} variant="admin" />
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-slate-400">No bookings returned by the service.</p>}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg space-y-4 rounded-xl border border-white/10 bg-[#0E141D] p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-['Space_Grotesk'] text-lg font-bold">{selected.bookingReference}</h3>
              <button onClick={() => setSelected(null)} aria-label="Close booking details"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-1.5 rounded-lg bg-white/[0.03] p-3 text-xs text-slate-300">
              <p>Customer: <span className="font-semibold text-white">{selected.customerName || 'Not provided'}</span></p>
              <p>Email: {selected.customerEmail || 'Not provided'}</p>
              <p>Booking type: {selected.bookingType}</p>
              <p>Passengers: {selected.travelersCount}</p>
              <p>Status: {selected.status}</p>
              <p>Refundable amount is calculated by the booking service at cancellation time.</p>
            </div>
            {selected.status === 'CONFIRMED' && (
              <button disabled={saving} onClick={cancelBooking} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-500 py-2.5 text-xs font-bold text-white disabled:opacity-50">
                <RotateCcw className="h-3.5 w-3.5" /> {saving ? 'Processing cancellation…' : 'Cancel booking & process refund'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
