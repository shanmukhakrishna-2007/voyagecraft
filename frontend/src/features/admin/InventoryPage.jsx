import { useEffect, useMemo, useState } from 'react';
import {
  Plus, Upload, Search, X, Edit3, Download, Sparkles, Check, AlertCircle, Calendar
} from 'lucide-react';
import DataTable from '../portal/components/DataTable';
import StatusPill from '../portal/components/StatusPill';
import client, { getApiErrorMessage } from '../../shared/api/client';

const OPERATIONAL_STATUS_OPTIONS = [
  { value: 'ON_TIME', label: 'On Time', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  { value: 'DELAYED', label: 'Delayed', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  { value: 'DELAYED_HIGH_TIDE', label: 'Delayed - High Tide', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  { value: 'CANCELLED', label: 'Cancelled', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' },
];

const mapInventoryItem = (item) => ({
  id: item.id,
  name: item.title,
  mode: item.inventoryType,
  price: Number(item.effectivePrice ?? item.basePrice ?? 0),
  basePrice: Number(item.basePrice ?? 0),
  totalSeats: item.totalUnits,
  availableSeats: item.availableUnits,
  status: item.status,
  operationalStatus: item.operationalStatus || 'ON_TIME',
  delayMinutes: item.delayMinutes || 0,
  advisoryNote: item.advisoryNote || '',
  surgePct: item.surgePct || 0,
  demandBadge: item.demandBadge || 'NORMAL',
  origin: item.origin || '',
  destination: item.destination || '',
  departureTime: item.departureTime,
  arrivalTime: item.arrivalTime,
  modeDetails: item.modeDetails || {},
  metadataJson: item.metadataJson || '',
  createdBy: item.operatorName || 'ops@voyagecraft.io',
  createdAt: item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : 'Today',
});

export default function InventoryPage() {
  const [items, setItems] = useState([]);
  const [inventoryError, setInventoryError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [formMode, setFormMode] = useState('AIRWAY');
  const [form, setForm] = useState({
    title: '',
    operatorName: 'IndiGo Airlines',
    origin: 'DEL',
    destination: 'BOM',
    departureTime: '2026-12-01T10:00',
    arrivalTime: '2026-12-01T12:00',
    basePrice: 4200,
    totalUnits: 36,
    layoutTemplate: 'ECONOMY_3_3',
    // Railway specific
    trainNumber: '22436',
    coachClass: 'CC',
    generalQuota: 80,
    tatkalQuota: 20,
    intermediateStations: [
      { station: 'NDLS', arrival: '06:00', departure: '06:00', fare: 0 },
      { station: 'CNB', arrival: '10:08', departure: '10:10', fare: 850 },
      { station: 'BSB', arrival: '14:00', departure: '14:00', fare: 1750 },
    ],
    // Waterway specific
    vesselType: 'CRUISE',
    pierGate: 'Gate 4 - Green Jetty',
    // Stay specific
    roomCategory: 'DELUXE_ROOM',
    maxOccupancy: 2,
    amenities: 'WiFi, AC, Ocean View, Breakfast',
    weekendMultiplier: 1.25,
    // Schedule Publisher
    repeatSchedule: false,
    scheduleDays: ['MON', 'WED', 'FRI'],
    scheduleDurationDays: 15,
  });

  const [bulkStatus, setBulkStatus] = useState('');
  const [bulkProgress, setBulkProgress] = useState(null);

  const fetchInventory = () => {
    setInventoryLoading(true);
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
  };

  useEffect(() => {
    let active = true;
    client
      .get('/api/inventory')
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data) ? res.data : res.data?.content || [];
        setItems(list.map(mapInventoryItem));
      })
      .catch((error) => {
        if (!active) return;
        setItems([]);
        setInventoryError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (active) setInventoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 4000);
  };

  const handleOperationalStatusChange = async (itemId, newStatus) => {
    let delay = null;
    let advisory = null;
    if (newStatus === 'DELAYED') {
      const minutes = window.prompt('Enter delay in minutes:', '45');
      if (minutes == null) return;
      delay = parseInt(minutes, 10) || 45;
      advisory = `Service running late by approx ${delay} mins due to air/traffic congestion.`;
    } else if (newStatus === 'DELAYED_HIGH_TIDE') {
      delay = 60;
      advisory = 'Delayed due to high tidal swells at harbor mouth. Sailing on ebb tide.';
    } else if (newStatus === 'CANCELLED') {
      advisory = 'Service cancelled due to unavoidable operational disruption.';
    }

    try {
      const { data } = await client.patch(`/api/inventory/${itemId}/operational-status`, {
        operationalStatus: newStatus,
        delayMinutes: delay,
        advisoryNote: advisory,
      });
      setItems((prev) => prev.map((item) => (item.id === itemId ? mapInventoryItem(data) : item)));
      showToast(`Operational status updated to ${newStatus} with live SSE broadcast!`);
    } catch (err) {
      showToast(`Status update failed: ${getApiErrorMessage(err)}`);
    }
  };

  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (modeFilter !== 'ALL' && i.mode !== modeFilter) return false;
      if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
      if (query && !i.name.toLowerCase().includes(query.toLowerCase()) && !i.destination.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });
  }, [items, modeFilter, statusFilter, query]);

  const handleAddInventory = async (e) => {
    e.preventDefault();
    setInventoryError('');
    setSubmitting(true);

    const modeDetails = {
      layoutTemplate: form.layoutTemplate,
      coachClass: form.coachClass,
      vesselType: form.vesselType,
      pierGate: form.pierGate,
      roomCategory: form.roomCategory,
    };

    const metadata = {
      generalQuota: form.generalQuota,
      tatkalQuota: form.tatkalQuota,
      intermediateStations: form.intermediateStations,
      amenities: form.amenities.split(',').map((s) => s.trim()).filter(Boolean),
      weekendMultiplier: form.weekendMultiplier,
    };

    const singlePayload = {
      inventoryType: formMode,
      title: form.title || `${form.origin} → ${form.destination} Express`,
      operatorName: form.operatorName || 'VoyageCraft Operations',
      origin: form.origin,
      destination: form.destination,
      departureTime: form.departureTime ? new Date(form.departureTime).toISOString() : null,
      arrivalTime: form.arrivalTime ? new Date(form.arrivalTime).toISOString() : null,
      basePrice: Number(form.basePrice),
      totalUnits: Number(form.totalUnits),
      layoutTemplate: form.layoutTemplate,
      modeDetails,
      metadataJson: JSON.stringify(metadata),
      units: [], // Trigger backend structured generator!
    };

    try {
      if (form.repeatSchedule && (formMode === 'AIRWAY' || formMode === 'ROADWAY')) {
        // Build schedule over duration days
        const bulkPayload = [];
        const daysOfWeek = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
        const baseDep = new Date(form.departureTime);
        const baseArr = new Date(form.arrivalTime);
        const diffMs = baseArr.getTime() - baseDep.getTime();

        for (let i = 0; i < form.scheduleDurationDays; i++) {
          const runDate = new Date(baseDep.getTime() + i * 86400000);
          const dayName = daysOfWeek[runDate.getDay()];
          if (form.scheduleDays.includes(dayName)) {
            const arrDate = new Date(runDate.getTime() + diffMs);
            bulkPayload.push({
              ...singlePayload,
              title: `${singlePayload.title} (${runDate.toISOString().slice(5, 10)})`,
              departureTime: runDate.toISOString(),
              arrivalTime: arrDate.toISOString(),
            });
          }
        }

        if (!bulkPayload.length) bulkPayload.push(singlePayload);
        const res = await client.post('/api/inventory/bulk', bulkPayload);
        showToast(`Published schedule: Created ${res.data.length} trips successfully!`);
      } else {
        const res = await client.post('/api/inventory', singlePayload);
        showToast(`Inventory item "${res.data.title}" created with structured unit layouts!`);
      }

      fetchInventory();
      setDrawerOpen(false);
    } catch (err) {
      setInventoryError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeedDemoTrips = async () => {
    setBulkStatus('Seeding 10 demo operational trips across all 5 modes...');
    setBulkProgress(10);

    const now = Date.now();
    const demoTrips = [
      {
        inventoryType: 'AIRWAY',
        title: 'IndiGo 6E-2041 (Airbus A321neo)',
        operatorName: 'IndiGo Airlines',
        origin: 'DEL',
        destination: 'BOM',
        departureTime: new Date(now + 86400000).toISOString(),
        arrivalTime: new Date(now + 93600000).toISOString(),
        basePrice: 4200,
        totalUnits: 36,
        layoutTemplate: 'ECONOMY_3_3',
        modeDetails: { flightNumber: '6E-2041', aircraft: 'Airbus A321neo', terminal: 'T3' },
        metadataJson: JSON.stringify({ baggageCheckIn: '15 kg', baggageCabin: '7 kg', terminal: 'T3' }),
      },
      {
        inventoryType: 'AIRWAY',
        title: 'Air India AI-503 Luxury Express',
        operatorName: 'Air India',
        origin: 'BLR',
        destination: 'DEL',
        departureTime: new Date(now + 100000000).toISOString(),
        arrivalTime: new Date(now + 110000000).toISOString(),
        basePrice: 6500,
        totalUnits: 28,
        layoutTemplate: 'BUSINESS_2_2',
        modeDetails: { flightNumber: 'AI-503', aircraft: 'Boeing 787-8', terminal: 'T2' },
        metadataJson: JSON.stringify({ baggageCheckIn: '30 kg', baggageCabin: '10 kg', terminal: 'T2' }),
      },
      {
        inventoryType: 'RAILWAY',
        title: '22436 Vande Bharat Express',
        operatorName: 'Indian Railways (IRCTC)',
        origin: 'NDLS',
        destination: 'BSB',
        departureTime: new Date(now + 90000000).toISOString(),
        arrivalTime: new Date(now + 118800000).toISOString(),
        basePrice: 1750,
        totalUnits: 40,
        layoutTemplate: 'CHAIR_CAR_CC',
        modeDetails: { trainNumber: '22436', coachClass: 'CC', coach: 'C1' },
        metadataJson: JSON.stringify({ quota: { general: 80, tatkal: 20 }, pantryCar: true }),
      },
      {
        inventoryType: 'RAILWAY',
        title: '12952 Mumbai Rajdhani Express',
        operatorName: 'Western Railway',
        origin: 'NDLS',
        destination: 'CSMT',
        departureTime: new Date(now + 120000000).toISOString(),
        arrivalTime: new Date(now + 175000000).toISOString(),
        basePrice: 2890,
        totalUnits: 32,
        layoutTemplate: '3A',
        modeDetails: { trainNumber: '12952', coachClass: '3A', coach: 'B1' },
        metadataJson: JSON.stringify({ quota: { general: 80, tatkal: 20 }, mealsIncluded: true }),
      },
      {
        inventoryType: 'ROADWAY',
        title: 'Zingbus Volvo Multi-Axle AC Sleeper',
        operatorName: 'Zingbus Electric',
        origin: 'DEL',
        destination: 'MANALI',
        departureTime: new Date(now + 70000000).toISOString(),
        arrivalTime: new Date(now + 115000000).toISOString(),
        basePrice: 1450,
        totalUnits: 24,
        layoutTemplate: 'SLEEPER_DOUBLE_DECKER',
        modeDetails: { busType: 'AC Sleeper 2+1', boardingPoint: 'Kashmere Gate Metro Gate 5' },
        metadataJson: JSON.stringify({ reportingTime: '20:30', mapsUrl: 'https://maps.google.com' }),
      },
      {
        inventoryType: 'ROADWAY',
        title: 'IntrCity SmartBus Executive Seater',
        operatorName: 'IntrCity SmartBus',
        origin: 'BLR',
        destination: 'HYD',
        departureTime: new Date(now + 65000000).toISOString(),
        arrivalTime: new Date(now + 100000000).toISOString(),
        basePrice: 950,
        totalUnits: 32,
        layoutTemplate: 'SEATER_2_2',
        modeDetails: { busType: 'AC Seater 2+2', boardingPoint: 'Majestic Anand Rao Circle' },
        metadataJson: JSON.stringify({ amenities: ['WiFi', 'Live GPS', 'Snack Kit'] }),
      },
      {
        inventoryType: 'WATERWAY',
        title: 'Cordelia Cruises Empress (Royal Voyage)',
        operatorName: 'Cordelia Cruises',
        origin: 'MUMBAI',
        destination: 'GOA',
        departureTime: new Date(now + 150000000).toISOString(),
        arrivalTime: new Date(now + 210000000).toISOString(),
        basePrice: 8500,
        totalUnits: 16,
        layoutTemplate: 'CRUISE_STATEROOM',
        modeDetails: { vesselType: 'CRUISE', pierGate: 'Green Gate 2 - Ballard Pier' },
        metadataJson: JSON.stringify({ seaTideAlert: 'CALM_SEAS', mealPlan: 'ALL_INCLUSIVE' }),
      },
      {
        inventoryType: 'WATERWAY',
        title: 'Voyage Express Ro-Pax Ferry',
        operatorName: 'DG Sea Connect',
        origin: 'GHOGHA',
        destination: 'HAZIRA',
        departureTime: new Date(now + 75000000).toISOString(),
        arrivalTime: new Date(now + 88000000).toISOString(),
        basePrice: 650,
        totalUnits: 24,
        layoutTemplate: 'FERRY',
        modeDetails: { vesselType: 'FERRY', pierGate: 'Terminal Jetty 1' },
        metadataJson: JSON.stringify({ vehicleAllowed: true, seaTideAlert: 'NORMAL' }),
      },
      {
        inventoryType: 'ACCOMMODATION',
        title: 'Taj Exotica Resort & Spa, Goa',
        operatorName: 'IHCL Luxury Stays',
        origin: 'Benaulim',
        destination: 'GOA',
        departureTime: new Date(now + 86400000).toISOString(),
        arrivalTime: new Date(now + 259200000).toISOString(),
        basePrice: 12500,
        totalUnits: 10,
        layoutTemplate: 'ROOM',
        modeDetails: { propertyType: 'RESORT', checkInTime: '14:00', checkOutTime: '11:00' },
        metadataJson: JSON.stringify({ weekendMultiplier: 1.35, amenities: ['Private Beach', 'Infinity Pool', 'Spa'] }),
      },
      {
        inventoryType: 'ACCOMMODATION',
        title: 'Rambagh Palace Heritage Grand',
        operatorName: 'Heritage Palaces India',
        origin: 'Bhawani Singh Road',
        destination: 'JAIPUR',
        departureTime: new Date(now + 100000000).toISOString(),
        arrivalTime: new Date(now + 272800000).toISOString(),
        basePrice: 18000,
        totalUnits: 8,
        layoutTemplate: 'ROOM',
        modeDetails: { propertyType: 'PALACE_HOTEL', checkInTime: '14:00', checkOutTime: '12:00' },
        metadataJson: JSON.stringify({ weekendMultiplier: 1.25, amenities: ['Royal Butler', 'Peacock Garden', 'Heritage Walk'] }),
      },
    ];

    try {
      const res = await client.post('/api/inventory/bulk', demoTrips);
      setBulkProgress(100);
      setBulkStatus(`Success! Seeded ${res.data.length} realistic trips with structured unit maps.`);
      showToast(`Seeded ${res.data.length} demo trips across all 5 modes!`);
      fetchInventory();
      setTimeout(() => setBulkModalOpen(false), 2000);
    } catch (err) {
      setBulkStatus(`Seeding failed: ${getApiErrorMessage(err)}`);
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    setBulkStatus(`Processing ${file.name}...`);
    setBulkProgress(20);

    try {
      if (file.name.endsWith('.json')) {
        const text = await file.text();
        const json = JSON.parse(text);
        const payload = Array.isArray(json) ? json : [json];
        setBulkProgress(60);
        const res = await client.post('/api/inventory/bulk', payload);
        setBulkProgress(100);
        setBulkStatus(`Successfully uploaded ${res.data.length} items from JSON.`);
        showToast(`Created ${res.data.length} inventories from JSON!`);
        fetchInventory();
      } else {
        const fd = new FormData();
        fd.append('file', file);
        await client.post('/api/inventory/bulk-csv', fd);
        setBulkProgress(100);
        setBulkStatus(`Uploaded CSV ${file.name} to inventory-service.`);
        showToast('CSV uploaded successfully!');
        fetchInventory();
      }
    } catch (err) {
      setBulkStatus(`Upload error: ${getApiErrorMessage(err)}`);
    }
  };

  const downloadSampleJson = () => {
    const sample = [
      {
        inventoryType: 'AIRWAY',
        title: 'IndiGo 6E-2041 (Airbus A321neo)',
        operatorName: 'IndiGo Airlines',
        origin: 'DEL',
        destination: 'BOM',
        departureTime: '2026-12-01T06:00:00Z',
        arrivalTime: '2026-12-01T08:15:00Z',
        basePrice: 4200,
        totalUnits: 36,
        layoutTemplate: 'ECONOMY_3_3',
        modeDetails: { flightNumber: '6E-2041' },
      },
    ];
    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'voyagecraft_inventory_sample.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = [
    {
      key: 'name',
      header: 'Route / Title',
      render: (r) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800 dark:text-white">{r.name}</span>
            {r.availableSeats < 10 && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200">
                LOW
              </span>
            )}
            {r.surgePct > 0 && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                +{r.surgePct}% {r.demandBadge}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            {r.origin} → {r.destination} · {r.createdBy}
          </p>
        </div>
      ),
    },
    { key: 'mode', header: 'Mode' },
    {
      key: 'price',
      header: 'Fare',
      render: (r) => (
        <div>
          <span className="font-['Space_Grotesk'] font-bold text-slate-800 dark:text-white">
            ₹{r.price.toLocaleString('en-IN')}
          </span>
          {r.surgePct > 0 && (
            <span className="block text-[10px] text-slate-400 line-through">
              ₹{r.basePrice.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'availableSeats',
      header: 'Capacity',
      render: (r) => (
        <span className={`font-['Space_Grotesk'] font-bold ${r.availableSeats < 10 ? 'text-rose-600' : 'text-emerald-600'}`}>
          {r.availableSeats} / {r.totalSeats}
        </span>
      ),
    },
    {
      key: 'operationalStatus',
      header: 'Live Ops Status',
      render: (r) => {
        const currentOpt = OPERATIONAL_STATUS_OPTIONS.find((o) => o.value === r.operationalStatus) || OPERATIONAL_STATUS_OPTIONS[0];
        return (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <select
              value={r.operationalStatus}
              onChange={(e) => handleOperationalStatusChange(r.id, e.target.value)}
              className={`px-2 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${currentOpt.color}`}
            >
              {OPERATIONAL_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900 text-white">
                  {opt.label}
                </option>
              ))}
            </select>
            {r.delayMinutes > 0 && (
              <span className="text-[10px] font-semibold text-amber-600">
                +{r.delayMinutes}m
              </span>
            )}
          </div>
        );
      },
    },
    { key: 'status', header: 'Status', render: (r) => <StatusPill status={r.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => setSelectedRow(r)}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300"
            title="Inspect Details"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-['Space_Grotesk'] text-2xl font-bold text-slate-900 dark:text-white">
            Admin Inventory Command Center
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            4 Tailored Builders · Structured Seating Templates · Live Status Broadcast · Bulk Seeder
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setBulkModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-xs font-semibold flex items-center gap-2 hover:border-emerald-500 text-slate-700 dark:text-slate-200 shadow-sm"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-600" /> Bulk JSON / CSV
          </button>
          <button
            onClick={() => setDrawerOpen(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 shadow-sm shadow-emerald-600/30 transition"
          >
            <Plus className="w-4 h-4" /> Add Inventory
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2 shadow-sm animate-fade-in">
          <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          {toastMsg}
        </div>
      )}

      {inventoryError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          {inventoryError}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] backdrop-blur-md">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'AIRWAY', 'RAILWAY', 'ROADWAY', 'WATERWAY', 'ACCOMMODATION'].map((m) => (
            <button
              key={m}
              onClick={() => setModeFilter(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                modeFilter === m
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              {m === 'ACCOMMODATION' ? 'STAYS' : m}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search destination, route..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#0E141D] border border-slate-200 dark:border-white/10 text-xs text-slate-700 dark:text-slate-300"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="SOLD_OUT">Sold Out</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white/80 dark:bg-transparent rounded-2xl shadow-sm border border-slate-200/80 dark:border-white/10 overflow-hidden">
        <DataTable
          columns={columns}
          data={filtered}
          variant="admin"
          loading={inventoryLoading}
          onRowClick={(r) => setSelectedRow(r)}
        />
      </div>

      {/* Tailored Add Inventory Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end animate-fade-in">
          <form
            onSubmit={handleAddInventory}
            className="w-full max-w-lg bg-white dark:bg-[#0E141D] border-l border-slate-200 dark:border-white/10 p-6 flex flex-col justify-between overflow-y-auto"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
                <div>
                  <h2 className="font-['Space_Grotesk'] text-lg font-bold text-slate-900 dark:text-white">
                    Add Mode-Specific Inventory
                  </h2>
                  <p className="text-xs text-slate-500">Auto-generates structured seat maps</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              {/* Mode Tabs */}
              <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                {[
                  { key: 'AIRWAY', label: 'Airways' },
                  { key: 'ROADWAY', label: 'Roadways' },
                  { key: 'RAILWAY', label: 'Railways' },
                  { key: 'WATERWAY', label: 'Waterways' },
                  { key: 'ACCOMMODATION', label: 'Stays' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setFormMode(t.key);
                      if (t.key === 'AIRWAY') {
                        setForm((prev) => ({
                          ...prev,
                          operatorName: 'IndiGo Airlines',
                          origin: 'DEL',
                          destination: 'BOM',
                          basePrice: 4200,
                          totalUnits: 36,
                          layoutTemplate: 'ECONOMY_3_3',
                        }));
                      } else if (t.key === 'ROADWAY') {
                        setForm((prev) => ({
                          ...prev,
                          operatorName: 'Zingbus Electric',
                          origin: 'DEL',
                          destination: 'MANALI',
                          basePrice: 1450,
                          totalUnits: 24,
                          layoutTemplate: 'SLEEPER_DOUBLE_DECKER',
                        }));
                      } else if (t.key === 'RAILWAY') {
                        setForm((prev) => ({
                          ...prev,
                          operatorName: 'Indian Railways (IRCTC)',
                          origin: 'NDLS',
                          destination: 'BSB',
                          basePrice: 1750,
                          totalUnits: 40,
                          coachClass: 'CC',
                        }));
                      } else if (t.key === 'WATERWAY') {
                        setForm((prev) => ({
                          ...prev,
                          operatorName: 'Cordelia Cruises',
                          origin: 'MUMBAI',
                          destination: 'GOA',
                          basePrice: 8500,
                          totalUnits: 16,
                          vesselType: 'CRUISE',
                        }));
                      } else {
                        setForm((prev) => ({
                          ...prev,
                          operatorName: 'Taj Hotels & Resorts',
                          origin: 'Calangute',
                          destination: 'GOA',
                          basePrice: 9500,
                          totalUnits: 12,
                          roomCategory: 'DELUXE_ROOM',
                        }));
                      }
                    }}
                    className={`py-1.5 text-[11px] font-bold rounded-lg transition ${
                      formMode === t.key
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Common Fields */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Route / Title
                  </label>
                  <input
                    required
                    placeholder="e.g. Flight 6E-2041 or Vande Bharat Express"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Operator / Carrier
                    </label>
                    <input
                      required
                      value={form.operatorName}
                      onChange={(e) => setForm({ ...form, operatorName: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Base Fare (₹)
                    </label>
                    <input
                      type="number"
                      required
                      value={form.basePrice}
                      onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Origin Code / City
                    </label>
                    <input
                      required
                      value={form.origin}
                      onChange={(e) => setForm({ ...form, origin: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Destination
                    </label>
                    <input
                      required
                      value={form.destination}
                      onChange={(e) => setForm({ ...form, destination: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Departure
                    </label>
                    <input
                      type="datetime-local"
                      value={form.departureTime}
                      onChange={(e) => setForm({ ...form, departureTime: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Arrival
                    </label>
                    <input
                      type="datetime-local"
                      value={form.arrivalTime}
                      onChange={(e) => setForm({ ...form, arrivalTime: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Mode-Specific Custom Fields */}
              {formMode === 'AIRWAY' && (
                <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3">
                  <p className="text-xs font-bold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                    ✈ Aircraft Cabin Configuration
                  </p>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Visual Seat Layout Template
                    </label>
                    <select
                      value={form.layoutTemplate}
                      onChange={(e) => setForm({ ...form, layoutTemplate: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                    >
                      <option value="ECONOMY_3_3">Economy 3-3 (Airbus A320/A321 Standard + Exit Rows)</option>
                      <option value="BUSINESS_2_2">Business 2-2 (Wide Recliner Pods)</option>
                      <option value="FIRST_1_1">Luxury First 1-1 (Private Suite Pods)</option>
                      <option value="ECONOMY_3_3_BUSINESS_2_2">Mixed: Business 2-2 + Economy 3-3</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Total Seats (auto-mapped across fuselage columns)
                    </label>
                    <input
                      type="number"
                      value={form.totalUnits}
                      onChange={(e) => setForm({ ...form, totalUnits: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                </div>
              )}

              {formMode === 'ROADWAY' && (
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-3">
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    🚌 Bus Chassis Configuration
                  </p>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Bus Layout Template
                    </label>
                    <select
                      value={form.layoutTemplate}
                      onChange={(e) => setForm({ ...form, layoutTemplate: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                    >
                      <option value="SLEEPER_DOUBLE_DECKER">AC Sleeper Double-Decker 2+1 (Lower & Upper Decks)</option>
                      <option value="SEATER_2_2">AC Seater 2+2 (Pushback Executive Chairs)</option>
                      <option value="HYBRID">Hybrid: Lower Seater 2+2 + Upper Sleeper 2+1</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Total Berths / Seats
                    </label>
                    <input
                      type="number"
                      value={form.totalUnits}
                      onChange={(e) => setForm({ ...form, totalUnits: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                </div>
              )}

              {formMode === 'RAILWAY' && (
                <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-3">
                  <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    🚆 Train Coach & Quota Configuration
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Coach Class
                      </label>
                      <select
                        value={form.coachClass}
                        onChange={(e) => setForm({ ...form, coachClass: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                      >
                        <option value="CC">Vande Bharat / Chair Car (CC 2+3)</option>
                        <option value="EC">Executive Chair Car (EC 2+2)</option>
                        <option value="3A">AC 3-Tier (3A - 8 Berth Bays)</option>
                        <option value="2A">AC 2-Tier (2A - 6 Berth Bays)</option>
                        <option value="1A">First AC (1A - Cabins & Coupes)</option>
                        <option value="SL">Sleeper Class (SL - 8 Berth Bays)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Quota (General vs Tatkal)
                      </label>
                      <div className="flex items-center gap-2 pt-1 text-xs font-bold">
                        <span>GN {form.generalQuota}%</span>
                        <input
                          type="range"
                          min="50"
                          max="95"
                          value={form.generalQuota}
                          onChange={(e) => setForm({ ...form, generalQuota: Number(e.target.value), tatkalQuota: 100 - Number(e.target.value) })}
                          className="w-20"
                        />
                        <span>TQ {form.tatkalQuota}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Intermediate Stops: New Delhi (NDLS) → Kanpur Central (CNB) → Varanasi (BSB)
                  </div>
                </div>
              )}

              {formMode === 'WATERWAY' && (
                <div className="p-4 rounded-2xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800 space-y-3">
                  <p className="text-xs font-bold text-cyan-800 dark:text-cyan-300 flex items-center gap-1.5">
                    🚢 Marine Vessel Configuration
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Vessel Type
                      </label>
                      <select
                        value={form.vesselType}
                        onChange={(e) => setForm({ ...form, vesselType: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                      >
                        <option value="CRUISE">Cruise Liner (Royal Cabins + Balconies)</option>
                        <option value="FERRY">High-Speed Ro-Pax Ferry (Upper AC Deck)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Pier / Jetty Gate
                      </label>
                      <input
                        value={form.pierGate}
                        onChange={(e) => setForm({ ...form, pierGate: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {formMode === 'ACCOMMODATION' && (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-3">
                  <p className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                    🏨 Property & Room Configuration
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Room Category
                      </label>
                      <select
                        value={form.roomCategory}
                        onChange={(e) => setForm({ ...form, roomCategory: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                      >
                        <option value="DELUXE_ROOM">Deluxe King Room</option>
                        <option value="FAMILY_SUITE">Family Suite</option>
                        <option value="VILLA_SUITE">Private Pool Villa</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Weekend Multiplier
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        value={form.weekendMultiplier}
                        onChange={(e) => setForm({ ...form, weekendMultiplier: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs font-bold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Amenities
                    </label>
                    <input
                      value={form.amenities}
                      onChange={(e) => setForm({ ...form, amenities: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Schedule Publisher Toggle for Airway/Roadway */}
              {(formMode === 'AIRWAY' || formMode === 'ROADWAY') && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2.5">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.repeatSchedule}
                      onChange={(e) => setForm({ ...form, repeatSchedule: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 rounded"
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                      Recurring Schedule Publisher (Bulk API)
                    </span>
                  </label>
                  {form.repeatSchedule && (
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
                      <p className="text-[11px] text-slate-500">Run on days:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((day) => (
                          <button
                            key={day}
                            type="button"
                            onClick={() => {
                              const exists = form.scheduleDays.includes(day);
                              setForm({
                                ...form,
                                scheduleDays: exists
                                  ? form.scheduleDays.filter((d) => d !== day)
                                  : [...form.scheduleDays, day],
                              });
                            }}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                              form.scheduleDays.includes(day)
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white dark:bg-white/5 border border-slate-200 text-slate-600'
                            }`}
                          >
                            {day}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-3 pt-1">
                        <span className="text-[11px] text-slate-500">Publish forward:</span>
                        {[7, 15, 30].map((days) => (
                          <label key={days} className="flex items-center gap-1 cursor-pointer">
                            <input
                              type="radio"
                              name="duration"
                              checked={form.scheduleDurationDays === days}
                              onChange={() => setForm({ ...form, scheduleDurationDays: days })}
                            />
                            <span>{days} Days</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="pt-5 border-t border-slate-200 dark:border-white/10 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/30 disabled:opacity-50"
              >
                {submitting ? 'Creating...' : form.repeatSchedule ? 'Publish Bulk Schedule' : 'Create Inventory'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk JSON / CSV Modal with 1-Click Seeder */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0E141D] border border-slate-200 dark:border-white/10 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-600 flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-['Space_Grotesk'] text-base font-bold text-slate-900 dark:text-white">
                    Bulk Inventory Seeder & Uploader
                  </h3>
                  <p className="text-xs text-slate-500">Supports JSON array or CSV uploads</p>
                </div>
              </div>
              <button
                onClick={() => setBulkModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            {/* 1-Click Demo Trips Seeder */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-sky-500/10 to-transparent border border-emerald-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
                  Instant Live Demo Trip Seeder
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                  10 Realistic Trips
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Creates realistic Indian flights (A321 3-3 & B787 Business), Vande Bharat & Rajdhani express trains, Volvo sleeper buses, Cordelia cruise & ferry vessels, and luxury heritage palace stays with structured unit maps.
              </p>
              <button
                type="button"
                onClick={handleSeedDemoTrips}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 transition"
              >
                <Sparkles className="w-4 h-4" /> Seed 10 Operational Demo Trips Now
              </button>
            </div>

            {/* Drag & Drop Upload Zone */}
            <label className="block p-7 rounded-2xl border-2 border-dashed border-emerald-500/40 hover:border-emerald-500 text-center cursor-pointer bg-slate-50/50 dark:bg-white/[0.02] transition">
              <Upload className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Click or drag `.json` or `.csv` inventory file
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                JSON format calls /api/inventory/bulk with structured items
              </p>
              <input
                type="file"
                accept=".json,.csv"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files[0])}
              />
            </label>

            {bulkStatus && (
              <div className="space-y-1.5">
                <p className={`text-xs font-semibold ${bulkStatus.startsWith('Error') || bulkStatus.startsWith('Seeding failed') ? 'text-rose-500' : 'text-emerald-600'}`}>
                  {bulkStatus}
                </p>
                {bulkProgress != null && (
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${bulkProgress}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/10 text-xs">
              <button
                type="button"
                onClick={downloadSampleJson}
                className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-emerald-600 font-semibold"
              >
                <Download className="w-3.5 h-3.5" /> Download Sample JSON
              </button>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-white/5 font-semibold text-slate-600 dark:text-slate-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Row Inspection Modal */}
      {selectedRow && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end animate-fade-in">
          <div className="w-full max-w-sm bg-white dark:bg-[#0E141D] border-l border-slate-200 dark:border-white/10 p-6 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
              <h3 className="font-['Space_Grotesk'] text-base font-bold text-slate-900 dark:text-white">
                Inventory Details
              </h3>
              <button onClick={() => setSelectedRow(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">{selectedRow.name}</p>
              <p className="text-xs text-slate-500">{selectedRow.origin} → {selectedRow.destination}</p>
            </div>
            <div className="text-xs space-y-2 text-slate-600 dark:text-slate-300">
              <p>Mode: <span className="font-bold text-slate-800 dark:text-white">{selectedRow.mode}</span></p>
              <p>Base Fare: <span className="font-bold">₹{selectedRow.basePrice.toLocaleString('en-IN')}</span></p>
              <p>Effective Fare: <span className="font-bold text-emerald-600">₹{selectedRow.price.toLocaleString('en-IN')}</span></p>
              <p>Available Seats: <span className="font-bold">{selectedRow.availableSeats} / {selectedRow.totalSeats}</span></p>
              <p>Live Operational Status: <span className="font-bold uppercase text-emerald-600">{selectedRow.operationalStatus}</span></p>
              {selectedRow.advisoryNote && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 text-amber-800 text-[11px]">
                  <strong>Advisory:</strong> {selectedRow.advisoryNote}
                </div>
              )}
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="w-full py-2 rounded-xl bg-slate-100 dark:bg-white/5 text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
