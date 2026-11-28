import { useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import { isChairCarUnit, isUnitAvailable } from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function RailwaysSeatMap({ inventoryId, selectedClass, selectedUnitId, onSelect }) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const classes = useMemo(
    () => [...new Set(units.map((unit) => unit.coachClass).filter(Boolean))],
    [units],
  );
  const [coachClass, setCoachClass] = useState(selectedClass || '');
  const activeCoachClass = classes.includes(coachClass) ? coachClass : '';
  const filtered = units.filter((unit) => !activeCoachClass || !unit.coachClass || unit.coachClass === activeCoachClass);
  const chairCar = filtered.length > 0 && filtered.every(isChairCarUnit);

  useEffect(() => {
    if (!selectedUnitId || loading) return;
    if (error || !units.length || !filtered.some((unit) => unit.id === selectedUnitId && isUnitAvailable(unit))) onSelect(null);
  }, [filtered, selectedUnitId, units, loading, error, onSelect]);

  return (
    <section className="space-y-4" aria-label="Live railway coach and seat map">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-['Sora'] font-bold text-base">Live Coach &amp; {chairCar ? 'Chair Car' : 'Berth'} Selection</h2>
          <p className="text-xs text-slate-500">Coach class and seat type are taken from live inventory.</p>
        </div>
        {classes.length > 0 && (
          <label className="text-xs font-semibold text-slate-600">
            Coach class
            <select value={activeCoachClass} onChange={(event) => setCoachClass(event.target.value)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
              <option value="">All classes</option>
              {classes.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        )}
      </div>
      <LiveUnitsState loading={loading} error={error} units={units} onRetry={refresh} />
      {!loading && !error && units.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {filtered.map((unit) => {
            const active = selectedUnitId === unit.id;
            const available = isUnitAvailable(unit);
            const chair = isChairCarUnit(unit);
            const label = chair ? (unit.seatType || 'Chair') : (unit.seatType || 'Berth');
            return (
              <button
                key={unit.id}
                type="button"
                disabled={!available}
                aria-pressed={active}
                onClick={() => onSelect(unit)}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  active ? 'border-emerald-600 bg-emerald-600 text-white'
                    : available ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                      : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                <span className="block font-bold">{unit.unitLabel}</span>
                <span className="mt-1 block">{unit.coachClass ? `${unit.coachClass} · ` : ''}{label}</span>
                {!chair && unit.deck && <span className="block">{unit.deck} berth</span>}
                {!available && <span className="mt-1 block">{unit.status}</span>}
              </button>
            );
          })}
        </div>
      )}
      {!loading && !error && units.length > 0 && filtered.length === 0 && (
        <p role="status" className="text-sm text-slate-600">No units are listed for the selected coach class.</p>
      )}
    </section>
  );
}
