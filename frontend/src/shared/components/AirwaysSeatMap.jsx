import { useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import { isUnitAvailable } from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function AirwaysSeatMap({ inventoryId, selectedUnitId, onSelect }) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const [zone, setZone] = useState('');
  const zones = useMemo(
    () => [...new Set(units.map((unit) => unit.unitTier).filter(Boolean))],
    [units],
  );
  const visibleUnits = units.filter((unit) => !zone || unit.unitTier === zone);
  const rows = useMemo(() => {
    const groups = new Map();
    visibleUnits.forEach((unit) => {
      if (unit.rowNumber === null || unit.rowNumber === undefined) return;
      const current = groups.get(unit.rowNumber) || [];
      current.push(unit);
      groups.set(unit.rowNumber, current);
    });
    return [...groups.entries()]
      .sort(([left], [right]) => Number(left) - Number(right))
      .map(([number, rowUnits]) => ({
        number,
        units: rowUnits.sort((left, right) => String(left.colLetter || '').localeCompare(String(right.colLetter || ''))),
      }));
  }, [visibleUnits]);

  useEffect(() => {
    if (!selectedUnitId || loading) return;
    if (error || !units.length || !isUnitAvailable(units.find((unit) => unit.id === selectedUnitId))) onSelect(null);
  }, [units, selectedUnitId, loading, error, onSelect]);

  const renderUnit = (unit) => {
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
        className={`rounded-lg border p-2 text-center text-xs transition ${
          active ? 'border-sky-600 bg-sky-600 text-white'
            : available ? 'border-sky-200 bg-sky-50 text-sky-900 hover:bg-sky-100'
              : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
        }`}
      >
        <span className="block font-bold">{unit.unitLabel}</span>
        {unit.seatType && <span className="block">{unit.seatType}</span>}
        {Number.isFinite(fee) && fee > 0 && <span className="block">+₹{fee.toLocaleString('en-IN')}</span>}
        {!available && <span className="block">{unit.status}</span>}
      </button>
    );
  };

  return (
    <section className="space-y-4" aria-label="Live cabin seat map">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-['Sora'] font-bold text-base">Live Cabin Seat Map</h2>
          <p className="text-xs text-slate-500">Availability is read from inventory; no seat is held by selecting it.</p>
        </div>
        {zones.length > 1 && (
          <label className="text-xs font-semibold text-slate-600">
            Cabin zone
            <select value={zone} onChange={(event) => setZone(event.target.value)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
              <option value="">All zones</option>
              {zones.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        )}
      </div>
      <LiveUnitsState loading={loading} error={error} units={units} onRetry={refresh} />
      {!loading && !error && units.length > 0 && (
        rows.length > 0 ? (
          <div className="space-y-2 rounded-2xl border border-slate-200/70 bg-white/75 p-4">
            {rows.map((row) => (
              <div key={row.number} className="flex items-center gap-2">
                <span className="w-7 text-center text-[11px] font-bold text-slate-500">{row.number}</span>
                <div className="grid flex-1 grid-cols-3 gap-1.5 sm:grid-cols-6">{row.units.map(renderUnit)}</div>
              </div>
            ))}
            {visibleUnits.filter((unit) => unit.rowNumber === null || unit.rowNumber === undefined).length > 0 && (
              <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-3">
                {visibleUnits.filter((unit) => unit.rowNumber === null || unit.rowNumber === undefined).map(renderUnit)}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{visibleUnits.map(renderUnit)}</div>
        )
      )}
      {!loading && !error && units.length > 0 && visibleUnits.length === 0 && (
        <p role="status" className="text-sm text-slate-600">No units match this cabin zone.</p>
      )}
    </section>
  );
}
