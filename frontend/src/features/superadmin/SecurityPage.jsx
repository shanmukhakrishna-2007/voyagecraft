import { useEffect, useState } from 'react';
import DataTable from '../portal/components/DataTable';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function SecurityPage() {
  const [tab, setTab] = useState('audit');
  const [auditLogs, setAuditLogs] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      client.get('/api/superadmin/audit-logs'),
      client.get('/api/superadmin/cluster-health'),
    ]).then(([auditResult, serviceResult]) => {
      if (!active) return;
      const failures = [];
      if (auditResult.status === 'fulfilled' && Array.isArray(auditResult.value.data)) {
        setAuditLogs(auditResult.value.data);
      } else {
        failures.push(`Audit log: ${auditResult.status === 'rejected' ? getApiErrorMessage(auditResult.reason) : 'invalid response.'}`);
      }
      if (serviceResult.status === 'fulfilled' && Array.isArray(serviceResult.value.data)) {
        setServices(serviceResult.value.data);
      } else {
        failures.push(`Service health: ${serviceResult.status === 'rejected' ? getApiErrorMessage(serviceResult.reason) : 'invalid response.'}`);
      }
      setError(failures.join(' '));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const auditColumns = [
    { key: 'createdAt', header: 'Time', render: (row) => row.createdAt ? new Date(row.createdAt).toLocaleString() : '—' },
    { key: 'actorEmail', header: 'Actor' },
    { key: 'actorRole', header: 'Role', render: (row) => <StatusPill status={row.actorRole} /> },
    { key: 'action', header: 'Action' },
    { key: 'targetService', header: 'Service' },
    { key: 'targetId', header: 'Target' },
  ];
  const serviceColumns = [
    { key: 'serviceName', header: 'Service' },
    { key: 'activeInstances', header: 'Instances' },
    { key: 'status', header: 'Status', render: (row) => <StatusPill status={row.status} /> },
  ];
  const data = tab === 'audit' ? auditLogs : services;
  const columns = tab === 'audit' ? auditColumns : serviceColumns;

  return (
    <div className="space-y-5">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold">Security &amp; Governance</h1>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      <div className="flex gap-2">
        {[['audit', 'Audit Logs'], ['services', 'Service Health']].map(([value, label]) => (
          <button key={value} onClick={() => setTab(value)} className={`rounded-lg px-4 py-2 text-xs font-semibold ${tab === value ? 'bg-[#EF4444] text-white' : 'bg-white/5 text-zinc-400'}`}>{label}</button>
        ))}
      </div>
      {loading ? <p role="status" className="text-sm text-zinc-400">Loading governance data…</p> : data.length ? (
        <DataTable columns={columns} data={data} variant="superadmin" />
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-zinc-400">No {tab === 'audit' ? 'audit records' : 'service instances'} returned by the service.</p>}
    </div>
  );
}
