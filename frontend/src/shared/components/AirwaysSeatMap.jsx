import { useEffect, useMemo, useState } from 'react';
import useInventoryUnits from '../hooks/useInventoryUnits';
import { isUnitAvailable } from '../utils/inventoryUnits';
import LiveUnitsState from './LiveUnitsState';

const COLS_6 = ['A', 'B', 'C', 'D', 'E', 'F'];
const COLS_4 = ['A', 'C', 'D', 'F'];
const COLS_2 = ['A', 'F'];

function SeatGlyph({ label, state, isExtraFee, fee, onClick, disabled }) {
  const styles = {
    available: isExtraFee
      ? 'bg-sky-50/90 border-sky-300 text-sky-900 hover:bg-sky-100 hover:border-sky-500 hover:-translate-y-0.5'
      : 'bg-white border-slate-300 text-slate-800 hover:bg-sky-50 hover:border-sky-400 hover:-translate-y-0.5',
    selected: 'bg-emerald-500 border-emerald-600 text-white shadow-md shadow-emerald-500/30 -translate-y-0.5',
    female: 'bg-pink-100 border-pink-300 text-pink-500 cursor-not-allowed',
    male: 'bg-indigo-100 border-indigo-300 text-indigo-500 cursor-not-allowed',
    locked: 'bg-slate-200/80 border-slate-300 text-slate-400 cursor-not-allowed',
  };

  const headrestStyles = {
    available: isExtraFee ? 'bg-sky-400' : 'bg-slate-300',
    selected: 'bg-emerald-200',
    female: 'bg-pink-300',
    male: 'bg-indigo-300',
    locked: 'bg-slate-300',
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={state === 'selected'}
      aria-label={`Seat ${label}${fee > 0 ? ` (+₹${fee})` : ''}`}
      title={`Seat ${label}${fee > 0 ? ` • +₹${fee}` : ''}`}
      className={`group relative w-10 h-11 sm:w-11 sm:h-12 rounded-t-xl rounded-b-md border transition-all duration-150 flex flex-col items-center justify-center select-none ${styles[state]}`}
    >
      {/* Headrest top bar */}
      <span className={`w-6 h-1.5 rounded-full mb-1 ${headrestStyles[state]}`} />
      <span className="text-[11px] font-bold leading-none tracking-tight">{label}</span>
      {fee > 0 && state !== 'locked' && state !== 'male' && state !== 'female' && (
        <span className={`text-[8px] font-semibold mt-0.5 ${state === 'selected' ? 'text-emerald-50' : 'text-sky-600'}`}>
          +₹{fee}
        </span>
      )}
      {/* Armrest hints */}
      <span className="absolute -left-[2px] bottom-1.5 w-[3px] h-4 rounded-full bg-current opacity-20" />
      <span className="absolute -right-[2px] bottom-1.5 w-[3px] h-4 rounded-full bg-current opacity-20" />
    </button>
  );
}

export default function AirwaysSeatMap({
  inventoryId,
  selectedUnitId,
  selectedUnitIds,
  maxSelect = 1,
  onSelect,
  onToggleUnit,
}) {
  const { units, loading, error, refresh } = useInventoryUnits(inventoryId);
  const [zone, setZone] = useState('ALL');
  const [limitNotice, setLimitNotice] = useState('');

  const activeIds = useMemo(() => {
    if (Array.isArray(selectedUnitIds)) return selectedUnitIds;
    return selectedUnitId ? [selectedUnitId] : [];
  }, [selectedUnitIds, selectedUnitId]);

  const zones = useMemo(() => {
    const unique = [...new Set(units.map((u) => u.coachClass || u.unitTier).filter(Boolean))];
    return unique.length > 1 ? ['ALL', ...unique] : [];
  }, [units]);

  const visibleUnits = useMemo(
    () => (zone === 'ALL' ? units : units.filter((u) => (u.coachClass || u.unitTier) === zone)),
    [units, zone]
  );

  // Determine cabin layout columns (First: 1-1, Business: 2-2, Economy: 3-3)
  const layoutCols = useMemo(() => {
    const upper = String(zone).toUpperCase();
    if (upper.includes('FIRST') || upper.includes('LUXURY')) return COLS_2;
    if (upper.includes('BUSINESS')) return COLS_4;
    return COLS_6;
  }, [zone]);

  // Normalize units into crisp rows with A-F columns (even if backend has legacy AIRWAY-1..N labels)
  const rows = useMemo(() => {
    const perRow = layoutCols.length;
    const hasValidCoords = visibleUnits.some(
      (u) => u.rowNumber != null && u.colLetter && /^[A-F]$/i.test(String(u.colLetter).trim())
    );

    const grouped = new Map();

    if (hasValidCoords) {
      visibleUnits.forEach((u, idx) => {
        const rowNum = u.rowNumber ?? Math.floor(idx / perRow) + 1;
        const col = String(u.colLetter || layoutCols[idx % perRow]).trim().toUpperCase();
        const displayLabel = /^[0-9]+[A-F]$/i.test(u.unitLabel || '') ? u.unitLabel : `${rowNum}${col}`;
        const rowMap = grouped.get(rowNum) || new Map();
        rowMap.set(col, { ...u, _displayLabel: displayLabel, _col: col });
        grouped.set(rowNum, rowMap);
      });
    } else {
      // Auto-pack flat legacy units (e.g. AIRWAY-1..60) into proper 3-3 A-F rows
      visibleUnits.forEach((u, idx) => {
        const rowNum = Math.floor(idx / perRow) + 1;
        const col = layoutCols[idx % perRow];
        const rowMap = grouped.get(rowNum) || new Map();
        rowMap.set(col, { ...u, _displayLabel: `${rowNum}${col}`, _col: col });
        grouped.set(rowNum, rowMap);
      });
    }

    return [...grouped.entries()]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([rowNumber, colMap]) => ({ rowNumber, colMap }));
  }, [visibleUnits, layoutCols]);

  useEffect(() => {
    if (!activeIds.length || loading || error || !units.length) return;
    if (!onToggleUnit && onSelect && selectedUnitId) {
      const found = units.find((u) => u.id === selectedUnitId);
      if (!isUnitAvailable(found)) onSelect(null);
    }
  }, [units, activeIds, selectedUnitId, loading, error, onSelect, onToggleUnit]);

  const handleSeatClick = (unit) => {
    setLimitNotice('');
    if (onToggleUnit) {
      const alreadySelected = activeIds.includes(unit.id);
      if (!alreadySelected && activeIds.length >= maxSelect) {
        setLimitNotice(`Selected ${maxSelect} of ${maxSelect} seat${maxSelect > 1 ? 's' : ''} — click a green seat to deselect first.`);
        return;
      }
      onToggleUnit(unit);
    } else if (onSelect) {
      onSelect(activeIds.includes(unit.id) ? null : unit);
    }
  };

  const exitRowNumber = useMemo(() => {
    const fromUnit = rows.find(({ colMap }) => [...colMap.values()].some((u) => u.exitRow));
    if (fromUnit) return fromUnit.rowNumber;
    return rows.length >= 6 ? rows[Math.floor(rows.length / 2)]?.rowNumber : null;
  }, [rows]);

  if (loading || error || !units.length) {
    return <LiveUnitsState loading={loading} error={error} empty={!units.length} onRetry={refresh} label="flight seats" />;
  }

  const leftCols = layoutCols.slice(0, layoutCols.length / 2);
  const rightCols = layoutCols.slice(layoutCols.length / 2);

  return (
    <div className="space-y-4">
      {/* Cabin Zone Pills */}
      {zones.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {zones.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZone(z)}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                zone === z
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white/80 border border-slate-200 text-slate-700 hover:bg-white'
              }`}
            >
              {z === 'ALL' ? 'All Cabins' : z}
            </button>
          ))}
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-medium text-slate-600 py-1">
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-white border border-slate-300" /> Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-emerald-500 border border-emerald-600" /> Selected
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-sky-50 border border-sky-300" /> Extra Legroom
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-indigo-100 border border-indigo-300" /> Booked
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-3.5 rounded bg-pink-100 border border-pink-300" /> Female
        </span>
      </div>

      {limitNotice && (
        <p className="text-center text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {limitNotice}
        </p>
      )}

      {/* Aircraft Fuselage with Swept Wings */}
      <div className="relative flex justify-center py-2 overflow-x-auto">
        {/* Left & Right Swept Wings */}
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute top-[34%] left-0 w-[18%] h-44 bg-gradient-to-l from-slate-300/55 via-slate-200/35 to-transparent border-y border-white/60 -skew-y-12 rounded-l-3xl"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute top-[34%] right-0 w-[18%] h-44 bg-gradient-to-r from-slate-300/55 via-slate-200/35 to-transparent border-y border-white/60 skew-y-12 rounded-r-3xl"
        />

        {/* Fuselage Body */}
        <div className="relative z-10 w-full max-w-[390px] bg-white/85 backdrop-blur-xl border border-slate-200/90 rounded-t-[130px] rounded-b-[48px] shadow-xl px-5 pt-8 pb-6">
          {/* Cockpit Nose */}
          <div className="flex flex-col items-center mb-5">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-7 h-3.5 rounded-tl-full rounded-tr-sm bg-slate-800/80" />
              <span className="w-7 h-3.5 rounded-tr-full rounded-tl-sm bg-slate-800/80" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">
              Flight Deck · Front
            </span>
          </div>

          {/* Column Headers (A B C | Aisle | D E F) */}
          <div className="flex items-center justify-between px-1 mb-2.5 text-[11px] font-bold text-slate-400">
            <div className="flex items-center gap-1.5">
              {leftCols.map((col) => (
                <span key={col} className="w-10 sm:w-11 text-center">
                  {col}
                </span>
              ))}
            </div>
            <span className="w-7 text-center text-[9px] uppercase tracking-wider text-slate-300">Row</span>
            <div className="flex items-center gap-1.5">
              {rightCols.map((col) => (
                <span key={col} className="w-10 sm:w-11 text-center">
                  {col}
                </span>
              ))}
            </div>
          </div>

          {/* Cabin Seat Rows */}
          <div className="space-y-2 max-h-[460px] overflow-y-auto pr-0.5">
            {rows.map(({ rowNumber, colMap }) => (
              <div key={rowNumber}>
                {exitRowNumber === rowNumber && (
                  <div className="my-3 py-1 px-2 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-between text-[10px] font-bold text-amber-700 uppercase tracking-wider">
                    <span>◄ Exit</span>
                    <span>Wing · Extra Legroom</span>
                    <span>Exit ►</span>
                  </div>
                )}

                <div className="flex items-center justify-between px-1">
                  {/* Left Bank */}
                  <div className="flex items-center gap-1.5">
                    {leftCols.map((col) => {
                      const unit = colMap.get(col);
                      if (!unit) return <span key={col} className="w-10 h-11 sm:w-11 sm:h-12" />;
                      const available = isUnitAvailable(unit);
                      const isSelected = activeIds.includes(unit.id);
                      const fee = Number(unit.extraFee || 0);
                      const state = isSelected
                        ? 'selected'
                        : available
                          ? 'available'
                          : unit.occupantGender === 'FEMALE'
                            ? 'female'
                            : unit.occupantGender === 'MALE'
                              ? 'male'
                              : 'locked';
                      return (
                        <SeatGlyph
                          key={unit.id}
                          label={unit._displayLabel}
                          state={state}
                          isExtraFee={fee > 0 || unit.exitRow}
                          fee={fee}
                          disabled={!available && !isSelected}
                          onClick={() => handleSeatClick(unit)}
                        />
                      );
                    })}
                  </div>

                  {/* Aisle Row Number */}
                  <span className="w-7 text-center text-[11px] font-bold text-slate-400">
                    {rowNumber}
                  </span>

                  {/* Right Bank */}
                  <div className="flex items-center gap-1.5">
                    {rightCols.map((col) => {
                      const unit = colMap.get(col);
                      if (!unit) return <span key={col} className="w-10 h-11 sm:w-11 sm:h-12" />;
                      const available = isUnitAvailable(unit);
                      const isSelected = activeIds.includes(unit.id);
                      const fee = Number(unit.extraFee || 0);
                      const state = isSelected
                        ? 'selected'
                        : available
                          ? 'available'
                          : unit.occupantGender === 'FEMALE'
                            ? 'female'
                            : unit.occupantGender === 'MALE'
                              ? 'male'
                              : 'locked';
                      return (
                        <SeatGlyph
                          key={unit.id}
                          label={unit._displayLabel}
                          state={state}
                          isExtraFee={fee > 0 || unit.exitRow}
                          fee={fee}
                          disabled={!available && !isSelected}
                          onClick={() => handleSeatClick(unit)}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Rear Galley / Lavatory Footer */}
          <div className="mt-5 pt-3 border-t border-slate-200/80 flex items-center justify-between text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100">WC</span>
            <span>Rear Galley</span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-100">WC</span>
          </div>
        </div>
      </div>
    </div>
  );
}