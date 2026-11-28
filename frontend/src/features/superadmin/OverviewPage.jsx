import { useEffect, useMemo, useState } from 'react';
import { IndianRupee, TicketCheck, Activity, Lock } from 'lucide-react';
import KpiCard from '../portal/components/KpiCard';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

export default function OverviewPage() {
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [services, setServices] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      client.get('/api/bookings/admin'),
      client.get('/api/payments/admin'),
      client.get('/api/superadmin/cluster-health'),
      client.get('/api/superadmin/audit-logs'),
    ]).then((results) => {
      if (!active) return;
      const failures = [];
      const [bookingResult, paymentResult, serviceResult, auditResult] = results;
      if (bookingResult.status === 'fulfilled' && Array.isArray(bookingResult.value.data)) setBookings(bookingResult.value.data);
      else failures.push(`Bookings: ${bookingResult.status === 'rejected' ? getApiErrorMessage(bookingResult.reason) : 'invalid response.'}`);
      if (paymentResult.status === 'fulfilled' && Array.isArray(paymentResult.value.data)) setPayments(paymentResult.value.data);
      else failures.push(`Payments: ${paymentResult.status === 'rejected' ? getApiErrorMessage(paymentResult.reason) : 'invalid response.'}`);
      if (serviceResult.status === 'fulfilled' && Array.isArray(serviceResult.value.data)) setServices(serviceResult.value.data);
      else failures.push(`Service health: ${serviceResult.status === 'rejected' ? getApiErrorMessage(serviceResult.reason) : 'invalid response.'}`);
      if (auditResult.status === 'fulfilled' && Array.isArray(auditResult.value.data)) setAuditLogs(auditResult.value.data);
      else failures.push(`Audit logs: ${auditResult.status === 'rejected' ? getApiErrorMessage(auditResult.reason) : 'invalid response.'}`);
      setErrors(failures);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const paidRevenue = useMemo(
    () => payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0),
    [payments],
  );
  const activeServiceCount = services.filter((service) => Number(service.activeInstances) > 0).length;

  return (
    <div className="space-y-6">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold">Control Tower Overview</h1>
      {errors.map((error) => <p key={error} role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>)}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <KpiCard title="Bookings" value={loading ? '…' : bookings.length.toLocaleString('en-IN')} variant="superadmin" icon={TicketCheck} />
        <KpiCard title="Payment transactions" value={loading ? '…' : `₹${paidRevenue.toLocaleString('en-IN')}`} variant="superadmin" icon={IndianRupee} subtext={`${payments.length} records`} />
        <KpiCard title="Services with instances" value={loading ? '…' : `${activeServiceCount}/${services.length}`} variant="superadmin" icon={Activity} />
      </div>

      <section>
        <h2 className="mb-3 font-['Space_Grotesk'] text-sm font-bold">Eureka-discovered services</h2>
        {loading ? <p role="status" className="text-sm text-zinc-400">Loading service instances…</p> : services.length ? (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {services.map((service) => (
              <article key={service.serviceName} className="rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-4">
                <div className="mb-2 flex items-center justify-between gap-2"><span className="font-mono text-xs font-bold text-white">{service.serviceName}</span><StatusPill status={service.status} /></div>
                <p className="text-[11px] text-zinc-400">Active instances: {service.activeInstances}</p>
              </article>
            ))}
          </div>
        ) : !loading && <p className="text-sm text-zinc-400">No service instances were reported.</p>}
      </section>

      <section className="rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-5">
        <h2 className="mb-3 flex items-center gap-2 font-['Space_Grotesk'] text-sm font-bold"><Lock className="h-4 w-4 text-red-400" /> Recent audit records</h2>
        {loading ? <p role="status" className="text-sm text-zinc-400">Loading audit records…</p> : auditLogs.length ? (
          <div className="space-y-2">
            {auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-xs">
                <span>{log.actorEmail} · {log.action} · {log.targetService}</span>
                <span className="font-mono text-zinc-400">{log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}</span>
              </div>
            ))}
          </div>
        ) : !loading && <p className="text-sm text-zinc-400">No audit records returned by the service.</p>}
      </section>
    </div>
  );
}
