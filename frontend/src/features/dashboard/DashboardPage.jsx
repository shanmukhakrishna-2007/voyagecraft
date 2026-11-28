import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plane, Train, Bus, Ship, Hotel, Package, Sparkles, Clock,
  CheckCircle2, AlertCircle, Navigation, QrCode, MapPin, Sun, Bell
} from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import LiveTicketTracker from './LiveTicketTracker';
import BookingManagementModal from './BookingManagementModal';
import useAuthStore from '../../shared/store/authStore';
import client, { getApiErrorMessage } from '../../shared/api/client';
import { downloadETicket, downloadGstInvoice } from '../../shared/utils/downloadBookingPdf';
import ProfilePage from '../profile/ProfilePage';

const QUICK_MODES = [
  { label: 'Airways', path: '/airways', icon: Plane, color: 'text-sky-600 bg-sky-50' },
  { label: 'Railways', path: '/railways', icon: Train, color: 'text-emerald-600 bg-emerald-50' },
  { label: 'Roadways', path: '/roadways', icon: Bus, color: 'text-amber-600 bg-amber-50' },
  { label: 'Waterways', path: '/waterways', icon: Ship, color: 'text-cyan-600 bg-cyan-50' },
  { label: 'Stays', path: '/stays', icon: Hotel, color: 'text-rose-600 bg-rose-50' },
  { label: 'Packages', path: '/packages', icon: Package, color: 'text-violet-600 bg-violet-50' },
];

const STATUS_STYLE = {
  ONBOARD: 'bg-sky-100 text-sky-800 border-sky-200',
  UPCOMING: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CONFIRMED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  SEATS_RESERVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  PAYMENT_PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  COMPLETED: 'bg-slate-100 text-slate-700 border-slate-200',
  CANCELLED: 'bg-rose-100 text-rose-700 border-rose-200',
  FAILED: 'bg-rose-100 text-rose-700 border-rose-200',
};

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good Morning';
  if (hr < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function DashboardHome() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.session?.user);
  const displayName = user?.fullName || user?.name || 'there';

  const [bookings, setBookings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [bookingError, setBookingError] = useState('');
  const [notificationError, setNotificationError] = useState('');
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [tab, setTab] = useState('ALL');
  const [showBanner, setShowBanner] = useState(true);
  const [managedBooking, setManagedBooking] = useState(null);
  const [bookingAction, setBookingAction] = useState('');

  useEffect(() => {
    client
      .get('/api/bookings/my')
      .then((res) => {
        if (!Array.isArray(res.data)) throw new Error('Booking service returned an invalid response.');
        const mappedBookings = res.data.map((booking) => {
          const reference = booking.bookingReference;
          const inventoryTypes = [...new Set((booking.legs || []).map((leg) => leg.inventoryType).filter(Boolean))];
          const mode = booking.bookingType === 'CURATED_PACKAGE'
            ? 'Packages'
            : inventoryTypes.map((type) => ({
              AIRWAY: 'Airways',
              RAILWAY: 'Railways',
              ROADWAY: 'Roadways',
              WATERWAY: 'Waterways',
              ACCOMMODATION: 'Stays',
            }[type] || type)).join(', ') || 'Travel';
          return {
            pnr: reference || booking.id || null,
            id: booking.id,
            raw: booking,
            title: `${mode} booking ${reference || booking.id || 'reference unavailable'}`,
            mode,
            dep: booking.createdAt ? new Date(booking.createdAt).toLocaleDateString('en-IN') : 'Date unavailable',
            arr: booking.travelersCount != null && Number.isFinite(Number(booking.travelersCount))
              ? `${booking.travelersCount} traveller${booking.travelersCount === 1 ? '' : 's'}`
              : 'Traveler count unavailable',
            amount: booking.totalAmount == null || booking.totalAmount === '' || !Number.isFinite(Number(booking.totalAmount))
              ? null
              : Number(booking.totalAmount),
            status: String(booking.status || '').toUpperCase(),
            bookedByRole: booking.bookedByRole,
            supportNote: booking.supportNote,
            seatLabels: [],
            seatLabelsLoading: (booking.legs || []).some((leg) => leg.inventoryId && leg.unitIds?.length),
            currency: booking.currency || 'INR',
          };
        });
        setBookings(mappedBookings);
        Promise.all(mappedBookings.map(async (booking) => {
          const legs = booking.raw.legs || [];
          const unitsByInventory = new Map();
          await Promise.all(legs.filter((leg) => leg.inventoryId && leg.unitIds?.length).map(async (leg) => {
            if (unitsByInventory.has(leg.inventoryId)) return;
            try {
              const { data } = await client.get(`/api/inventory/${encodeURIComponent(leg.inventoryId)}/units`);
              if (!Array.isArray(data)) throw new Error('Inventory service returned an invalid units response.');
              unitsByInventory.set(leg.inventoryId, data);
            } catch {
              unitsByInventory.set(leg.inventoryId, null);
            }
          }));
          const seatLabels = [];
          legs.forEach((leg) => {
            const units = unitsByInventory.get(leg.inventoryId);
            (leg.unitIds || []).forEach((unitId) => {
              const unit = units?.find((candidate) => candidate.id === unitId);
              if (unit?.unitLabel) seatLabels.push(unit.unitLabel);
            });
          });
          return {
            ...booking,
            seatLabels,
            seatLabelsLoading: false,
            seatLabelsUnavailable: booking.seatLabelsLoading && seatLabels.length === 0,
          };
        })).then((bookingsWithSeats) => setBookings(bookingsWithSeats));
      })
      .catch((error) => {
        setBookings([]);
        setBookingError(getApiErrorMessage(error));
      })
      .finally(() => setBookingsLoading(false));
  }, []);

  useEffect(() => {
    client
      .get('/api/notifications')
      .then((res) => {
        if (!Array.isArray(res.data)) throw new Error('Notification service returned an invalid response.');
        setNotifications(res.data);
      })
      .catch((error) => {
        setNotifications([]);
        setNotificationError(getApiErrorMessage(error));
      });
  }, []);

  const stats = useMemo(() => {
    const upcoming = bookings.filter((b) => b.status === 'UPCOMING' || b.status === 'CONFIRMED').length;
    const pending = bookings.filter((b) => b.status === 'PENDING').length;
    const onboard = bookings.filter((b) => b.status === 'ONBOARD').length;
    return { upcoming, pending, onboard, total: bookings.length };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (tab === 'ALL') return bookings;
    if (tab === 'UPCOMING') return bookings.filter((b) => ['UPCOMING', 'CONFIRMED', 'SEATS_RESERVED'].includes(b.status));
    if (tab === 'PENDING') return bookings.filter((b) => ['PENDING', 'PAYMENT_PENDING'].includes(b.status));
    return bookings.filter((b) => b.status === tab);
  }, [bookings, tab]);
  const latestBooking = bookings[0];
  const latestNotification = notifications[0];
  const updateBooking = (updated) => {
    if (!updated?.id) return;
    setBookings((current) => current.map((booking) => booking.id === updated.id
      ? { ...booking, raw: updated, status: String(updated.status || booking.status).toUpperCase() }
      : booking));
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900 relative overflow-x-hidden">
      <Navbar />

      {/* Soft Scenic Header Backdrop */}
      <div className="relative pt-24 pb-8 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1800&q=80"
          alt="Travel sky"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-[#F4F7FB]/85 to-[#F4F7FB] pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          {notificationError && (
            <p role="alert" className="vc-card px-5 py-3.5 rounded-2xl border border-red-200 text-xs text-red-700">
              Notifications could not be loaded: {notificationError}
            </p>
          )}

          {/* Latest notification from notification-service */}
          {showBanner && latestNotification && (
            <div className="vc-card px-5 py-3.5 rounded-2xl border border-sky-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-bold text-slate-900">
                    {latestNotification.title}
                  </p>
                  <p className="text-slate-600">
                    {latestNotification.message}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate('/notifications')}
                  className="px-3.5 py-1.5 rounded-full bg-slate-900 text-white text-xs font-bold"
                >
                  View Notifications
                </button>
                <button onClick={() => setShowBanner(false)} className="text-xs text-slate-500 hover:text-slate-900 px-2">
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Warm Personalized Greeting Row */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-sky-700 flex items-center gap-1.5">
                <Sun className="w-4 h-4 text-amber-500" /> Your travel dashboard
              </p>
              <h1 className="font-['Sora'] text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">
                {getGreeting()}, <span className="text-sky-600">{displayName}</span>
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Here’s your live travel command view — upcoming trips, onboard telemetry, and pending locks.
              </p>
            </div>

            <button
              onClick={() => navigate('/ai-planner')}
              className="px-5 py-2.5 rounded-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-md flex items-center gap-1.5 transition"
            >
              <Sparkles className="w-4 h-4" /> Plan New Trip with AI
            </button>
          </div>

          {/* 4 Status KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="vc-card p-5 rounded-2xl">
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-sky-600" /> Onboard Now
              </p>
              <p className="font-['Space_Grotesk'] text-3xl font-bold text-slate-900 mt-1">{stats.onboard}</p>
              <p className="text-[11px] text-sky-700 font-semibold mt-1">Live booking status</p>
            </div>

            <div className="vc-card p-5 rounded-2xl">
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Upcoming Trips
              </p>
              <p className="font-['Space_Grotesk'] text-3xl font-bold text-slate-900 mt-1">{stats.upcoming}</p>
              <p className="text-[11px] text-emerald-700 font-semibold mt-1">Confirmed bookings</p>
            </div>

            <div className="vc-card p-5 rounded-2xl">
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" /> Pending Action
              </p>
              <p className="font-['Space_Grotesk'] text-3xl font-bold text-slate-900 mt-1">{stats.pending}</p>
              <p className="text-[11px] text-amber-700 font-semibold mt-1">Awaiting payment</p>
            </div>

            <div className="vc-card p-5 rounded-2xl flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Total Bookings</p>
                <p className="font-['Space_Grotesk'] text-3xl font-bold text-violet-700 mt-1">{stats.total}</p>
                <p className="text-[11px] text-slate-500 mt-1">From your account</p>
              </div>
              <div className="w-12 h-12 rounded-full border-4 border-violet-600/80 border-t-slate-200 flex items-center justify-center font-['Space_Grotesk'] text-xs font-bold text-violet-700">
                {stats.total}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 8 Columns */}
        <div className="lg:col-span-8 space-y-6">
          {latestBooking && (
            <div className="rounded-3xl bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 text-white p-6 sm:p-7 shadow-xl flex flex-wrap items-center justify-between gap-6">
              <div className="space-y-2">
                <span className="px-3 py-1 rounded-full bg-white/20 text-[11px] font-bold uppercase tracking-wider">
                  Latest Booking • {latestBooking.pnr}
                </span>
                <h2 className="font-['Sora'] text-2xl sm:text-3xl font-bold flex items-center gap-2">
                  {latestBooking.title}
                </h2>
                <p className="text-xs text-sky-100 flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {latestBooking.dep} • {latestBooking.status}</span>
                  <span>{latestBooking.arr}</span>
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={() => navigate(`/ticket/${latestBooking.pnr}`)}
                  className="px-4 py-2.5 rounded-full bg-white text-slate-900 font-bold text-xs flex items-center gap-1.5 shadow-sm hover:bg-slate-100"
                >
                  <QrCode className="w-3.5 h-3.5" /> QR Boarding Pass
                </button>
                <button
                  onClick={() => navigate(`/track/${latestBooking.pnr}`)}
                  className="px-4 py-2.5 rounded-full bg-white/15 border border-white/30 text-white font-bold text-xs flex items-center gap-1.5 hover:bg-white/25"
                >
                  <MapPin className="w-3.5 h-3.5" /> Track Booking
                </button>
              </div>
            </div>
          )}

          {/* Quick Book Across 6 Worlds */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {QUICK_MODES.map((m) => (
              <button
                key={m.label}
                onClick={() => navigate(m.path)}
                className="vc-card p-3.5 rounded-2xl flex flex-col items-center gap-2 hover:-translate-y-0.5 transition"
              >
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center ${m.color}`}>
                  <m.icon className="w-4 h-4" />
                </span>
                <span className="text-xs font-bold text-slate-800">{m.label}</span>
              </button>
            ))}
          </div>

          {/* Bookings Status Table */}
          <div className="vc-card p-6 rounded-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-['Sora'] text-lg font-bold text-slate-900">Your Bookings &amp; Trip Status</h2>
              <div className="flex flex-wrap gap-1.5">
                {['ALL', 'ONBOARD', 'UPCOMING', 'PENDING', 'COMPLETED'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTab(t)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                      tab === t ? 'bg-slate-900 text-white' : 'bg-white/80 border border-slate-200 text-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {bookingError && (
              <p role="alert" className="text-xs text-red-700">Bookings could not be loaded: {bookingError}</p>
            )}
            <div className="space-y-3">
              {bookingsLoading && <p className="text-xs text-slate-500">Loading bookings...</p>}
              {filteredBookings.map((b) => (
                <div
                  key={b.id || b.pnr}
                  className="p-4 rounded-2xl bg-white/85 border border-slate-200/80 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-['Space_Grotesk'] font-bold text-xs text-sky-700">{b.pnr}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_STYLE[b.status] || 'bg-slate-100 text-slate-700'}`}>
                        {b.status}
                      </span>
                    </div>
                    <p className="font-['Sora'] font-bold text-sm text-slate-900 mt-1">{b.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {b.mode} • Dep: {b.dep} • Arr: {b.arr}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {b.seatLabelsLoading ? 'Loading seat labels…' : b.seatLabels.length ? `Seats: ${b.seatLabels.join(', ')}` : b.seatLabelsUnavailable ? 'Seat labels unavailable from live inventory.' : ''}
                    </p>
                    {(b.bookedByRole === 'ADMIN' || b.supportNote) && (
                      <span className="mt-1 inline-flex rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-bold text-violet-800">Booked via support</span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-['Space_Grotesk'] font-bold text-base text-slate-900">
                      {b.amount == null ? 'Amount unavailable' : `₹${b.amount.toLocaleString('en-IN')}`}
                    </span>
                    <button
                      onClick={() => navigate(`/ticket/${b.pnr}`)}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                    >
                      Ticket
                    </button>
                    <button
                      onClick={() => navigate(`/track/${b.pnr}`)}
                      className="px-3 py-1.5 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold hover:bg-sky-100"
                    >
                      Track
                    </button>
                    <button onClick={() => downloadETicket({ ...b.raw, seatLabels: b.seatLabels })} className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold">
                      E-Ticket PDF
                    </button>
                    <button onClick={() => downloadGstInvoice(b.raw)} className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold">
                      GST Invoice
                    </button>
                    {['CONFIRMED', 'UPCOMING'].includes(b.status) && b.id && <>
                      <button onClick={() => { setManagedBooking(b.raw); setBookingAction('cancel'); }} className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold">Cancel</button>
                      <button onClick={() => { setManagedBooking(b.raw); setBookingAction('reschedule'); }} className="px-3 py-1.5 rounded-xl border border-sky-200 text-sky-700 text-xs font-bold">Reschedule</button>
                    </>}
                  </div>
                </div>
              ))}
              {!bookingsLoading && !bookingError && filteredBookings.length === 0 && (
                <p className="text-xs text-slate-500">No bookings are available for this account.</p>
              )}
            </div>
          </div>
        </div>

        {/* Right 4 Columns: Live Onboard + Departures/Arrivals + Destination Notification */}
        <aside className="lg:col-span-4">
          <LiveTicketTracker bookings={bookings} notifications={notifications} />
        </aside>
      </main>

      <Footer />
      <BookingManagementModal
        booking={managedBooking}
        mode={bookingAction}
        onClose={() => { setManagedBooking(null); setBookingAction(''); }}
        onUpdated={updateBooking}
      />
    </div>
  );
}

export function DashboardPage() {
  const [searchParams] = useSearchParams();
  return searchParams.get('view') === 'profile' ? <ProfilePage /> : <DashboardHome />;
}

export default DashboardPage;