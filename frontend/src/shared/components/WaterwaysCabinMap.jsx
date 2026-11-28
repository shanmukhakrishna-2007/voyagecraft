import { useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import { isUnitAvailable } from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

export default function WaterwaysCabinMap({ inventoryId, selectedUnitId, onSelect }) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const decks = useMemo(
    () => [...new Set(units.map((unit) => unit.deck).filter(Boolean))],
    [units],
  );
  const [deck, setDeck] = useState('');
  const visibleUnits = units.filter((unit) => !deck || unit.deck === deck);

  useEffect(() => {
    if (!selectedUnitId || loading) return;
    if (error || !units.length || !isUnitAvailable(units.find((unit) => unit.id === selectedUnitId))) onSelect(null);
  }, [units, selectedUnitId, loading, error, onSelect]);

  return (
    <section className="space-y-4" aria-label="Live vessel deck and cabin map">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-['Sora'] font-bold text-base">Live Deck &amp; Cabin Selection</h2>
          <p className="text-xs text-slate-500">Select a cabin or seat currently available in inventory.</p>
        </div>
        {decks.length > 0 && (
          <label className="text-xs font-semibold text-slate-600">
            Deck
            <select value={deck} onChange={(event) => setDeck(event.target.value)} className="ml-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
              <option value="">All decks</option>
              {decks.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        )}
      </div>
      <LiveUnitsState loading={loading} error={error} units={units} onRetry={refresh} />
      {!loading && !error && units.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {visibleUnits.map((unit) => {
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
                  active ? 'border-cyan-600 bg-cyan-600 text-white'
                    : available ? 'border-cyan-200 bg-cyan-50 text-cyan-900 hover:bg-cyan-100'
                      : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                <span className="block font-bold">{unit.unitLabel}</span>
                <span className="mt-1 block">{unit.unitTier || unit.seatType || 'Vessel unit'}</span>
                {unit.deck && <span className="block">{unit.deck}</span>}
                {Number.isFinite(fee) && fee > 0 && <span className="mt-1 block">+₹{fee.toLocaleString('en-IN')}</span>}
                {!available && <span className="mt-1 block">{unit.status}</span>}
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
