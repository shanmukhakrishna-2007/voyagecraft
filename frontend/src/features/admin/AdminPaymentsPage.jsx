import { useEffect, useMemo, useState } from 'react';
import DataTable from '../portal/components/DataTable';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

const currency = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`;

export default function AdminPaymentsPage() {
  const [tab, setTab] = useState('transactions');
  const [transactions, setTransactions] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      client.get('/api/payments/admin'),
      client.get('/api/payments/admin/refunds'),
    ]).then(([transactionResult, refundResult]) => {
      if (!active) return;
      const failures = [];
      if (transactionResult.status === 'fulfilled' && Array.isArray(transactionResult.value.data)) {
        setTransactions(transactionResult.value.data);
      } else {
        failures.push(`Transactions: ${transactionResult.status === 'rejected'
          ? getApiErrorMessage(transactionResult.reason)
          : 'service returned an invalid response.'}`);
      }
      if (refundResult.status === 'fulfilled' && Array.isArray(refundResult.value.data)) {
        setRefunds(refundResult.value.data);
      } else {
        failures.push(`Refunds: ${refundResult.status === 'rejected'
          ? getApiErrorMessage(refundResult.reason)
          : 'service returned an invalid response.'}`);
      }
      setError(failures.join(' '));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const failedTransactions = useMemo(
    () => transactions.filter((transaction) => String(transaction.status).toUpperCase() === 'FAILED'),
    [transactions],
  );
  const transactionColumns = [
    { key: 'id', header: 'Transaction ID', render: (row) => <span className="font-['Space_Grotesk'] font-bold">{row.id}</span> },
    { key: 'bookingId', header: 'Booking ID' },
    { key: 'paymentMethod', header: 'Method' },
    { key: 'amount', header: 'Amount', render: (row) => <span className="font-['Space_Grotesk'] font-bold">{currency(row.amount)}</span> },
    { key: 'status', header: 'Status', render: (row) => <StatusPill status={row.status} /> },
  ];
  const refundColumns = [
    { key: 'id', header: 'Refund ID', render: (row) => <span className="font-['Space_Grotesk'] font-bold">{row.id}</span> },
    { key: 'bookingId', header: 'Booking ID' },
    { key: 'refundAmount', header: 'Amount', render: (row) => <span className="font-['Space_Grotesk'] font-bold">{currency(row.refundAmount)}</span> },
    { key: 'reason', header: 'Reason' },
    { key: 'status', header: 'Status', render: (row) => <StatusPill status={row.status} /> },
  ];

  const data = tab === 'refunds' ? refunds : tab === 'failed' ? failedTransactions : transactions;
  const columns = tab === 'refunds' ? refundColumns : transactionColumns;

  return (
    <div className="space-y-5">
      <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Payments &amp; Refunds</h1>
      {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</p>}
      <div className="flex gap-2">
        {['transactions', 'refunds', 'failed'].map((value) => (
          <button key={value} onClick={() => setTab(value)} className={`rounded-lg px-4 py-2 text-xs font-semibold capitalize ${tab === value ? 'bg-[#10B981] text-black' : 'bg-white/[0.04] text-slate-400'}`}>{value}</button>
        ))}
      </div>
      {loading ? <p role="status" className="text-sm text-slate-400">Loading payment records…</p> : data.length ? (
        <DataTable columns={columns} data={data} variant="admin" />
      ) : <p className="rounded-xl border border-white/10 p-6 text-sm text-slate-400">No {tab} records returned by the service.</p>}
    </div>
  );
}
