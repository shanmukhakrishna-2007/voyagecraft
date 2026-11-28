import { useCallback, useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import {
  getUnitVisualTheme,
  isAdjacentFemaleUnitBlocked,
  isUnitAvailable,
} from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function RoadwaysSeatMap({
  inventoryId,
  selectedUnitId,
  selectedUnitIds = [],
  maxSelect = 1,
  onToggleUnit,
  onSelect,
  onToggle,
  onClearSelection,
  passengerGender = 'FEMALE',
  onPassengerGenderChange,
  familyBooking = false,
  onFamilyBookingChange,
}) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const [deckFilter, setDeckFilter] = useState('ALL');
  const [limitHint, setLimitHint] = useState('');

  // Normalize selected IDs
  const effectiveSelectedIds = useMemo(() => {
    if (Array.isArray(selectedUnitIds) && selectedUnitIds.length > 0) {
      return selectedUnitIds;
    }
    if (selectedUnitId) return [selectedUnitId];
    return [];
  }, [selectedUnitIds, selectedUnitId]);

  const getUnitDeck = (unit) => {
    if (unit?.deck) {
      if (unit.deck.includes('UPPER')) return 'UPPER_DECK';
      if (unit.deck.includes('LOWER')) return 'LOWER_DECK';
      return unit.deck;
    }
    const str = `${unit?.unitTier || ''} ${unit?.unitLabel || ''}`.toUpperCase();
    if (str.includes('UPPER') || str.startsWith('U')) return 'UPPER_DECK';
    if (str.includes('LOWER') || str.startsWith('L')) return 'LOWER_DECK';
    return 'LOWER_DECK';
  };

  const decks = useMemo(() => {
    const set = new Set();
    units.forEach((u) => set.add(getUnitDeck(u)));
    return [...set];
  }, [units]);

  const isBlockedByAdjacentGender = useCallback(
    (unit) => isAdjacentFemaleUnitBlocked(unit, units, passengerGender, familyBooking),
    [familyBooking, passengerGender, units],
  );

  // Auto deselect invalid units
  useEffect(() => {
    if (!effectiveSelectedIds.length || loading) return;
    if (error || !units.length) {
      if (onClearSelection) onClearSelection();
      else if (onSelect) onSelect(null);
      return;
    }

    effectiveSelectedIds.forEach((id) => {
      const selected = units.find((unit) => unit.id === id);
      if (!selected) return;
      const restricted =
        String(selected.genderRestriction).toUpperCase() === 'FEMALE_ONLY' &&
        String(passengerGender).toUpperCase() !== 'FEMALE';
      if (!isUnitAvailable(selected) || restricted || isBlockedByAdjacentGender(selected)) {
        if (onToggleUnit) onToggleUnit(selected);
        else if (onToggle) onToggle(selected);
        else if (onSelect) onSelect(null);
      }
    });
  }, [
    units,
    effectiveSelectedIds,
    passengerGender,
    isBlockedByAdjacentGender,
    onToggleUnit,
    onToggle,
    onSelect,
    onClearSelection,
    loading,
    error,
  ]);

  const handleUnitClick = (unit) => {
    const isSelected = effectiveSelectedIds.includes(unit.id);
    if (isSelected) {
      setLimitHint('');
      if (onToggleUnit) onToggleUnit(unit);
      else if (onToggle) onToggle(unit);
      else if (onSelect) onSelect(null);
      return;
    }

    const restricted =
      String(unit.genderRestriction).toUpperCase() === 'FEMALE_ONLY' &&
      String(passengerGender).toUpperCase() !== 'FEMALE';
    const adjacentBlocked = isBlockedByAdjacentGender(unit);
    const available = isUnitAvailable(unit) && !restricted && !adjacentBlocked;

    if (!available) return;

    if (effectiveSelectedIds.length >= maxSelect && maxSelect > 0) {
      setLimitHint(`Selected ${maxSelect} of ${maxSelect} seats — deselect one to change`);
      return;
    }

    setLimitHint('');
    if (onToggleUnit) onToggleUnit(unit);
    else if (onToggle) onToggle(unit);
    else if (onSelect) onSelect(unit);
  };

  // Classify units by deck and check layout type
  const lowerDeckUnits = useMemo(
    () => units.filter((u) => getUnitDeck(u) === 'LOWER_DECK'),
    [units],
  );
  const upperDeckUnits = useMemo(
    () => units.filter((u) => getUnitDeck(u) === 'UPPER_DECK'),
    [units],
  );

  const hasUpperDeck = upperDeckUnits.length > 0;

  const isSleeper = (unit) =>
    /BERTH|SLEEPER/i.test(`${unit?.seatType || ''} ${unit?.unitLabel || ''} ${unit?.unitTier || ''}`);

  // Group deck units by rows
  const groupDeckRows = (deckUnits) => {
    const rowMap = new Map();
    deckUnits.forEach((unit) => {
      let rowNum = unit.rowNumber;
      if (rowNum === null || rowNum === undefined) {
        const match = String(unit.unitLabel || '').match(/\d+/);
        rowNum = match ? parseInt(match[0], 10) : 1;
      }
      const existing = rowMap.get(rowNum) || [];
      existing.push(unit);
      rowMap.set(rowNum, existing);
    });

    return [...rowMap.entries()]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([rowNumber, rowUnits]) => ({
        rowNumber,
        units: rowUnits.sort((a, b) =>
          String(a.colLetter || a.unitLabel).localeCompare(String(b.colLetter || b.unitLabel)),
        ),
      }));
  };

  const renderUnitCard = (unit) => {
    const isSelected = effectiveSelectedIds.includes(unit.id);
    const restricted =
      String(unit.genderRestriction).toUpperCase() === 'FEMALE_ONLY' &&
      String(passengerGender).toUpperCase() !== 'FEMALE';
    const adjacentBlocked = isBlockedByAdjacentGender(unit);
    const isBlocked = restricted || adjacentBlocked;

    const theme = getUnitVisualTheme(unit, isSelected, isBlocked);
    const sleeper = isSleeper(unit);

    return (
      <div key={unit.id} className="group relative flex justify-center">
        <button
          type="button"
          disabled={!theme.interactive}
          aria-pressed={isSelected}
          aria-label={`${unit.unitLabel}, ${theme.badge}`}
          onClick={() => handleUnitClick(unit)}
          className={`relative transition-all duration-200 select-none flex ${
            sleeper
              ? 'h-13 w-24 sm:w-28 rounded-xl border-2 items-center p-1.5'
              : 'h-11 w-11 rounded-lg border-2 flex-col items-center justify-center'
          } ${theme.className}`}
        >
          {sleeper ? (
            <>
              {/* Pillow bar on left end */}
              <div
                className={`h-full w-2.5 rounded-l-md mr-2 transition-colors ${
                  isSelected
                    ? 'bg-emerald-300'
                    : theme.state === 'AVAILABLE'
                      ? 'bg-slate-300 group-hover:bg-emerald-400'
                      : 'bg-current opacity-30'
                }`}
              />
              <div className="flex-1 text-left">
                <span className="block font-['Space_Grotesk'] font-bold text-xs leading-none">
                  {unit.unitLabel.split(' ')[0]}
                </span>
                <span className="text-[9px] opacity-75 uppercase tracking-tighter">
                  {unit.seatType?.replace('_BERTH', '') || (getUnitDeck(unit) === 'UPPER_DECK' ? 'Upper' : 'Lower')}
                </span>
              </div>
            </>
          ) : (
            <>
              {/* Chair headrest curve */}
              <div
                className={`h-1 w-6 rounded-t-sm mb-0.5 transition-colors ${
                  isSelected
                    ? 'bg-emerald-300'
                    : theme.state === 'AVAILABLE'
                      ? 'bg-slate-300 group-hover:bg-emerald-400'
                      : 'bg-current opacity-30'
                }`}
              />
              <span className="font-['Space_Grotesk'] font-bold text-[11px] leading-none">
                {unit.unitLabel.split(' ')[0]}
              </span>
            </>
          )}

          {/* Female restriction ribbon icon */}
          {String(unit.genderRestriction).toUpperCase() === 'FEMALE_ONLY' && (
            <span
              className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-pink-500 text-[8px] font-bold text-white shadow"
              title="Female-only unit"
            >
              ♀
            </span>
          )}
        </button>

        {/* Hover tooltip */}
        <div className="pointer-events-none absolute -top-8 z-30 hidden whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white shadow-lg group-hover:block">
          <span>{unit.unitLabel} · {theme.badge}</span>
          {adjacentBlocked && <span className="ml-1 text-amber-300">(Adjacent to female)</span>}
        </div>
      </div>
    );
  };

  const renderChassis = (deckTitle, deckUnits, isLower) => {
    const deckRows = groupDeckRows(deckUnits);

    return (
      <div className="flex-1 min-w-[280px] rounded-3xl border-2 border-slate-200 bg-white shadow-lg overflow-hidden flex flex-col">
        {/* Front of bus header (driver / windshield) */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            <h3 className="font-['Sora'] text-xs font-bold text-slate-800 uppercase tracking-wider">
              {deckTitle}
            </h3>
          </div>

          {/* Steering wheel (in lower deck) or panoramic window (upper deck) */}
          <div className="flex items-center gap-2">
            {isLower ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-amber-200 text-[11px] font-semibold text-amber-900 shadow-xs">
                <svg className="w-3.5 h-3.5 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 2v20M2 12h20" />
                </svg>
                <span>Driver Cabin</span>
              </div>
            ) : (
              <span className="text-[10px] font-bold text-amber-700 uppercase tracking-widest bg-white px-2.5 py-1 rounded-full border border-amber-200">
                Front Panorama
              </span>
            )}
          </div>
        </div>

        {/* Bus Cabin Interior */}
        <div className="p-4 sm:p-5 space-y-3 flex-1 bg-slate-50/50">
          {deckRows.map((row) => {
            const count = row.units.length;
            const leftUnits = count <= 2 ? [row.units[0]] : row.units.slice(0, 2);
            const rightUnits = count <= 2 ? row.units.slice(1) : row.units.slice(2);

            return (
              <div key={row.rowNumber} className="flex items-center justify-between gap-2">
                {/* Left side units */}
                <div className="flex items-center gap-2 justify-end flex-1">
                  {leftUnits.map(renderUnitCard)}
                </div>

                {/* Central Aisle */}
                <div className="w-8 flex flex-col items-center justify-center">
                  <span className="text-[9px] font-bold text-slate-300">R{row.rowNumber}</span>
                  <div className="h-6 w-px bg-slate-200" />
                </div>

                {/* Right side units */}
                <div className="flex items-center gap-2 justify-start flex-1">
                  {rightUnits.map(renderUnitCard)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Rear of bus */}
        <div className="py-2.5 bg-slate-100 border-t border-slate-200 text-center">
          <span className="text-[9px] font-bold tracking-widest text-slate-400 uppercase">
            Bus Rear
          </span>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-4" aria-label="Live bus seat and berth map">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-['Sora'] font-bold text-base text-slate-900">
            Bus Chassis &amp; Sleeper Berths
          </h2>
          <p className="text-xs text-slate-500">
            Real-time live inventory with female-adjacent safety protection.
          </p>
        </div>

        {decks.length > 1 && (
          <div className="flex items-center gap-1.5">
            {['ALL', ...decks].map((deckName) => (
              <button
                key={deckName}
                type="button"
                onClick={() => setDeckFilter(deckName)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  deckFilter === deckName
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {deckName === 'ALL' ? 'Both Decks' : deckName.replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Passenger gender & safety options */}
      <div className="grid gap-3 sm:grid-cols-2 rounded-2xl bg-amber-50/60 p-3.5 border border-amber-200/80">
        <div>
          <label className="text-xs font-bold text-slate-700">Passenger Gender</label>
          <select
            value={passengerGender}
            onChange={(event) =>
              onPassengerGenderChange && onPassengerGenderChange(event.target.value)
            }
            className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold shadow-xs"
          >
            <option value="FEMALE">Female (Safe Adjacent Matching)</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other / Prefer not to say</option>
          </select>
        </div>

        <label className="flex items-center gap-2 self-end rounded-xl border border-amber-200 bg-white p-2.5 text-xs font-semibold text-amber-900 shadow-xs cursor-pointer">
          <input
            type="checkbox"
            checked={familyBooking}
            onChange={(event) =>
              onFamilyBookingChange && onFamilyBookingChange(event.target.checked)
            }
            className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
          />
          <span>Family / Group booking override (allow adjacent mixed gender)</span>
        </label>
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
          <span>Female Booked / ♀</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-slate-200 bg-slate-200" />
          <span>Locked</span>
        </div>
      </div>

      {limitHint && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs font-semibold text-amber-800"
        >
          {limitHint}
        </div>
      )}

      <LiveUnitsState loading={loading} error={error} units={units} onRetry={refresh} />

      {!loading && !error && units.length > 0 && (
        <div className="flex flex-col lg:flex-row gap-5 items-stretch justify-center">
          {(!hasUpperDeck || deckFilter === 'ALL' || deckFilter.includes('LOWER')) &&
            renderChassis('Lower Deck', lowerDeckUnits, true)}

          {hasUpperDeck && (deckFilter === 'ALL' || deckFilter.includes('UPPER')) &&
            renderChassis('Upper Deck', upperDeckUnits, false)}
        </div>
      )}

      {!loading && !error && units.length > 0 && lowerDeckUnits.length === 0 && upperDeckUnits.length === 0 && (
        <p role="status" className="text-sm text-slate-600 text-center py-6">
          No units are listed for this deck.
        </p>
      )}
    </section>
  );
}
