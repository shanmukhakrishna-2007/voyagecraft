import { useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import { getUnitVisualTheme, isUnitAvailable } from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function WaterwaysCabinMap({
  inventoryId,
  selectedUnitId,
  selectedUnitIds = [],
  maxSelect = 1,
  onToggleUnit,
  onSelect,
}) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const [deck, setDeck] = useState('');
  const [limitHint, setLimitHint] = useState('');

  // Normalize multi-select & single-select
  const effectiveSelectedIds = useMemo(() => {
    if (Array.isArray(selectedUnitIds) && selectedUnitIds.length > 0) {
      return selectedUnitIds;
    }
    if (selectedUnitId) return [selectedUnitId];
    return [];
  }, [selectedUnitIds, selectedUnitId]);

  const decks = useMemo(
    () => [...new Set(units.map((unit) => unit.deck).filter(Boolean))],
    [units],
  );

  const visibleUnits = useMemo(() => {
    return units.filter((unit) => !deck || unit.deck === deck);
  }, [units, deck]);

  // Check if vessel is a cruise ship (cabins/suites) or ferry/boat (seats)
  const isCruiseShip = useMemo(() => {
    return units.some((u) =>
      /CABIN|SUITE|STATEROOM/i.test(`${u.seatType || ''} ${u.unitLabel || ''} ${u.unitTier || ''}`),
    );
  }, [units]);

  // Clean up selected units that became unavailable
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

  const getCabinTypeDetails = (unit) => {
    const text = `${unit.seatType || ''} ${unit.unitTier || ''} ${unit.unitLabel || ''}`.toUpperCase();
    if (text.includes('SUITE') || text.includes('BALCONY')) {
      return { label: 'Balcony Suite', icon: '🌅', isSuite: true };
    }
    if (text.includes('OCEAN') || text.includes('WINDOW')) {
      return { label: 'Oceanview', icon: '🪟', isOcean: true };
    }
    if (text.includes('INTERIOR')) {
      return { label: 'Interior Cabin', icon: '🛏️', isInterior: true };
    }
    if (text.includes('SHARED') || text.includes('FEMALE')) {
      return { label: 'Shared Cabin', icon: '👭', isShared: true };
    }
    return { label: unit.seatType || unit.unitTier || 'Cabin', icon: '⚓' };
  };

  const renderUnitCard = (unit) => {
    const isSelected = effectiveSelectedIds.includes(unit.id);
    const theme = getUnitVisualTheme(unit, isSelected);
    const fee = Number(unit.extraFee || 0);
    const multiplier = Number(unit.priceMultiplier || 1);
    const cabinInfo = getCabinTypeDetails(unit);

    return (
      <div key={unit.id} className="group relative flex justify-center">
        <button
          type="button"
          disabled={!theme.interactive}
          aria-pressed={isSelected}
          aria-label={`${unit.unitLabel}, ${cabinInfo.label}, ${theme.badge}`}
          onClick={() => handleUnitClick(unit)}
          className={`relative transition-all duration-200 select-none flex ${
            isCruiseShip
              ? 'h-18 w-full sm:w-44 rounded-2xl border-2 flex-col justify-between p-2.5 text-left'
              : 'h-12 w-16 sm:w-20 rounded-xl border-2 flex-col items-center justify-center p-1'
          } ${theme.className}`}
        >
          {isCruiseShip ? (
            <>
              <div className="flex items-center justify-between w-full">
                <span className="font-['Space_Grotesk'] font-bold text-xs truncate max-w-[100px]">
                  {unit.unitLabel}
                </span>
                <span className="text-sm" title={cabinInfo.label}>
                  {cabinInfo.icon}
                </span>
              </div>

              <div className="flex items-center justify-between w-full mt-1">
                <span className="text-[10px] opacity-80 truncate">{cabinInfo.label}</span>
                {unit.deck && (
                  <span className="text-[9px] rounded bg-cyan-100/60 px-1 py-0.5 text-cyan-900 font-semibold truncate max-w-[60px]">
                    {unit.deck}
                  </span>
                )}
              </div>

              {fee > 0 && (
                <div className="text-[9px] font-bold text-emerald-700 mt-0.5">
                  +₹{fee.toLocaleString('en-IN')}
                </div>
              )}
            </>
          ) : (
            <>
              <span className="font-['Space_Grotesk'] font-bold text-xs leading-none">
                {unit.unitLabel}
              </span>
              <span className="text-[9px] opacity-75 uppercase leading-none mt-1">
                {unit.seatType || 'Seat'}
              </span>
              {fee > 0 && (
                <span className="text-[8px] font-bold text-emerald-700 leading-none mt-0.5">
                  +₹{fee}
                </span>
              )}
            </>
          )}

          {/* Surcharge dot */}
          {(fee > 0 || multiplier > 1) && !isCruiseShip && (
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-500 text-[8px] font-bold text-white shadow">
              +
            </span>
          )}
        </button>

        {/* Hover Tooltip */}
        <div className="pointer-events-none absolute -top-8 z-30 hidden whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg group-hover:block">
          <span>{unit.unitLabel} · {cabinInfo.label} ({theme.badge})</span>
          {unit.deck && <span className="ml-1 text-cyan-300">[{unit.deck}]</span>}
          {fee > 0 && <span className="ml-1 text-emerald-400">+₹{fee.toLocaleString('en-IN')}</span>}
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-4" aria-label="Live vessel deck and cabin map">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-['Sora'] font-bold text-base text-slate-900">
            {isCruiseShip ? 'Cruise Ship Deck & Staterooms' : 'Vessel Hull Deck & Seating'}
          </h2>
          <p className="text-xs text-slate-500">
            Select available sea-view cabins and deck units with live status updates.
          </p>
        </div>

        {decks.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setDeck('')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                deck === ''
                  ? 'bg-cyan-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Decks
            </button>
            {decks.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setDeck(item)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  deck === item
                    ? 'bg-cyan-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {item}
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
        <div className="relative mx-auto max-w-4xl rounded-t-[80px] rounded-b-[40px] border-2 border-cyan-200 bg-gradient-to-b from-cyan-50/40 via-white to-cyan-50/60 shadow-xl overflow-hidden p-6 sm:p-8">
          {/* Tapered Ship Bow (Prow & Anchor) */}
          <div className="flex flex-col items-center justify-center pb-6 border-b border-cyan-100">
            <div className="flex items-center justify-center h-10 w-10 rounded-full bg-cyan-100 text-cyan-800 shadow-inner">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="5" r="3" />
                <line x1="12" y1="8" x2="12" y2="22" />
                <path d="M5 12H2a10 10 0 0 0 20 0h-3" />
              </svg>
            </div>
            <span className="mt-2 text-[10px] font-bold uppercase tracking-widest text-cyan-800">
              Ship Prow · Forward Bridge · {deck || 'All Decks'}
            </span>
          </div>

          {/* Cabin or Seating Grid */}
          <div className="py-6">
            <div
              className={`grid gap-3 justify-center ${
                isCruiseShip
                  ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-6'
              }`}
            >
              {visibleUnits.map(renderUnitCard)}
            </div>
          </div>

          {/* Ship Stern (Aft / Wake) */}
          <div className="flex flex-col items-center justify-center pt-6 border-t border-cyan-100">
            <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-700">
              Aft Deck · Stern
            </span>
            <div className="mt-2 flex gap-1 items-center opacity-40">
              <span className="h-1 w-8 rounded-full bg-cyan-400" />
              <span className="h-1 w-14 rounded-full bg-cyan-400" />
              <span className="h-1 w-8 rounded-full bg-cyan-400" />
            </div>
          </div>
        </div>
      )}

      {!loading && !error && units.length > 0 && visibleUnits.length === 0 && (
        <p role="status" className="text-sm text-slate-600 text-center py-6">
          No cabins or seats are listed for this deck.
        </p>
      )}
    </section>
  );
}
