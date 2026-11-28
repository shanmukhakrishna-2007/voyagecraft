import { useEffect, useState } from 'react';
import { Database } from 'lucide-react';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function ServiceHealthPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/api/superadmin/cluster-health')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data)) throw new Error('Service discovery returned an invalid health response.');
        setServices(data);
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-['Space_Grotesk'] text-2xl font-bold">Service Health</h1>
        <p className="mt-1 text-xs text-zinc-400">Instance counts reported by Eureka discovery.</p>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      {loading ? <p role="status" className="text-sm text-zinc-400">Loading service health…</p> : services.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((service) => (
            <article key={service.serviceName} className="rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 font-mono text-xs font-bold text-white"><Database className="h-3.5 w-3.5 text-[#EF4444]" />{service.serviceName}</p>
                <StatusPill status={service.status} />
              </div>
              <p className="mt-2 text-[11px] text-zinc-400">Active Eureka instances: {service.activeInstances}</p>
            </article>
          ))}
        </div>
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-zinc-400">No service instances were reported by Eureka.</p>}
    </div>
  );
}
