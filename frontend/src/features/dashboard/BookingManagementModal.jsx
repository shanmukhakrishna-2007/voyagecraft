import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';
import useInventorySearch from '../../shared/hooks/useInventorySearch';

const RESCHEDULE_MODES = [
  { query: 'AIRWAYS', type: 'AIRWAY', label: 'Airways' },
  { query: 'RAILWAYS', type: 'RAILWAY', label: 'Railways' },
  { query: 'ROADWAYS', type: 'ROADWAY', label: 'Roadways' },
  { query: 'WATERWAYS', type: 'WATERWAY', label: 'Waterways' },
  { query: 'STAYS', type: 'ACCOMMODATION', label: 'Stays' },
];

function RescheduleInventoryPicker({ mode, onModeChange, inventoryId, onInventoryChange }) {
  const { items, loading, error } = useInventorySearch(mode);
  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-xs font-semibold text-slate-700">Target mode
        <select value={mode} onChange={(event) => onModeChange(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal">
          {RESCHEDULE_MODES.map((option) => <option key={option.query} value={option.query}>{option.label}</option>)}
        </select>
      </label>
      <label className="block space-y-1 text-xs font-semibold text-slate-700">Available target inventory
        <select required disabled={loading || Boolean(error) || items.length === 0} value={inventoryId} onChange={(event) => onInventoryChange(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal">
          <option value="">{loading ? 'Loading live inventory…' : error ? 'Inventory unavailable' : items.length ? 'Select an available option' : 'No options returned'}</option>
          {items.map((item) => <option key={item.id} value={item.id}>{[item.title || item.id, item.origin && item.destination ? `${item.origin} → ${item.destination}` : null, item.departureTime].filter(Boolean).join(' · ')}</option>)}
        </select>
      </label>
      {error && <p role="alert" className="text-xs text-red-700">Could not load target inventory: {error}</p>}
    </div>
  );
}

export function BookingManagementModal({ booking, mode, onClose, onUpdated }) {
  const [inventoryId, setInventoryId] = useState('');
  const [inventoryMode, setInventoryMode] = useState('AIRWAYS');
  const [seatLabels, setSeatLabels] = useState('');
  const [passengerGenders, setPassengerGenders] = useState('');
  const [familyBooking, setFamilyBooking] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [previewState, setPreviewState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');

  useEffect(() => {
    if (!booking?.id || mode !== 'cancel') return undefined;
    let active = true;
    client.get(`/api/bookings/${encodeURIComponent(booking.id)}/cancel/preview`)
      .then(({ data }) => {
        if (active) setPreviewState({ bookingId: booking.id, data });
      })
      .catch((requestError) => {
        if (active) setPreviewState({ bookingId: booking.id, error: getApiErrorMessage(requestError) });
      });
    return () => { active = false; };
  }, [booking?.id, mode]);

  if (!booking || !mode) return null;

  const submit = async () => {
    setBusy(true);
    setError('');
    setResult('');
    try {
      const path = `/api/bookings/${encodeURIComponent(booking.id)}/${mode}`;
      const response = mode === 'cancel'
        ? await client.post(path)
        : await client.post(path, {
          inventoryId,
          inventoryType: RESCHEDULE_MODES.find((option) => option.query === inventoryMode)?.type,
          seatLabels: seatLabels.split(',').map((label) => label.trim()).filter(Boolean),
          passengerGenders: passengerGenders.split(',').map((gender) => gender.trim()).filter(Boolean),
          familyBooking,
          paymentMethod: paymentMethod || null,
        });
      setResult(mode === 'cancel'
        ? `Booking status: ${response.data?.status || 'Not returned by service'}. Refund: INR ${response.data?.refundAmount ?? 'not returned'}; cancellation fee: INR ${response.data?.cancellationFee ?? 'not returned'}.`
        : `Reschedule request processed${response.data?.bookingReference ? `: ${response.data.bookingReference}` : ''}${response.data?.status ? ` (${response.data.status})` : ''}.`);
      onUpdated?.(response.data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-labelledby="booking-action-title" className="vc-card w-full max-w-lg space-y-5 rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="booking-action-title" className="font-['Sora'] text-xl font-bold">{mode === 'cancel' ? 'Cancel booking' : 'Reschedule booking'}</h2>
            <p className="mt-1 text-sm text-slate-500">{booking.bookingReference || booking.id}</p>
          </div>
          <button type="button" aria-label="Close dialog" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>

        {mode === 'cancel' ? (
          <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="space-y-1">
              <p>Current booking total: {booking.currency || 'INR'} {booking.totalAmount ?? 'not provided'}.</p>
              {previewState?.bookingId !== booking.id && <p>Loading live refund preview…</p>}
              {previewState?.bookingId === booking.id && previewState.error && <p role="alert">Refund preview unavailable: {previewState.error}</p>}
              {previewState?.bookingId === booking.id && previewState.data && <>
                <p>Cancellation fee: {previewState.data.cancellationFeePercent}% ({booking.currency || 'INR'} {previewState.data.cancellationFee ?? 'not provided'}).</p>
                <p>Estimated refund: {booking.currency || 'INR'} {previewState.data.refundAmount ?? 'not provided'}.</p>
                {previewState.data.departureTime && <p>Departure: {new Date(previewState.data.departureTime).toLocaleString()}.</p>}
              </>}
            </div>
          </div>
        ) : (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">Rescheduling is supported by the service for confirmed, single-leg direct bookings.</p>
              <RescheduleInventoryPicker
                key={inventoryMode}
                mode={inventoryMode}
                onModeChange={(nextMode) => { setInventoryMode(nextMode); setInventoryId(''); }}
                inventoryId={inventoryId}
                onInventoryChange={setInventoryId}
              />
              <label className="block space-y-1 text-xs font-semibold text-slate-700">Seat/unit labels (optional, comma-separated)
                <input value={seatLabels} onChange={(event) => setSeatLabels(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal" placeholder="A1, A2" />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-slate-700">Passenger genders (optional, comma-separated)
                <input value={passengerGenders} onChange={(event) => setPassengerGenders(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal" placeholder="FEMALE, MALE" />
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input type="checkbox" checked={familyBooking} onChange={(event) => setFamilyBooking(event.target.checked)} />
                Traveling as a family group
              </label>
              <label className="block space-y-1 text-xs font-semibold text-slate-700">Payment method (if fare changes)
                <input value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-normal" />
              </label>
            </div>
        )}

        {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {result && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{result}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Close</button>
          {!result && <button type="button" disabled={busy || (mode === 'reschedule' && !inventoryId)} onClick={submit} className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {busy ? 'Submitting…' : mode === 'cancel' ? 'Confirm cancellation' : 'Request reschedule'}
          </button>}
        </div>
      </section>
    </div>
  );
}

export default BookingManagementModal;
