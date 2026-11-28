import { AlertCircle, LoaderCircle, RefreshCw } from 'lucide-react';

export default function LiveUnitsState({ loading, error, units, onRetry }) {
  if (loading) {
    return (
      <div role="status" className="flex items-center gap-2 rounded-xl bg-white/80 p-4 text-sm text-slate-600">
        <LoaderCircle className="h-4 w-4 animate-spin" /> Loading live availability…
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="flex items-start gap-2"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-semibold underline">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        )}
      </div>
    );
  }

  if (!units.length) {
    return <p role="status" className="rounded-xl bg-white/80 p-4 text-sm text-slate-600">No units are currently listed for this inventory.</p>;
  }

  return null;
}
