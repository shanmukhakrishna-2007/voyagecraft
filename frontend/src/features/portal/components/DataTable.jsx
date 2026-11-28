import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function DataTable({
  columns = [],
  data = [],
  variant = 'admin', // 'admin' | 'superadmin'
  pageSize = 8,
  selectable = false,
  selectedIds = [],
  onToggleSelect,
  onRowClick,
  rowClassName,
  emptyText = 'No records found.',
}) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const slice = data.slice((page - 1) * pageSize, page * pageSize);

  const hoverCls = variant === 'admin' ? 'hover:bg-emerald-50/70' : 'hover:bg-rose-50/60';

  return (
    <div className="portal-glass rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] uppercase tracking-wider text-slate-500">
              {selectable && <th className="py-3 px-4 w-10">#</th>}
              {columns.map((col) => (
                <th key={col.key} className={`py-3 px-4 font-semibold ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {slice.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="py-10 text-center text-xs text-slate-500">
                  {emptyText}
                </td>
              </tr>
            ) : (
              slice.map((row, idx) => {
                const customCls = rowClassName ? rowClassName(row) : '';
                return (
                  <tr
                    key={row.id || idx}
                    onClick={() => onRowClick && onRowClick(row)}
                    className={`transition-all duration-200 ${hoverCls} ${
                      onRowClick ? 'cursor-pointer' : ''
                    } ${customCls}`}
                  >
                    {selectable && (
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(row.id)}
                          onChange={() => onToggleSelect && onToggleSelect(row.id)}
                          className="accent-red-500"
                        />
                      </td>
                    )}
                    {columns.map((col) => (
                      <td key={col.key} className={`py-3 px-4 text-slate-700 ${col.cellClass || ''}`}>
                        {col.render ? col.render(row) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 text-xs text-slate-500">
          <span>
            Page {page} of {totalPages} ({data.length} rows)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}