import { useEffect, useState } from 'react';
import { Lock, ShieldCheck, X, Printer } from 'lucide-react';
import DataTable from '../portal/components/DataTable';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/superadmin/audit-logs')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Audit service returned an invalid response.');
        setLogs(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const columns = [
    { key: 'createdAt', header: 'Timestamp', render: (row) => <span className="font-mono text-xs">{row.createdAt ? new Date(row.createdAt).toLocaleString() : '—'}</span> },
    { key: 'actorEmail', header: 'Actor' },
    { key: 'actorRole', header: 'Role' },
    { key: 'action', header: 'Action' },
    { key: 'targetService', header: 'Service' },
    { key: 'targetId', header: 'Target', render: (row) => <span className="font-mono text-xs">{row.targetId || '—'}</span> },
    { key: 'integrity', header: 'Record', render: () => <span className="inline-flex items-center gap-1 text-xs text-zinc-400"><Lock className="h-3 w-3 text-[#EF4444]" /> DB record</span> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl font-bold">Audit Logs</h1>
          <p className="mt-1 flex items-center gap-1 text-xs text-emerald-400"><ShieldCheck className="h-3.5 w-3.5" /> Records retrieved from the admin governance service</p>
        </div>
        <button onClick={() => window.print()} className="flex items-center gap-1.5 rounded-lg bg-[#EF4444] px-4 py-2 text-xs font-bold text-white"><Printer className="h-3.5 w-3.5" /> Print</button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {loading ? <p role="status" className="text-sm text-zinc-400">Loading audit records…</p> : logs.length ? (
        <DataTable columns={columns} data={logs} variant="superadmin" onRowClick={setSelected} />
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-zinc-400">No audit records returned by the service.</p>}

      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/80">
          <section className="w-full max-w-md space-y-4 border-l border-red-500/30 bg-[#0B0B0F] p-6">
            <div className="flex justify-between">
              <h2 className="font-['Space_Grotesk'] font-bold">Audit record</h2>
              <button onClick={() => setSelected(null)} aria-label="Close audit record"><X className="h-4 w-4" /></button>
            </div>
            <dl className="space-y-2 rounded-lg bg-white/[0.03] p-4 text-xs">
              {Object.entries(selected).map(([key, value]) => (
                <div key={key} className="grid grid-cols-3 gap-2">
                  <dt className="break-all text-zinc-400">{key}</dt>
                  <dd className="col-span-2 break-all text-white">{value == null ? '—' : String(value)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}
