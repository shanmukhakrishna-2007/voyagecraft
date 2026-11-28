import { useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import {
  getUnitVisualTheme,
  isChairCarUnit,
  isSeniorEligible,
  isUnitAvailable,
} from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function RailwaysSeatMap({
  inventoryId,
  selectedClass,
  selectedUnitId,
  selectedUnitIds = [],
  maxSelect = 1,
  onToggleUnit,
  onSelect,
  passengers = [],
  passengerAge,
  passengerGender,
}) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const [limitHint, setLimitHint] = useState('');

  // Normalize selected IDs
  const effectiveSelectedIds = useMemo(() => {
    if (Array.isArray(selectedUnitIds) && selectedUnitIds.length > 0) {
      return selectedUnitIds;
    }
    if (selectedUnitId) return [selectedUnitId];
    return [];
  }, [selectedUnitIds, selectedUnitId]);

  const getUnitClass = (unit) => {
    if (unit?.coachClass) return unit.coachClass;
    const str = `${unit?.unitTier || ''} ${unit?.unitLabel || ''}`.toUpperCase();
    if (str.includes('EXEC') || str.startsWith('E')) return 'EC';
    if (str.includes('CHAIR') || str.startsWith('C')) return 'CC';
    if (str.includes('1A')) return '1A';
    if (str.includes('2A')) return '2A';
    if (str.includes('3A') || str.includes('3E')) return '3A';
    return 'SL';
  };

  const classes = useMemo(() => {
    const set = new Set();
    units.forEach((u) => set.add(getUnitClass(u)));
    return [...set];
  }, [units]);

  const [coachClass, setCoachClass] = useState(selectedClass || '');
  const activeCoachClass = classes.includes(coachClass) ? coachClass : classes[0] || '';

  const filtered = useMemo(() => {
    return units.filter(
      (unit) => !activeCoachClass || getUnitClass(unit) === activeCoachClass,
    );
  }, [units, activeCoachClass]);

  // Determine if coach is chair car vs sleeper
  const isChairCar = useMemo(() => {
    if (filtered.length === 0) return isChairCarUnit({ coachClass: activeCoachClass });
    return filtered.every(isChairCarUnit) || isChairCarUnit({ coachClass: activeCoachClass }) || activeCoachClass === 'CC' || activeCoachClass === 'EC';
  }, [filtered, activeCoachClass]);

  // Check if any passenger qualifies for senior priority
  const hasSeniorPassenger = useMemo(() => {
    if (passengerAge != null && isSeniorEligible(passengerAge, passengerGender)) {
      return true;
    }
    if (Array.isArray(passengers) && passengers.length > 0) {
      return passengers.some((p) => isSeniorEligible(p.age, p.gender));
    }
    return false;
  }, [passengers, passengerAge, passengerGender]);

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

  // Helper to identify berth type
  const getBerthTypeInfo = (unit) => {
    const text = `${unit.seatType || ''} ${unit.unitLabel || ''}`.toUpperCase();
    if (text.includes('SIDE_LOWER') || text.includes('SL')) return { short: 'SL', label: 'Side Lower', isLower: true };
    if (text.includes('SIDE_UPPER') || text.includes('SU')) return { short: 'SU', label: 'Side Upper', isLower: false };
    if (text.includes('LOWER') || text.includes('LB')) return { short: 'LB', label: 'Lower', isLower: true };
    if (text.includes('MIDDLE') || text.includes('MB')) return { short: 'MB', label: 'Middle', isLower: false };
    if (text.includes('UPPER') || text.includes('UB')) return { short: 'UB', label: 'Upper', isLower: false };
    if (text.includes('WINDOW')) return { short: 'W', label: 'Window', isWindow: true };
    if (text.includes('AISLE')) return { short: 'A', label: 'Aisle', isAisle: true };
    return { short: 'BERTH', label: unit.seatType || 'Berth' };
  };

  // Check if unit is senior preferred (Lower Berth or Window)
  const isSeniorPreferred = (unit) => {
    if (!hasSeniorPassenger) return false;
    const info = getBerthTypeInfo(unit);
    return isUnitAvailable(unit) && (info.isLower || info.isWindow);
  };

  // Group sleeper units into coach bays
  const bays = useMemo(() => {
    if (isChairCar) return [];
    const baySize =
      activeCoachClass === '1A' ? 4 : activeCoachClass === '2A' ? 6 : 8;

    const sorted = [...filtered].sort((a, b) => {
      const numA = parseInt(String(a.unitLabel).replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(String(b.unitLabel).replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

    const bayGroups = [];
    for (let i = 0; i < sorted.length; i += baySize) {
      bayGroups.push({
        bayNumber: Math.floor(i / baySize) + 1,
        units: sorted.slice(i, i + baySize),
      });
    }
    return bayGroups;
  }, [filtered, isChairCar, activeCoachClass]);

  // Group chair car units into rows
  const chairCarRows = useMemo(() => {
    if (!isChairCar) return [];
    const rowMap = new Map();
    filtered.forEach((unit) => {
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
  }, [filtered, isChairCar]);

  const renderBerthUnit = (unit) => {
    const isSelected = effectiveSelectedIds.includes(unit.id);
    const theme = getUnitVisualTheme(unit, isSelected);
    const info = getBerthTypeInfo(unit);
    const seniorPriority = isSeniorPreferred(unit);

    return (
      <div key={unit.id} className="group relative flex justify-center">
        <button
          type="button"
          disabled={!theme.interactive}
          aria-pressed={isSelected}
          aria-label={`${unit.unitLabel}, ${info.label}, ${theme.badge}`}
          onClick={() => handleUnitClick(unit)}
          className={`relative h-12 w-20 sm:w-24 rounded-xl border-2 transition-all duration-200 select-none flex flex-col items-center justify-center p-1 ${
            seniorPriority && theme.state === 'AVAILABLE'
              ? 'ring-2 ring-amber-400 border-amber-300 bg-amber-50/50'
              : theme.className
          }`}
        >
          {/* Berth capsule indicator */}
          <div className="flex items-center justify-between w-full px-1">
            <span className="font-['Space_Grotesk'] font-bold text-xs truncate max-w-[55px]">
              {unit.unitLabel.split(' ')[0]}
            </span>
            <span
              className={`rounded px-1 py-0.2 text-[9px] font-bold ${
                isSelected
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {info.short}
            </span>
          </div>

          <span className="text-[9px] opacity-75 truncate leading-none mt-0.5">
            {info.label}
          </span>

          {seniorPriority && (
            <span
              className="absolute -top-1.5 -right-1 flex items-center justify-center rounded-full bg-amber-500 px-1 text-[8px] font-bold text-white shadow"
              title="Senior Priority Berth"
            >
              ★ Senior
            </span>
          )}
        </button>

        {/* Hover Tooltip */}
        <div className="pointer-events-none absolute -top-8 z-30 hidden whitespace-nowrap rounded-md bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-white shadow-lg group-hover:block">
          <span>{unit.unitLabel} · {info.label} ({theme.badge})</span>
          {seniorPriority && <span className="ml-1 text-amber-300">★ Senior Priority</span>}
        </div>
      </div>
    );
  };

  const renderChairUnit = (unit) => {
    const isSelected = effectiveSelectedIds.includes(unit.id);
    const theme = getUnitVisualTheme(unit, isSelected);
    const info = getBerthTypeInfo(unit);
    const seniorPriority = isSeniorPreferred(unit);

    return (
      <div key={unit.id} className="group relative flex justify-center">
        <button
          type="button"
          disabled={!theme.interactive}
          aria-pressed={isSelected}
          aria-label={`${unit.unitLabel}, ${theme.badge}`}
          onClick={() => handleUnitClick(unit)}
          className={`relative h-11 w-11 sm:h-12 sm:w-12 rounded-xl border-2 transition-all duration-200 select-none flex flex-col items-center justify-center ${
            seniorPriority && theme.state === 'AVAILABLE'
              ? 'ring-2 ring-amber-400 border-amber-300 bg-amber-50/50'
              : theme.className
          }`}
        >
          {/* Chair headrest */}
          <div
            className={`h-1 w-6 rounded-t-sm mb-0.5 ${
              isSelected ? 'bg-emerald-300' : 'bg-slate-300'
            }`}
          />
          <span className="font-['Space_Grotesk'] font-bold text-xs leading-none">
            {unit.unitLabel.split(' ')[0]}
          </span>
          <span className="text-[8px] opacity-75 uppercase leading-none mt-0.5">
            {info.short === 'W' ? 'Win' : info.short === 'A' ? 'Ais' : 'Chair'}
          </span>

          {seniorPriority && (
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-500 text-[8px] font-bold text-white shadow">
              ★
            </span>
          )}
        </button>

        <div className="pointer-events-none absolute -top-8 z-30 hidden whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg group-hover:block">
          <span>{unit.unitLabel} · {theme.badge}</span>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-4" aria-label="Live railway coach and seat map">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-['Sora'] font-bold text-base text-slate-900">
            Train Coach Shell · {isChairCar ? 'Chair Car' : 'Berths'}
          </h2>
          <p className="text-xs text-slate-500">
            Real coach layout with bay dividers and senior lower-berth priority.
          </p>
        </div>

        {classes.length > 0 && (
          <div className="flex items-center gap-1.5">
            {classes.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setCoachClass(cls)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  activeCoachClass === cls
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Class {cls}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Senior Priority banner if active */}
      {hasSeniorPassenger && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2 text-xs font-semibold text-amber-900">
          <span className="text-amber-600 font-bold text-sm">★</span>
          <span>Senior Priority active (Male ≥ 60, Female ≥ 45): Lower Berth &amp; Window highlighted with gold rings.</span>
        </div>
      )}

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
        {hasSeniorPassenger && (
          <div className="flex items-center gap-1.5 text-amber-700">
            <span className="h-3.5 w-3.5 rounded border-2 border-amber-400 bg-amber-50" />
            <span className="font-bold">★ Senior Priority</span>
          </div>
        )}
      </div>

      {limitHint && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs font-semibold text-amber-800">
          {limitHint}
        </div>
      )}

      <LiveUnitsState loading={loading} error={error} units={units} onRetry={refresh} />

      {!loading && !error && filtered.length > 0 && (
        <div className="rounded-3xl border-2 border-slate-300 bg-slate-100 shadow-xl overflow-hidden max-w-4xl mx-auto">
          {/* Coach Exterior Roof & Gangway header */}
          <div className="flex items-center justify-between px-6 py-3 bg-gradient-to-r from-slate-800 to-slate-900 text-white">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-['Space_Grotesk'] text-xs font-bold tracking-wider">
                COACH {activeCoachClass} · {isChairCar ? 'Vande Bharat / Executive Chair' : 'Mainline Express'}
              </span>
            </div>
            <span className="text-[10px] tracking-widest text-slate-400 uppercase font-semibold">
              Doors / Vestibule ◄►
            </span>
          </div>

          {/* Coach Body */}
          <div className="p-4 sm:p-6 bg-slate-50 space-y-5">
            {isChairCar ? (
              /* Chair Car Coach Layout */
              <div className="space-y-3">
                {chairCarRows.map((row) => {
                  const isEC = activeCoachClass === 'EC';
                  const left = isEC ? row.units.slice(0, 2) : row.units.slice(0, 2);
                  const right = isEC ? row.units.slice(2, 4) : row.units.slice(2);

                  return (
                    <div key={row.rowNumber} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 justify-end flex-1">
                        {left.map(renderChairUnit)}
                      </div>

                      {/* Aisle */}
                      <div className="w-10 sm:w-12 flex flex-col items-center justify-center">
                        <span className="text-[10px] font-bold text-slate-400">Row {row.rowNumber}</span>
                        <div className="h-6 w-px bg-slate-300" />
                      </div>

                      <div className="flex items-center gap-2 justify-start flex-1">
                        {right.map(renderChairUnit)}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Sleeper / AC Coach Layout with Visual Bay Dividers */
              <div className="space-y-5">
                {bays.map((bay) => {
                  const is1A = activeCoachClass === '1A';
                  const is2A = activeCoachClass === '2A';
                  const mainUnits = is1A
                    ? bay.units
                    : is2A
                      ? bay.units.slice(0, 4)
                      : bay.units.slice(0, 6);
                  const sideUnits = is1A ? [] : is2A ? bay.units.slice(4) : bay.units.slice(6);

                  const mid = Math.ceil(mainUnits.length / 2);
                  const facingA = mainUnits.slice(0, mid);
                  const facingB = mainUnits.slice(mid);

                  return (
                    <div
                      key={bay.bayNumber}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-2"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-[11px] font-bold text-slate-600">
                        <span>{is1A ? `Cabin / Coupe ${bay.bayNumber}` : `Bay ${bay.bayNumber}`}</span>
                        <span className="text-[10px] font-normal text-slate-400">
                          {is1A ? 'Private lockable enclosure' : '6 Facing Berths + Side Corridor'}
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                        {/* Main Bay: Two facing rows */}
                        <div className="flex items-center gap-3 flex-1 justify-center sm:justify-start">
                          <div className="flex flex-col gap-1.5">
                            {facingA.map(renderBerthUnit)}
                          </div>
                          <div className="text-[10px] font-bold text-slate-300 px-1">◀ Facing ▶</div>
                          <div className="flex flex-col gap-1.5">
                            {facingB.map(renderBerthUnit)}
                          </div>
                        </div>

                        {/* Corridor / Aisle */}
                        {sideUnits.length > 0 && (
                          <div className="h-full border-l border-dashed border-slate-300 px-2 flex flex-col items-center justify-center">
                            <span className="text-[9px] font-bold tracking-widest text-slate-400 uppercase rotate-90 sm:rotate-0 my-1">
                              Aisle
                            </span>
                          </div>
                        )}

                        {/* Side Berths */}
                        {sideUnits.length > 0 && (
                          <div className="flex flex-col gap-1.5 justify-center">
                            {sideUnits.map(renderBerthUnit)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Coach Vestibule Footer */}
          <div className="flex items-center justify-center py-2.5 bg-slate-200 border-t border-slate-300 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
            Vestibule Gangway · Exit Doors
          </div>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <p role="status" className="text-sm text-slate-600 text-center py-6">
          No units are listed for the selected coach class.
        </p>
      )}
    </section>
  );
}
