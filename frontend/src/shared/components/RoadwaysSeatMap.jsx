import { useCallback, useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import { isAdjacentFemaleUnitBlocked, isUnitAvailable } from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function RoadwaysSeatMap({
  inventoryId,
  selectedUnitId,
  selectedUnitIds,
  onSelect,
  onToggle,
  onClearSelection,
  passengerGender,
  onPassengerGenderChange,
  familyBooking,
  onFamilyBookingChange,
}) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const [deck, setDeck] = useState('ALL');
  const decks = useMemo(
    () => [...new Set(units.map((unit) => unit.deck).filter(Boolean))],
    [units],
  );
  const visibleUnits = units.filter((unit) => deck === 'ALL' || unit.deck === deck);
  const selectedIds = useMemo(
    () => selectedUnitIds || (selectedUnitId ? [selectedUnitId] : []),
    [selectedUnitIds, selectedUnitId],
  );
  const isBlockedByAdjacentGender = useCallback(
    (unit) => isAdjacentFemaleUnitBlocked(unit, units, passengerGender, familyBooking),
    [familyBooking, passengerGender, units],
  );

  useEffect(() => {
    if (!selectedIds.length || loading) return;
    if (error || !units.length) {
      if (onClearSelection) onClearSelection();
      else selectedIds.forEach((id) => {
        const selected = units.find((unit) => unit.id === id);
        if (selected) (onToggle || onSelect)(selected);
      });
      return;
    }
    selectedIds.forEach((id) => {
      const selected = units.find((unit) => unit.id === id);
      const restricted = String(selected?.genderRestriction).toUpperCase() === 'FEMALE_ONLY'
        && String(passengerGender).toUpperCase() !== 'FEMALE';
      if (!isUnitAvailable(selected) || restricted || isBlockedByAdjacentGender(selected)) {
        if (selected) (onToggle || onSelect)(selected);
      }
    });
  }, [units, selectedIds, passengerGender, isBlockedByAdjacentGender, onSelect, onToggle, onClearSelection, loading, error]);

  return (
    <section className="space-y-4" aria-label="Live bus seat and berth map">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-['Sora'] font-bold text-base">Live Bus Seats &amp; Berths</h2>
          <p className="text-xs text-slate-500">Only available units can be selected. Selection does not create a hold.</p>
        </div>
        <label className="text-xs font-semibold text-slate-600">
          Deck
          <select value={deck} onChange={(event) => setDeck(event.target.value)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
            <option value="ALL">All decks</option>
            {decks.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">
          Passenger gender
          <select value={passengerGender} onChange={(event) => onPassengerGenderChange(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2">
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other / prefer not to say</option>
          </select>
        </label>
        <label className="flex items-center gap-2 self-end rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
          <input type="checkbox" checked={familyBooking} onChange={(event) => onFamilyBookingChange(event.target.checked)} />
          Family / Group booking override
        </label>
      </div>
      <LiveUnitsState loading={loading} error={error} units={units} onRetry={refresh} />
      {!loading && !error && units.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {visibleUnits.map((unit) => {
            const active = selectedIds.includes(unit.id);
            const restricted = String(unit.genderRestriction).toUpperCase() === 'FEMALE_ONLY'
              && String(passengerGender).toUpperCase() !== 'FEMALE';
            const adjacentBlocked = isBlockedByAdjacentGender(unit);
            const available = isUnitAvailable(unit) && !restricted && !adjacentBlocked;
            return (
              <button
                key={unit.id}
                type="button"
                disabled={!available}
                aria-pressed={active}
                onClick={() => (onToggle || onSelect)(unit)}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  active ? 'border-amber-600 bg-amber-600 text-white'
                    : available ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                      : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                <span className="block font-bold">{unit.unitLabel}</span>
                <span className="mt-1 block">{unit.seatType || unit.unitTier || 'Bus unit'}{unit.deck ? ` · ${unit.deck}` : ''}</span>
                {adjacentBlocked && <span className="mt-1 block">Adjacent female passenger — group override required</span>}
                {restricted && <span className="mt-1 block">Female-only unit</span>}
                {!available && !adjacentBlocked && !restricted && <span className="mt-1 block">{unit.status}</span>}
              </button>
            );
          })}
        </div>
      )}
      {!loading && !error && units.length > 0 && visibleUnits.length === 0 && (
        <p role="status" className="text-sm text-slate-600">No units are listed for this deck.</p>
      )}
    </section>
  );
}
