import { useEffect } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import { isUnitAvailable } from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function StaysRoomSelector({
  inventoryId,
  selectedUnitId,
  onSelect,
  occupancy,
  onOccupancyChange,
  mealPlan,
  onMealPlanChange,
  checkIn,
  checkOut,
  onDateChange,
  specialRequests,
  onSpecialRequestsChange,
}) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);

  useEffect(() => {
    if (!selectedUnitId || loading) return;
    if (error || !units.length || !isUnitAvailable(units.find((unit) => unit.id === selectedUnitId))) onSelect(null);
  }, [units, selectedUnitId, loading, error, onSelect]);

  return (
    <section className="space-y-4" aria-label="Live stay room selection and reservation details">
      <div>
        <h2 className="font-['Sora'] font-bold text-base">Live Room Availability</h2>
        <p className="text-xs text-slate-500">No room hold is created by selecting a unit.</p>
      </div>
      <LiveUnitsState loading={loading} error={error} units={units} onRetry={refresh} />
      {!loading && !error && units.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {units.map((unit) => {
            const active = selectedUnitId === unit.id;
            const available = isUnitAvailable(unit);
            const fee = Number(unit.extraFee);
            return (
              <button
                key={unit.id}
                type="button"
                disabled={!available}
                aria-pressed={active}
                onClick={() => onSelect(unit)}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  active ? 'border-rose-600 bg-rose-600 text-white'
                    : available ? 'border-rose-200 bg-rose-50 text-rose-900 hover:bg-rose-100'
                      : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                <span className="block font-bold">{unit.unitLabel}</span>
                <span className="mt-1 block">{unit.unitTier || unit.seatType || 'Room'}</span>
                {Number.isFinite(fee) && fee > 0 && <span className="mt-1 block">+₹{fee.toLocaleString('en-IN')}</span>}
                {!available && <span className="mt-1 block">{unit.status}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-700">
            Adults
            <input type="number" min="1" value={occupancy.adults} onChange={(event) => onOccupancyChange({ ...occupancy, adults: Number(event.target.value) })} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2" />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Children
            <input type="number" min="0" value={occupancy.children} onChange={(event) => onOccupancyChange({ ...occupancy, children: Number(event.target.value) })} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2" />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Meal preference
            <select value={mealPlan} onChange={(event) => onMealPlanChange(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2">
              <option value="NO_PREFERENCE">No preference</option>
              <option value="ROOM_ONLY">Room only</option>
              <option value="BREAKFAST">Breakfast</option>
              <option value="HALF_BOARD">Breakfast and dinner</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Check-in
              <input type="date" value={checkIn} onChange={(event) => onDateChange({ checkIn: event.target.value })} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2" />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Check-out
              <input type="date" value={checkOut} min={checkIn || undefined} onChange={(event) => onDateChange({ checkOut: event.target.value })} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2" />
            </label>
          </div>
          <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
            Special requests
            <textarea value={specialRequests} onChange={(event) => onSpecialRequestsChange(event.target.value)} rows="2" maxLength="500" placeholder="Requests are subject to property confirmation." className="mt-1 block w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2" />
          </label>
      </div>
    </section>
  );
}
