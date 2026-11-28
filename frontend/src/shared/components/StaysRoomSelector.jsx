import { useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import { getUnitVisualTheme, isUnitAvailable } from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function StaysRoomSelector({
  inventoryId,
  selectedUnitId,
  selectedUnitIds = [],
  maxSelect = 1,
  onToggleUnit,
  onSelect,
  occupancy = { adults: 1, children: 0 },
  onOccupancyChange,
  mealPlan = 'NO_PREFERENCE',
  onMealPlanChange,
  checkIn = '',
  checkOut = '',
  onDateChange,
  specialRequests = '',
  onSpecialRequestsChange,
}) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [limitHint, setLimitHint] = useState('');

  // Normalize multi-select & single-select
  const effectiveSelectedIds = useMemo(() => {
    if (Array.isArray(selectedUnitIds) && selectedUnitIds.length > 0) {
      return selectedUnitIds;
    }
    if (selectedUnitId) return [selectedUnitId];
    return [];
  }, [selectedUnitIds, selectedUnitId]);

  // Categories
  const categories = useMemo(
    () => [...new Set(units.map((u) => u.seatType || u.unitTier).filter(Boolean))],
    [units],
  );

  const visibleUnits = useMemo(() => {
    return units.filter(
      (u) => !categoryFilter || (u.seatType || u.unitTier) === categoryFilter,
    );
  }, [units, categoryFilter]);

  // Is hostel / bunk property
  const isHostel = useMemo(() => {
    return units.some((u) =>
      /BUNK|DORM|BED|CAPSULE/i.test(`${u.seatType || ''} ${u.unitLabel || ''} ${u.unitTier || ''}`),
    );
  }, [units]);

  // Auto deselect invalid units
  useEffect(() => {
    if (!effectiveSelectedIds.length || loading) return;
    if (error || !units.length) {
      if (onSelect) onSelect(null);
      return;
    }
    const invalidIds = effectiveSelectedIds.filter(
      (id) => !isUnitAvailable(units.find((u) => u.id === id)),
    );
    if (invalidIds.length > 0) {
      invalidIds.forEach((id) => {
        const u = units.find((candidate) => candidate.id === id);
        if (u) {
          if (onToggleUnit) onToggleUnit(u);
          else if (onSelect) onSelect(null);
        }
      });
    }
  }, [units, effectiveSelectedIds, loading, error, onToggleUnit, onSelect]);

  const handleUnitClick = (unit) => {
    const isSelected = effectiveSelectedIds.includes(unit.id);
    if (isSelected) {
      setLimitHint('');
      if (onToggleUnit) onToggleUnit(unit);
      else if (onSelect) onSelect(null);
      return;
    }

    if (!isUnitAvailable(unit)) return;

    if (effectiveSelectedIds.length >= maxSelect && maxSelect > 0) {
      setLimitHint(`Selected ${maxSelect} of ${maxSelect} seats — deselect one to change`);
      return;
    }

    setLimitHint('');
    if (onToggleUnit) onToggleUnit(unit);
    else if (onSelect) onSelect(unit);
  };

  const getRoomMeta = (unit) => {
    const text = `${unit.seatType || ''} ${unit.unitTier || ''} ${unit.unitLabel || ''}`.toUpperCase();
    if (text.includes('KING')) {
      return { type: 'King Luxury Room', bed: '1 King Bed', icon: '👑', capacity: '2 Adults' };
    }
    if (text.includes('TWIN')) {
      return { type: 'Twin Comfort Room', bed: '2 Twin Beds', icon: '🛏️', capacity: '2 Adults' };
    }
    if (text.includes('SUITE') || text.includes('FAMILY')) {
      return { type: 'Family Suite', bed: 'King + Daybed', icon: '🏡', capacity: '4 Guests' };
    }
    if (text.includes('POOL') || text.includes('BALCONY')) {
      return { type: 'Balcony Pool-View', bed: '1 Queen Bed', icon: '🏊', capacity: '2 Adults' };
    }
    if (text.includes('BUNK') || text.includes('DORM')) {
      return { type: 'Hostel Sleeper Bunk', bed: '1 Bunk Bed', icon: '🛌', capacity: '1 Guest' };
    }
    return { type: unit.seatType || unit.unitTier || 'Standard Room', bed: 'Standard', icon: '🏨', capacity: '2 Adults' };
  };

  const renderUnitCard = (unit) => {
    const isSelected = effectiveSelectedIds.includes(unit.id);
    const theme = getUnitVisualTheme(unit, isSelected);
    const meta = getRoomMeta(unit);
    const fee = Number(unit.extraFee || 0);

    return (
      <div key={unit.id} className="group relative flex justify-center">
        <button
          type="button"
          disabled={!theme.interactive}
          aria-pressed={isSelected}
          aria-label={`${unit.unitLabel}, ${meta.type}, ${theme.badge}`}
          onClick={() => handleUnitClick(unit)}
          className={`relative transition-all duration-200 select-none flex flex-col justify-between p-3.5 text-left rounded-2xl border-2 w-full ${
            isHostel ? 'h-24' : 'h-28'
          } ${theme.className}`}
        >
          {/* Card Top: Number & Icon */}
          <div className="flex items-center justify-between w-full">
            <span className="font-['Space_Grotesk'] font-bold text-sm tracking-wide">
              {unit.unitLabel}
            </span>
            <span className="text-base" title={meta.type}>
              {meta.icon}
            </span>
          </div>

          {/* Card Middle: Category & Bed Layout */}
          <div className="w-full">
            <span className="block text-xs font-semibold truncate leading-tight">
              {meta.type}
            </span>
            <span className="block text-[10px] opacity-75 truncate leading-tight mt-0.5">
              {meta.bed} · {meta.capacity}
            </span>
          </div>

          {/* Card Bottom: Status / Extra Fee */}
          <div className="flex items-center justify-between w-full pt-1 border-t border-current/15 text-[10px] font-bold">
            <span>{theme.badge}</span>
            {fee > 0 && <span className="text-emerald-700 font-bold">+₹{fee.toLocaleString('en-IN')}</span>}
          </div>
        </button>

        {/* Hover Tooltip */}
        <div className="pointer-events-none absolute -top-8 z-30 hidden whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg group-hover:block">
          <span>{unit.unitLabel} · {meta.type} ({theme.badge})</span>
          {fee > 0 && <span className="ml-1 text-emerald-400">+₹{fee.toLocaleString('en-IN')}</span>}
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-4" aria-label="Live stay room selection and reservation details">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-['Sora'] font-bold text-base text-slate-900">
            {isHostel ? 'Hostel Sleeper Bunk & Dorm Map' : 'Property Floor & Room Availability'}
          </h2>
          <p className="text-xs text-slate-500">
            Multi-room live inventory synced directly with property availability.
          </p>
        </div>

        {categories.length > 1 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setCategoryFilter('')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                categoryFilter === ''
                  ? 'bg-rose-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  categoryFilter === cat
                    ? 'bg-rose-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Color Legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 rounded-xl bg-slate-50 p-2.5 border border-slate-200">
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-slate-300 bg-white" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-emerald-600 bg-emerald-600" />
          <span className="font-semibold text-emerald-800">Selected</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-indigo-200 bg-indigo-100" />
          <span>Male Booked</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-rose-200 bg-rose-100" />
          <span>Female Booked</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-slate-200 bg-slate-200" />
          <span>Locked</span>
        </div>
      </div>

      {limitHint && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs font-semibold text-amber-800">
          {limitHint}
        </div>
      )}

      <LiveUnitsState loading={loading} error={error} units={units} onRetry={refresh} />

      {!loading && !error && visibleUnits.length > 0 && (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 text-xs font-bold text-slate-700">
            <span>Room &amp; Bunk Floor Plan</span>
            <span className="text-slate-400 font-normal">
              Select 1 to {maxSelect} {isHostel ? 'bed(s)' : 'room(s)'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleUnits.map(renderUnitCard)}
          </div>
        </div>
      )}

      {!loading && !error && units.length > 0 && visibleUnits.length === 0 && (
        <p role="status" className="text-sm text-slate-600 text-center py-6">
          No rooms match this category filter.
        </p>
      )}

      {/* Reservation Details: Dates, Occupancy & Meal Plan */}
      <div className="grid gap-3.5 sm:grid-cols-2 pt-2">
        <label className="text-xs font-semibold text-slate-700">
          Adults
          <input
            type="number"
            min="1"
            max="10"
            value={occupancy.adults}
            onChange={(event) =>
              onOccupancyChange &&
              onOccupancyChange({ ...occupancy, adults: Math.max(1, Number(event.target.value)) })
            }
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
          />
        </label>

        <label className="text-xs font-semibold text-slate-700">
          Children
          <input
            type="number"
            min="0"
            max="10"
            value={occupancy.children}
            onChange={(event) =>
              onOccupancyChange &&
              onOccupancyChange({ ...occupancy, children: Math.max(0, Number(event.target.value)) })
            }
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
          />
        </label>

        <label className="text-xs font-semibold text-slate-700">
          Meal preference
          <select
            value={mealPlan}
            onChange={(event) => onMealPlanChange && onMealPlanChange(event.target.value)}
            className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
          >
            <option value="NO_PREFERENCE">No preference</option>
            <option value="ROOM_ONLY">Room only</option>
            <option value="BREAKFAST">Breakfast included</option>
            <option value="HALF_BOARD">Breakfast and dinner included</option>
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-semibold text-slate-700">
            Check-in
            <input
              type="date"
              value={checkIn}
              onChange={(event) => onDateChange && onDateChange({ checkIn: event.target.value })}
              className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Check-out
            <input
              type="date"
              value={checkOut}
              min={checkIn || undefined}
              onChange={(event) => onDateChange && onDateChange({ checkOut: event.target.value })}
              className="mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            />
          </label>
        </div>

        <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
          Special requests
          <textarea
            value={specialRequests}
            onChange={(event) =>
              onSpecialRequestsChange && onSpecialRequestsChange(event.target.value)
            }
            rows="2"
            maxLength="500"
            placeholder="Requests (e.g. quiet room, high floor, early check-in) are subject to property confirmation."
            className="mt-1 block w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
          />
        </label>
      </div>
    </section>
  );
}
