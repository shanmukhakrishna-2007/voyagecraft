import { useEffect, useMemo, useState } from 'react';
import { Plus, Upload, Search, X, Copy, Ban, Edit3 } from 'lucide-react';
import DataTable from '../portal/components/DataTable';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';
import useAuthStore from '../../shared/store/authStore';

const mapInventoryItem = (item) => ({
  id: item.id,
  name: item.title,
  mode: item.inventoryType,
  price: Number(item.effectivePrice ?? item.basePrice ?? 0),
  totalSeats: item.totalUnits,
  availableSeats: item.availableUnits,
  status: item.status,
  createdBy: '—',
  createdAt: '—',
});

export default function InventoryPage() {
  const user = useAuthStore((s) => s.session?.user);
  const [items, setItems] = useState([]);
  const [inventoryError, setInventoryError] = useState('');
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ name: '', mode: 'AIRWAY', origin: 'DEL', destination: 'GOI', price: 3500, totalSeats: 60 });
  const [csvMsg, setCsvMsg] = useState('');

  useEffect(() => {
    client
      .get('/api/inventory')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.content || [];
        setItems(list.map(mapInventoryItem));
      })
      .catch((error) => {
        setItems([]);
        setInventoryError(getApiErrorMessage(error));
      })
      .finally(() => setInventoryLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (modeFilter !== 'ALL' && i.mode !== modeFilter) return false;
      if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
      if (query && !i.name.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [items, modeFilter, statusFilter, query]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setInventoryError('');
    const payload = {
      inventoryType: form.mode,
      title: form.name,
      operatorName: user?.email || 'Admin',
      origin: form.origin,
      destination: form.destination,
      basePrice: Number(form.price),
      totalUnits: Number(form.totalSeats),
      units: Array.from({ length: Number(form.totalSeats) }, (_, index) => ({
        unitLabel: `${form.mode}-${index + 1}`,
        unitTier: 'STANDARD',
        priceMultiplier: 1,
      })),
    };

    try {
      const res = await client.post('/api/inventory', payload);
      setItems((current) => [mapInventoryItem(res.data), ...current]);
      setDrawerOpen(false);
      setStep(1);
      setForm({ name: '', mode: 'AIRWAY', origin: 'DEL', destination: 'GOI', price: 3500, totalSeats: 60 });
    } catch (error) {
      setInventoryError(getApiErrorMessage(error));
    }
  };

  const handleCsvUpload = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      await client.post('/api/inventory/bulk-csv', fd);
      setCsvMsg(`Uploaded ${file.name} to inventory-service.`);
    } catch (error) {
      setCsvMsg(`Upload failed: ${getApiErrorMessage(error)}`);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Route / Property',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-white">{r.name}</span>
          {r.availableSeats < 10 && <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-400 border border-red-500/30">LOW</span>}
        </div>
      ),
    },
    { key: 'mode', header: 'Mode' },
    { key: 'price', header: 'Price', render: (r) => <span className="font-['Space_Grotesk'] font-bold">₹{r.price.toLocaleString('en-IN')}</span> },
    { key: 'availableSeats', header: 'Seats', render: (r) => <span className={`font-['Space_Grotesk'] font-bold ${r.availableSeats < 10 ? 'text-red-400' : 'text-emerald-400'}`}>{r.availableSeats} / {r.totalSeats}</span> },
    {
      key: 'createdAt',
      header: 'Created By / Time',
      render: (r) => (
        <div className="text-[11px]">
          <p className="text-slate-200">{r.createdBy || 'ops@voyagecraft.io'}</p>
          <p className="text-slate-400">{r.createdAt || 'Today'}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <button onClick={() => setSelectedRow(r)} className="p-1.5 rounded bg-white/5 hover:bg-white/10"><Edit3 className="w-3.5 h-3.5" /></button>
          <button onClick={() => setItems([{ ...r, id: Date.now(), name: `${r.name} (Copy)`, createdAt: new Date().toLocaleString('en-IN') }, ...items])} className="p-1.5 rounded bg-white/5 hover:bg-white/10"><Copy className="w-3.5 h-3.5" /></button>
          <button onClick={() => setItems(items.map((x) => (x.id === r.id ? { ...x, status: x.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' } : x)))} className="p-1.5 rounded bg-white/5 hover:bg-red-500/20 text-red-400"><Ban className="w-3.5 h-3.5" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-white">Inventory Management</h1>
        <div className="flex items-center gap-2.5">
          <button onClick={() => setCsvOpen(true)} className="px-3.5 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-xs font-semibold flex items-center gap-1.5 hover:border-[#10B981]">
            <Upload className="w-3.5 h-3.5 text-[#10B981]" /> Bulk Upload CSV
          </button>
          <button onClick={() => setDrawerOpen(true)} className="px-4 py-2 rounded-lg bg-[#10B981] text-black text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-400">
            <Plus className="w-4 h-4" /> Add Inventory
          </button>
        </div>
      </div>

      {inventoryError && <p role="alert" className="text-xs text-red-300">{inventoryError}</p>}
      {inventoryLoading && items.length === 0 && <p className="text-xs text-slate-400">Loading inventory...</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.07]">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'AIRWAY', 'RAILWAY', 'ROADWAY', 'WATERWAY', 'ACCOMMODATION'].map((m) => (
            <button key={m} onClick={() => setModeFilter(m)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${modeFilter === m ? 'bg-[#10B981] text-black' : 'bg-white/5 text-slate-400 hover:text-white'}`}>{m}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search route..." className="pl-8 pr-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs focus:outline-none focus:border-[#10B981]" />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg bg-[#0E141D] border border-white/10 text-xs">
            <option value="ALL">All Status</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      <DataTable columns={columns} data={filtered} variant="admin" onRowClick={(r) => setSelectedRow(r)} rowClassName={(r) => (r.availableSeats < 10 ? 'border-l-2 border-l-red-500' : '')} />

      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex justify-end">
          <form onSubmit={handleAdd} className="w-full max-w-md bg-[#0E141D] border-l border-white/10 p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between"><h2 className="font-['Space_Grotesk'] text-lg font-bold">Add Inventory (Step {step}/3)</h2><button type="button" onClick={() => setDrawerOpen(false)}><X className="w-4 h-4" /></button></div>
              {step === 1 && (
                <div className="space-y-3">
                  <input required placeholder="Route / Property Title" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm focus:border-[#10B981] focus:outline-none" />
                  <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#080C12] border border-white/10 text-sm">
                    <option value="AIRWAY">AIRWAY</option><option value="RAILWAY">RAILWAY</option><option value="ROADWAY">ROADWAY</option><option value="WATERWAY">WATERWAY</option><option value="ACCOMMODATION">ACCOMMODATION</option>
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input placeholder="Origin" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm" />
                    <input placeholder="Destination" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm" />
                  </div>
                </div>
              )}
              {step === 2 && (
                <div className="space-y-3">
                  <input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="Price (₹)" className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm" />
                  <input type="number" value={form.totalSeats} onChange={(e) => setForm({ ...form, totalSeats: e.target.value })} placeholder="Total Seats" className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm" />
                </div>
              )}
              {step === 3 && (
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 text-xs space-y-1">
                  <p className="font-bold text-white">{form.name || 'Untitled'}</p>
                  <p className="text-slate-400">{form.mode} • {form.origin} → {form.destination} • ₹{form.price} • {form.totalSeats} seats</p>
                </div>
              )}
              {inventoryError && <p role="alert" className="text-xs text-red-300">{inventoryError}</p>}
            </div>
            <div className="flex justify-between gap-3 pt-4 border-t border-white/10">
              {step > 1 && <button type="button" onClick={() => setStep(step - 1)} className="px-4 py-2 rounded-lg bg-white/5 text-xs">Back</button>}
              {step < 3 ? <button type="button" onClick={() => setStep(step + 1)} className="ml-auto px-4 py-2 rounded-lg bg-[#10B981] text-black font-bold text-xs">Next</button> : <button type="submit" className="ml-auto px-4 py-2 rounded-lg bg-[#10B981] text-black font-bold text-xs">Save Inventory</button>}
            </div>
          </form>
        </div>
      )}

      {csvOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-[#0E141D] border border-white/10 p-6 space-y-4">
            <div className="flex justify-between"><h3 className="font-['Space_Grotesk'] font-bold">Bulk CSV Upload</h3><button onClick={() => setCsvOpen(false)}><X className="w-4 h-4" /></button></div>
            <label className="block p-8 rounded-xl border-2 border-dashed border-[#10B981]/50 text-center cursor-pointer">
              <Upload className="w-6 h-6 text-[#10B981] mx-auto mb-2" /><p className="text-xs text-slate-300">Click or drop `.csv` file</p>
              <input type="file" accept=".csv" className="hidden" onChange={(e) => handleCsvUpload(e.target.files[0])} />
            </label>
            {csvMsg && <p className={`text-xs ${csvMsg.startsWith('Upload failed:') ? 'text-red-400' : 'text-emerald-400'}`}>{csvMsg}</p>}
          </div>
        </div>
      )}

      {selectedRow && (
        <div className="fixed inset-0 z-50 bg-black/60 flex justify-end">
          <div className="w-full max-w-sm bg-[#0E141D] border-l border-white/10 p-6 space-y-3">
            <div className="flex justify-between"><h3 className="font-['Space_Grotesk'] font-bold">Inventory Details</h3><button onClick={() => setSelectedRow(null)}><X className="w-4 h-4" /></button></div>
            <p className="text-sm font-semibold">{selectedRow.name}</p>
            <div className="text-xs text-slate-400 space-y-1.5">
              <p>Mode: <span className="text-white">{selectedRow.mode}</span></p>
              <p>Available: <span className="text-emerald-400">{selectedRow.availableSeats} / {selectedRow.totalSeats}</span></p>
              <p>Created By: <span className="text-white">{selectedRow.createdBy}</span></p>
              <p>Created At: <span className="text-white">{selectedRow.createdAt}</span></p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}