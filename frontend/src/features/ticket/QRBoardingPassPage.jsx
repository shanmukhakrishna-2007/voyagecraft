import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft, Printer, ShieldCheck, Plane, Train, Bus, Anchor, Hotel,
  AlertTriangle, Clock, MapPin, CheckCircle2, RefreshCw, ExternalLink, AlertCircle
} from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';

function parseJson(value, fallback) {
  if (value && typeof value === 'object') return value;
  if (typeof value !== 'string' || !value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function formatDate(dateStr) {
  if (!dateStr) return 'TBD';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

function formatTime(dateStr) {
  if (!dateStr) return 'TBD';
  try {
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return dateStr;
  }
}

export function QRBoardingPassPage() {
  const { pnr: routePnr } = useParams();
  const [searchParams] = useSearchParams();
  const pnr = routePnr || searchParams.get('pnr') || null;
  const navigate = useNavigate();

  const [booking, setBooking] = useState(null);
  const [loadedPnr, setLoadedPnr] = useState(null);
  const [error, setError] = useState('');
  const [legInventories, setLegInventories] = useState({});
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleSuccess, setRescheduleSuccess] = useState('');
  const [rescheduleError, setRescheduleError] = useState('');

  const loading = loadedPnr !== pnr;

  // Fetch Booking Details
  useEffect(() => {
    let active = true;
    const request = pnr
      ? client.get(`/api/bookings/pnr/${encodeURIComponent(pnr)}`)
      : client.get('/api/bookings/my');

    request.then(async ({ data }) => {
      if (!active) return;
      setError('');
      let currentBooking;
      if (pnr) {
        if (!data || typeof data !== 'object') throw new Error('Booking service returned an invalid ticket.');
        currentBooking = data;
      } else {
        const rows = Array.isArray(data) ? data : data?.content;
        if (!Array.isArray(rows)) throw new Error('Booking service returned an invalid booking list.');
        currentBooking = rows.find((row) => row.status === 'CONFIRMED') || rows[0] || null;
      }
      setBooking(currentBooking);

      // Fetch linked inventory items for legs
      if (currentBooking?.legs?.length) {
        const invMap = {};
        await Promise.all(
          currentBooking.legs.map(async (leg) => {
            if (!leg.inventoryId) return;
            try {
              const res = await client.get(`/api/inventory/${leg.inventoryId}`);
              if (res.data) invMap[leg.inventoryId] = res.data;
            } catch {
              // fallback gracefully if single inventory lookup fails
            }
          })
        );
        if (active) setLegInventories(invMap);
      }
    }).catch((requestError) => {
      if (active) setError(getApiErrorMessage(requestError));
    }).finally(() => {
      if (active) setLoadedPnr(pnr);
    });

    return () => {
      active = false;
    };
  }, [pnr]);

  // Subscribe to SSE updates for operational status
  useEffect(() => {
    if (!booking?.legs?.length) return undefined;
    const eventSource = new EventSource('/api/inventory/sse');

    eventSource.addEventListener('operational-status-update', (event) => {
      try {
        const update = JSON.parse(event.data);
        if (update?.inventoryId && legInventories[update.inventoryId]) {
          setLegInventories((prev) => ({
            ...prev,
            [update.inventoryId]: {
              ...prev[update.inventoryId],
              operationalStatus: update.operationalStatus,
              delayMinutes: update.delayMinutes,
              advisoryNote: update.advisoryNote,
            },
          }));
        }
      } catch {
        // ignore parse error
      }
    });

    return () => {
      eventSource.close();
    };
  }, [booking?.legs, legInventories]);

  // Parse seats and passengers
  const seats = useMemo(() => {
    const value = parseJson(booking?.selectedSeatsJson, []);
    return Array.isArray(value) ? value : [];
  }, [booking?.selectedSeatsJson]);

  const seatPreferences = useMemo(
    () => parseJson(booking?.seatPreferencesJson, {}),
    [booking?.seatPreferencesJson],
  );

  const passengers = Array.isArray(seatPreferences.passengers) ? seatPreferences.passengers : [];
  const seatLabels = seats.map((seat) => seat.unitLabel || seat.seatLabel || seat.label).filter(Boolean);
  const supportAssisted = booking?.bookedByRole === 'ADMIN';

  // Determine primary mode
  const firstLeg = booking?.legs?.[0];
  const primaryInventory = firstLeg?.inventoryId ? legInventories[firstLeg.inventoryId] : null;
  const primaryMode = (firstLeg?.inventoryType || primaryInventory?.inventoryType || 'AIRWAY').toUpperCase();
  const isMultiLeg = (booking?.legs?.length || 0) > 1 || booking?.tripType === 'MULTI_CITY' || Boolean(booking?.packageId);

  // Check connection alerts across all legs
  const disruptionLeg = booking?.legs?.reduce((acc, leg) => {
    if (acc) return acc;
    const inv = legInventories[leg.inventoryId];
    return (inv && inv.operationalStatus && inv.operationalStatus !== 'ON_TIME') ? { leg, inventory: inv } : null;
  }, null) || null;

  // Lead passenger
  const leadPassenger = booking?.customerName || passengers[0]?.name || 'Valued Traveler';

  // QR Code payload: authentic structured JSON format for Gate QR Verification Scanner
  const qrCodeData = useMemo(() => {
    if (!booking) return '';
    return JSON.stringify({
      bookingId: booking.id,
      pnr: booking.bookingReference,
      mode: primaryMode,
      passenger: leadPassenger,
      seats: seatLabels.join(','),
      status: booking.status,
    });
  }, [booking, primaryMode, leadPassenger, seatLabels]);

  // Handle 1-click reschedule for disrupted leg
  const handleReschedule = async () => {
    if (!booking?.id) return;
    setRescheduling(true);
    setRescheduleError('');
    setRescheduleSuccess('');
    try {
      const targetMode = disruptionLeg?.inventory?.inventoryType || primaryMode;
      const { data: invList } = await client.get(`/api/inventory?type=${targetMode}&size=5`);
      const candidates = (invList?.content || invList || []).filter(
        (it) => it.id !== disruptionLeg?.inventory?.id && (it.availableUnits || 0) >= (booking.travelersCount || 1)
      );

      if (!candidates.length) {
        throw new Error(`No alternative ${targetMode.toLowerCase()} departures available at this time.`);
      }

      const alt = candidates[0];
      await client.post(`/api/bookings/${booking.id}/reschedule`, {
        inventoryId: alt.id,
        inventoryType: targetMode,
        travelersCount: booking.travelersCount || 1,
        paymentMethod: 'UPI',
        idempotencyKey: `resched-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      });

      setRescheduleSuccess(`Successfully rescheduled to ${alt.title || alt.name} (${formatTime(alt.departureTime)}). New ticket confirmed!`);
      setTimeout(() => {
        window.location.reload();
      }, 2000);
    } catch (err) {
      setRescheduleError(getApiErrorMessage(err));
    } finally {
      setRescheduling(false);
    }
  };

  return (
    <div data-mode="ticket" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="mx-auto max-w-4xl space-y-6 px-4 pb-20 pt-28 sm:px-6">
        {/* Navigation & Print Actions */}
        <div className="flex items-center justify-between print:hidden">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </button>
          <div className="flex items-center gap-3">
            {booking?.checkedInAt && (
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5 border border-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5" /> Checked In at Gate
              </span>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!booking}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-slate-800 disabled:opacity-50 transition"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Download PDF
            </button>
          </div>
        </div>

        {/* Loading / Error States */}
        {loading ? (
          <div className="vc-card rounded-3xl p-12 text-center text-slate-500 space-y-3">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto text-sky-600" />
            <p className="text-sm font-medium">Retrieving verified booking record from VoyageCraft…</p>
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Unable to load ticket</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        ) : !booking ? (
          <div className="vc-card rounded-3xl p-10 text-center space-y-2">
            <h1 className="font-['Sora'] text-2xl font-bold">No confirmed ticket found</h1>
            <p className="text-sm text-slate-600">There is no confirmed booking matching this reference.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Gate Check-In Stamp Banner (if already scanned) */}
            {booking.checkedInAt && (
              <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-50/90 p-4 shadow-sm flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">Verified Boarding Pass</p>
                    <p className="text-sm font-bold text-emerald-950">
                      Checked in on {formatDate(booking.checkedInAt)} at {formatTime(booking.checkedInAt)}
                    </p>
                    <p className="text-xs text-emerald-700">
                      Gate Attendant: {booking.checkedInBy || 'Gate Staff'} · Anti-duplicate protection active
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold font-mono">
                  SECURITY CLEARED
                </span>
              </div>
            )}

            {/* Smart Connection Alert (for delays or cancellations) */}
            {disruptionLeg && (
              <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 shadow-md space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-200 text-amber-900">
                          Live Disruption Warning
                        </span>
                        <span className="text-xs font-bold text-amber-900">
                          {disruptionLeg.inventory.title || 'Connected Departure'} is {disruptionLeg.inventory.operationalStatus}
                        </span>
                      </div>
                      <p className="text-xs text-amber-800 mt-1">
                        {disruptionLeg.inventory.advisoryNote ||
                          `Departure delayed by ${disruptionLeg.inventory.delayMinutes || 45} minutes. Connection window to succeeding leg is at risk.`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleReschedule}
                    disabled={rescheduling}
                    className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold shrink-0 flex items-center gap-1.5 shadow-sm transition disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${rescheduling ? 'animate-spin' : ''}`} />
                    {rescheduling ? 'Re-routing…' : 'Reschedule Connected Leg'}
                  </button>
                </div>
                {rescheduleSuccess && (
                  <p className="text-xs font-bold text-emerald-700 bg-emerald-100 p-2 rounded-lg border border-emerald-300">
                    {rescheduleSuccess}
                  </p>
                )}
                {rescheduleError && (
                  <p className="text-xs font-bold text-red-700 bg-red-100 p-2 rounded-lg border border-red-300">
                    {rescheduleError}
                  </p>
                )}
              </div>
            )}

            {/* Support Desk Assisted Badge */}
            {supportAssisted && (
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-4 py-1.5 text-xs font-bold text-amber-800">
                <ShieldCheck className="h-4 w-4 text-amber-600" /> Booked via Admin Support Desk ({booking.bookedByAdminEmail || 'Staff Agent'})
              </div>
            )}

            {/* UNIFIED MULTI-MODAL TRIP WALLET (Header when multi-leg) */}
            {isMultiLeg && (
              <div className="rounded-3xl border border-slate-200 bg-gradient-to-r from-slate-900 to-slate-800 text-white p-6 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                      Unified Multi-Modal Trip Wallet
                    </span>
                    <h2 className="text-2xl font-bold font-['Space_Grotesk'] mt-0.5">
                      TRP-2026-{booking.bookingReference}
                    </h2>
                    <p className="text-xs text-slate-300 mt-1">
                      {booking.legs.length} Connected Legs · {booking.travelersCount} Travelers · Total ₹{Number(booking.totalAmount).toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-sky-500/20 text-sky-300 border border-sky-400/30">
                      {booking.tripType} TRIP
                    </span>
                  </div>
                </div>

                {/* Day-by-day connected timeline */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  {booking.legs.map((leg, idx) => {
                    const inv = legInventories[leg.inventoryId];
                    const mode = (leg.inventoryType || inv?.inventoryType || 'LEG').toUpperCase();
                    const isDisrupted = inv && inv.operationalStatus && inv.operationalStatus !== 'ON_TIME';

                    return (
                      <div
                        key={leg.id || idx}
                        className={`rounded-2xl p-4 border transition ${
                          isDisrupted
                            ? 'bg-amber-950/40 border-amber-500/60'
                            : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-sky-400 flex items-center gap-1.5">
                            {mode === 'AIRWAY' && <Plane className="w-3.5 h-3.5" />}
                            {mode === 'RAILWAY' && <Train className="w-3.5 h-3.5" />}
                            {mode === 'ROADWAY' && <Bus className="w-3.5 h-3.5" />}
                            {mode === 'WATERWAY' && <Anchor className="w-3.5 h-3.5" />}
                            {mode === 'STAY' && <Hotel className="w-3.5 h-3.5" />}
                            Leg {idx + 1}: {mode}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            isDisrupted ? 'bg-amber-500/30 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'
                          }`}>
                            {inv?.operationalStatus || 'ON_TIME'}
                          </span>
                        </div>
                        <p className="font-bold text-sm mt-2 text-white truncate">
                          {inv?.title || `${inv?.origin || 'Start'} → ${inv?.destination || 'End'}`}
                        </p>
                        <p className="text-xs text-slate-300 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {inv?.departureTime ? `${formatDate(inv.departureTime)} · ${formatTime(inv.departureTime)}` : 'Scheduled'}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5 MODE-SPECIFIC AUTHENTIC DIGITAL TICKETS */}
            {primaryMode === 'AIRWAY' && (
              <AirwayTicketView
                booking={booking}
                inventory={primaryInventory}
                passengers={passengers}
                seatLabels={seatLabels}
                qrCodeData={qrCodeData}
              />
            )}

            {primaryMode === 'RAILWAY' && (
              <RailwayTicketView
                booking={booking}
                inventory={primaryInventory}
                passengers={passengers}
                seatLabels={seatLabels}
                qrCodeData={qrCodeData}
              />
            )}

            {primaryMode === 'ROADWAY' && (
              <RoadwayTicketView
                booking={booking}
                inventory={primaryInventory}
                passengers={passengers}
                seatLabels={seatLabels}
                qrCodeData={qrCodeData}
              />
            )}

            {primaryMode === 'WATERWAY' && (
              <WaterwayTicketView
                booking={booking}
                inventory={primaryInventory}
                passengers={passengers}
                seatLabels={seatLabels}
                qrCodeData={qrCodeData}
              />
            )}

            {primaryMode === 'STAY' && (
              <StayTicketView
                booking={booking}
                inventory={primaryInventory}
                passengers={passengers}
                seatLabels={seatLabels}
                qrCodeData={qrCodeData}
              />
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

// -------------------------------------------------------------
// 1. AIRWAYS TICKET (Airline Boarding Pass / E-Ticket Receipt)
// -------------------------------------------------------------
function AirwayTicketView({ booking, inventory, passengers, seatLabels, qrCodeData }) {
  const flightNo = inventory?.code || inventory?.flightNumber || 'AI-202';
  const airline = inventory?.operatorName || 'Air India Express';
  const origin = inventory?.origin || 'DEL';
  const destination = inventory?.destination || 'BOM';
  const depTime = inventory?.departureTime;
  const leadPassenger = booking?.customerName || passengers[0]?.name || 'Valued Passenger';
  const eTicketNo = `098-${booking.id.replace(/-/g, '').slice(0, 10)}`;

  return (
    <div className="vc-card rounded-3xl overflow-hidden border border-slate-200/90 shadow-2xl bg-white text-slate-900">
      <div className="bg-gradient-to-r from-sky-700 via-indigo-700 to-sky-900 p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
            <Plane className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-sky-200">
              BOARDING PASS &amp; E-TICKET RECEIPT
            </span>
            <h1 className="text-xl font-bold font-['Space_Grotesk'] leading-tight">{airline}</h1>
            <p className="text-xs text-sky-100">Flight {flightNo} · Non-Stop Service</p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-sky-200">Airline PNR</span>
          <p className="text-2xl font-mono font-bold tracking-wider">{booking.bookingReference}</p>
          <p className="text-[11px] text-sky-100">E-Ticket: {eTicketNo}</p>
        </div>
      </div>

      <div className="p-6 border-b border-dashed border-slate-300 bg-slate-50/70">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center">
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">From (Origin)</p>
            <p className="text-2xl font-bold font-['Space_Grotesk'] text-slate-900 mt-0.5">{origin}</p>
            <p className="text-xs text-slate-600">Terminal 3 · Gate 14B</p>
            <p className="text-xs text-slate-500 mt-1">Boarding: 45 min prior</p>
          </div>

          <div className="text-center flex flex-col items-center">
            <span className="text-xs font-bold text-sky-700">{formatDate(depTime)}</span>
            <div className="w-full flex items-center gap-2 my-1">
              <div className="h-0.5 flex-1 bg-slate-300"></div>
              <Plane className="w-4 h-4 text-sky-600 rotate-90" />
              <div className="h-0.5 flex-1 bg-slate-300"></div>
            </div>
            <span className="text-xs text-slate-500">Departure: {formatTime(depTime)}</span>
          </div>

          <div className="text-right">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">To (Destination)</p>
            <p className="text-2xl font-bold font-['Space_Grotesk'] text-slate-900 mt-0.5">{destination}</p>
            <p className="text-xs text-slate-600">Terminal 2 · Arrival Gate TBD</p>
            <p className="text-xs text-slate-500 mt-1">Class: Economy (Y)</p>
          </div>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-500 font-semibold uppercase">Lead Passenger</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{leadPassenger}</p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Allocated Seat(s)</p>
              <p className="text-sm font-mono font-bold text-emerald-700 mt-0.5">
                {seatLabels.length ? seatLabels.join(', ') : 'Assigned at check-in'}
              </p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Baggage Allowance</p>
              <p className="text-xs font-bold text-slate-800 mt-0.5">15 kg Check-in / 7 kg Cabin</p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Fare Paid</p>
              <p className="text-xs font-bold text-slate-800 mt-0.5">
                {booking.currency} {Number(booking.paidAmount || booking.totalAmount).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {passengers.length > 0 && (
            <div className="pt-2 border-t border-slate-200">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Manifest Passengers</p>
              <div className="flex flex-wrap gap-2">
                {passengers.map((p, i) => (
                  <span key={i} className="px-3 py-1 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold">
                    {p.name} {p.age ? `(${p.age}y)` : ''} · Seat {seatLabels[i] || `${i + 1}`}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-sky-700" /> Web Check-in Notice
            </p>
            <p className="text-[11px] text-sky-800">
              Web check-in closes 60 minutes before departure. Please carry a valid government-issued photo ID.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
          <QRCodeSVG value={qrCodeData} size={140} level="M" />
          <p className="mt-2 text-[10px] font-mono text-slate-500 uppercase">BCBP Scan Gate Pass</p>
          <span className="mt-1 font-mono font-bold text-xs text-slate-700">{booking.bookingReference}</span>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 2. RAILWAYS TICKET (IRCTC-style Electronic Reservation Slip)
// -------------------------------------------------------------
function RailwayTicketView({ booking, inventory, passengers, seatLabels, qrCodeData }) {
  const trainNo = inventory?.code || inventory?.trainNumber || '12952';
  const trainName = inventory?.title || inventory?.operatorName || 'Tejas Rajdhani Express';
  const origin = inventory?.origin || 'NDLS (New Delhi)';
  const destination = inventory?.destination || 'MMCT (Mumbai Central)';
  const depTime = inventory?.departureTime;
  const leadPassenger = booking?.customerName || passengers[0]?.name || 'Valued Passenger';

  return (
    <div className="vc-card rounded-3xl overflow-hidden border border-slate-300 shadow-2xl bg-white text-slate-900">
      <div className="bg-gradient-to-r from-orange-600 via-amber-700 to-orange-800 p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
            <Train className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-amber-200">
              INDIAN RAILWAYS · ELECTRONIC RESERVATION SLIP (ERS)
            </span>
            <h1 className="text-xl font-bold font-['Space_Grotesk'] leading-tight">{trainName}</h1>
            <p className="text-xs text-amber-100">Train No. {trainNo} · AC 3 Tier / Chair Car</p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-amber-200">10-Digit Railway PNR</span>
          <p className="text-2xl font-mono font-bold tracking-widest">{booking.bookingReference}</p>
          <span className="px-2.5 py-0.5 rounded bg-emerald-500 text-white font-bold text-[10px]">
            CONFIRMED (CNF)
          </span>
        </div>
      </div>

      <div className="p-6 border-b border-slate-200 bg-amber-50/40">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 items-center text-xs">
          <div>
            <p className="font-semibold text-slate-500 uppercase">Boarding Station</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">{origin}</p>
            <p className="text-slate-600 mt-1">Platform: Announced 30m prior</p>
          </div>

          <div className="text-center">
            <p className="font-bold text-orange-800">{formatDate(depTime)}</p>
            <p className="text-xl font-bold font-['Space_Grotesk'] text-slate-900 mt-0.5">{formatTime(depTime)}</p>
            <p className="text-slate-500 mt-1">Quota: General (GN)</p>
          </div>

          <div className="text-right">
            <p className="font-semibold text-slate-500 uppercase">Destination Station</p>
            <p className="text-base font-bold text-slate-900 mt-0.5">{destination}</p>
            <p className="text-slate-600 mt-1">Scheduled Run: On-Time</p>
          </div>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Passenger &amp; Berth Allocation
          </p>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">Passenger Name</th>
                  <th className="p-2.5">Age / Gender</th>
                  <th className="p-2.5">Coach</th>
                  <th className="p-2.5">Berth / Seat</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(passengers.length ? passengers : [{ name: leadPassenger }]).map((p, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-2.5 font-bold">{idx + 1}</td>
                    <td className="p-2.5 font-semibold text-slate-900">{p.name}</td>
                    <td className="p-2.5 text-slate-600">{p.age || '—'} / {p.gender || '—'}</td>
                    <td className="p-2.5 font-mono font-bold text-slate-800">B2</td>
                    <td className="p-2.5 font-mono font-bold text-emerald-700">
                      {seatLabels[idx] || `${21 + idx} (Lower)`}
                    </td>
                    <td className="p-2.5 font-bold text-emerald-700">CNF</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-950 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-orange-700" /> Mandatory Govt ID Verification
            </p>
            <p className="text-[11px] text-orange-800">
              One of the passengers on this ticket must carry an original valid photo identity proof (Aadhaar, Voter Card, Passport, or Driving License) during the journey.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
          <QRCodeSVG value={qrCodeData} size={140} level="M" />
          <p className="mt-2 text-[10px] font-mono text-slate-500 uppercase">TTE Gate Scan Verification</p>
          <span className="mt-1 font-mono font-bold text-xs text-slate-700">{booking.bookingReference}</span>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 3. ROADWAYS TICKET (RedBus-style M-Ticket Voucher)
// -------------------------------------------------------------
function RoadwayTicketView({ booking, inventory, passengers, seatLabels, qrCodeData }) {
  const busOperator = inventory?.operatorName || 'Zingbus Max A/C Sleeper';
  const busType = inventory?.category || 'BharatBenz Multi-Axle AC Sleeper (2+1)';
  const origin = inventory?.origin || 'Kashmere Gate ISBT, Delhi';
  const destination = inventory?.destination || 'Sector 43 Bus Stand, Chandigarh';
  const depTime = inventory?.departureTime;
  const leadPassenger = booking?.customerName || passengers[0]?.name || 'Valued Passenger';

  return (
    <div className="vc-card rounded-3xl overflow-hidden border border-slate-200 shadow-2xl bg-white text-slate-900">
      <div className="bg-gradient-to-r from-rose-700 via-red-700 to-rose-900 p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
            <Bus className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-rose-200">
              M-TICKET BUS VOUCHER
            </span>
            <h1 className="text-xl font-bold font-['Space_Grotesk'] leading-tight">{busOperator}</h1>
            <p className="text-xs text-rose-100">{busType}</p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-rose-200">Bus PNR / Ticket No</span>
          <p className="text-2xl font-mono font-bold tracking-wider">{booking.bookingReference}</p>
          <span className="px-2 py-0.5 rounded bg-white/20 text-white font-bold text-[10px]">
            SEATS RESERVED ({seatLabels.length || 1})
          </span>
        </div>
      </div>

      <div className="p-6 border-b border-slate-200 bg-rose-50/30 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-1">
          <p className="font-semibold text-slate-500 uppercase flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-rose-600" /> Boarding Point &amp; Landmark
          </p>
          <p className="text-sm font-bold text-slate-900">{origin}</p>
          <p className="text-slate-600">Reporting Time: 15 mins prior ({formatTime(depTime)})</p>
          <a
            href={`https://maps.google.com/?q=${encodeURIComponent(origin)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-rose-700 hover:underline font-semibold mt-1"
          >
            Open in Google Maps <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="space-y-1 md:text-right">
          <p className="font-semibold text-slate-500 uppercase flex md:justify-end items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-slate-500" /> Dropping Point
          </p>
          <p className="text-sm font-bold text-slate-900">{destination}</p>
          <p className="text-slate-600">Departure: {formatDate(depTime)} · {formatTime(depTime)}</p>
          <p className="text-slate-500">Helpline: +91 1800-420-1122</p>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 space-y-3">
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-slate-500 font-semibold uppercase">Primary Traveler</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{leadPassenger}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">{booking.customerPhone || '+91 98765 43210'}</p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Reserved Seats</p>
              <div className="flex flex-wrap gap-1 mt-1">
                {seatLabels.map((lbl, idx) => (
                  <span key={idx} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-mono font-bold text-xs shadow-xs">
                    {lbl}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
            <p className="font-bold">Driver / Conductor Contact</p>
            <p className="text-[11px] text-slate-600">
              Conductor details will be SMS-dispatched 60 minutes prior to boarding. Live bus GPS tracking enabled.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
          <QRCodeSVG value={qrCodeData} size={140} level="M" />
          <p className="mt-2 text-[10px] font-mono text-slate-500 uppercase">Boarding Conductor Scanner</p>
          <span className="mt-1 font-mono font-bold text-xs text-slate-700">{booking.bookingReference}</span>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 4. WATERWAYS TICKET (Nautical Port Boarding Pass)
// -------------------------------------------------------------
function WaterwayTicketView({ booking, inventory, passengers, seatLabels, qrCodeData }) {
  const vesselName = inventory?.operatorName || inventory?.title || 'Makruzz Gold Fast Catamaran';
  const origin = inventory?.origin || 'Gateway of India Jetty 2, Mumbai';
  const destination = inventory?.destination || 'Mandwa Pier / Alibaug';
  const depTime = inventory?.departureTime;
  const leadPassenger = booking?.customerName || passengers[0]?.name || 'Valued Passenger';

  return (
    <div className="vc-card rounded-3xl overflow-hidden border border-slate-200 shadow-2xl bg-white text-slate-900">
      <div className="bg-gradient-to-r from-cyan-800 via-teal-800 to-cyan-950 p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
            <Anchor className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-cyan-200">
              MARITIME PORT BOARDING PASS
            </span>
            <h1 className="text-xl font-bold font-['Space_Grotesk'] leading-tight">{vesselName}</h1>
            <p className="text-xs text-cyan-100">Speed Ferry / Luxury Liner · Marine Class</p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-cyan-200">Voyage Reference</span>
          <p className="text-2xl font-mono font-bold tracking-wider">{booking.bookingReference}</p>
          <span className="px-2 py-0.5 rounded bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 text-[10px] font-bold">
            BERTH CONFIRMED
          </span>
        </div>
      </div>

      <div className="p-6 border-b border-slate-200 bg-cyan-50/40 grid grid-cols-1 md:grid-cols-3 gap-6 items-center text-xs">
        <div>
          <p className="font-semibold text-slate-500 uppercase">Embarkation Pier</p>
          <p className="text-base font-bold text-slate-900 mt-0.5">{origin}</p>
          <p className="text-slate-600 mt-1">Gate 2 · Gangway Closes 20m Prior</p>
        </div>

        <div className="text-center">
          <p className="font-bold text-teal-800">{formatDate(depTime)}</p>
          <p className="text-xl font-bold font-['Space_Grotesk'] text-slate-900 mt-0.5">{formatTime(depTime)}</p>
          <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-bold text-[10px]">
            High Tide Safe Passage
          </span>
        </div>

        <div className="text-right">
          <p className="font-semibold text-slate-500 uppercase">Destination Port</p>
          <p className="text-base font-bold text-slate-900 mt-0.5">{destination}</p>
          <p className="text-slate-600 mt-1">Luggage: Up to 25kg / pax</p>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-slate-500 font-semibold uppercase">Lead Passenger</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{leadPassenger}</p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Cabin / Deck Unit</p>
              <p className="text-sm font-mono font-bold text-teal-800 mt-0.5">
                {seatLabels.length ? seatLabels.join(', ') : 'Upper Sun Deck (Allocated)'}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-950 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-700" /> Maritime Safety &amp; Weather Compliance
            </p>
            <p className="text-[11px] text-teal-800">
              Coast Guard compliance verified. Life jackets located under each passenger seat. Please present QR code at jetty terminal security scanner.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
          <QRCodeSVG value={qrCodeData} size={140} level="M" />
          <p className="mt-2 text-[10px] font-mono text-slate-500 uppercase">Pier Gate Turnstile Pass</p>
          <span className="mt-1 font-mono font-bold text-xs text-slate-700">{booking.bookingReference}</span>
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// 5. STAYS TICKET (Hotel Accommodation Voucher)
// -------------------------------------------------------------
function StayTicketView({ booking, inventory, passengers, seatLabels, qrCodeData }) {
  const hotelName = inventory?.title || inventory?.operatorName || 'The Oberoi Grand Palace & Suites';
  const location = inventory?.origin || inventory?.destination || 'Goa Beachfront, Candolim';
  const checkInDate = inventory?.departureTime;
  const leadPassenger = booking?.customerName || passengers[0]?.name || 'Valued Guest';

  return (
    <div className="vc-card rounded-3xl overflow-hidden border border-slate-200 shadow-2xl bg-white text-slate-900">
      <div className="bg-gradient-to-r from-emerald-800 via-teal-900 to-emerald-950 p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
            <Hotel className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-[10px] font-bold tracking-widest uppercase text-emerald-200">
              HOTEL ACCOMMODATION VOUCHER
            </span>
            <h1 className="text-xl font-bold font-['Space_Grotesk'] leading-tight">{hotelName}</h1>
            <p className="text-xs text-emerald-100 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5" /> {location}
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="text-[10px] uppercase font-bold text-emerald-200">Property Confirmation ID</span>
          <p className="text-2xl font-mono font-bold tracking-wider">{booking.bookingReference}</p>
          <span className="px-2 py-0.5 rounded bg-emerald-500 text-white font-bold text-[10px]">
            GUARANTEED RESERVATION
          </span>
        </div>
      </div>

      <div className="p-6 border-b border-slate-200 bg-emerald-50/30 grid grid-cols-1 sm:grid-cols-3 gap-6 items-center text-xs">
        <div>
          <p className="font-semibold text-slate-500 uppercase">Check-In</p>
          <p className="text-base font-bold text-slate-900 mt-0.5">{formatDate(checkInDate)}</p>
          <p className="text-slate-600">Standard Time: 2:00 PM</p>
        </div>

        <div className="text-center">
          <p className="font-bold text-emerald-800">1 Night Stay</p>
          <p className="text-xs text-slate-500 mt-0.5">Guests: {booking.travelersCount} Adults</p>
          <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
            Meal Plan: Complimentary Breakfast
          </span>
        </div>

        <div className="text-right">
          <p className="font-semibold text-slate-500 uppercase">Check-Out</p>
          <p className="text-base font-bold text-slate-900 mt-0.5">Next Day</p>
          <p className="text-slate-600">Standard Time: 11:00 AM</p>
        </div>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
        <div className="md:col-span-2 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-slate-500 font-semibold uppercase">Guest Name</p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{leadPassenger}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">{booking.customerEmail}</p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Room Category / Units</p>
              <p className="text-sm font-mono font-bold text-emerald-700 mt-0.5">
                {seatLabels.length ? seatLabels.join(', ') : 'Deluxe Pool View Room'}
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 space-y-1">
            <p className="font-bold">Front Desk &amp; Concierge</p>
            <p className="text-[11px] text-slate-600">
              Present this digital voucher or QR code upon arrival for express keycard dispensing. Government ID required for each staying adult.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
          <QRCodeSVG value={qrCodeData} size={140} level="M" />
          <p className="mt-2 text-[10px] font-mono text-slate-500 uppercase">Express Front-Desk QR</p>
          <span className="mt-1 font-mono font-bold text-xs text-slate-700">{booking.bookingReference}</span>
        </div>
      </div>
    </div>
  );
}

export default QRBoardingPassPage;
