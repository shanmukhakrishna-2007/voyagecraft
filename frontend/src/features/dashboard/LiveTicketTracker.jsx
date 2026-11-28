import { useNavigate } from 'react-router-dom';
import { BellRing, CheckCircle2, Clock, MapPin, Radio } from 'lucide-react';

export function LiveTicketTracker({ bookings = [], notifications = [] }) {
  const navigate = useNavigate();
  const latestBooking = bookings[0];
  const latestNotification = notifications[0];

  return (
    <div className="space-y-5">
      <div className="vc-card p-5 rounded-3xl border border-emerald-200/80 bg-emerald-50/60 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold">
            <BellRing className="w-3 h-3" /> NOTIFICATIONS
          </span>
          <span className="text-[11px] font-semibold text-emerald-700">{notifications.length}</span>
        </div>
        {latestNotification ? (
          <div>
            <p className="font-['Sora'] font-bold text-sm text-slate-900">{latestNotification.title}</p>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{latestNotification.message}</p>
          </div>
        ) : (
          <p className="text-xs text-slate-600">No notifications are available for this account.</p>
        )}
      </div>

      <div className="vc-card p-5 rounded-3xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-['Sora'] font-bold text-sm text-slate-900 flex items-center gap-1.5">
            <Radio className="w-4 h-4 text-sky-600" /> Latest Booking
          </h3>
          {latestBooking && (
            <span className="font-['Space_Grotesk'] text-xs font-bold text-sky-700">{latestBooking.pnr}</span>
          )}
        </div>

        {latestBooking ? (
          <div className="space-y-2">
            <p className="font-semibold text-sm text-slate-900">{latestBooking.title}</p>
            <div className="flex justify-between text-xs text-slate-700">
              <span>{latestBooking.mode}</span>
              <span className="text-sky-600">{latestBooking.status}</span>
            </div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {latestBooking.dep}</span>
              <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {latestBooking.arr}</span>
            </div>
            {latestBooking.seatLabelsLoading && <p className="text-[11px] text-slate-500">Loading live seat labels…</p>}
            {!latestBooking.seatLabelsLoading && latestBooking.seatLabels?.length > 0 && (
              <p className="text-[11px] font-semibold text-slate-700">Seats: {latestBooking.seatLabels.join(', ')}</p>
            )}
            {(latestBooking.bookedByRole === 'ADMIN' || latestBooking.supportNote) && (
              <span className="inline-flex rounded-full bg-violet-100 px-2.5 py-1 text-[10px] font-bold text-violet-800">Booked via support</span>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-600">Live booking information will appear here after you book a trip.</p>
        )}
      </div>

      <div className="vc-card p-5 rounded-3xl space-y-4">
        <h3 className="font-['Sora'] font-bold text-sm text-slate-900">Recent Bookings</h3>
        {bookings.length > 0 ? (
          <div className="space-y-3">
            {bookings.slice(0, 3).map((booking) => (
              <div
                key={booking.pnr}
                onClick={() => navigate(`/ticket/${booking.pnr}`)}
                className="p-3.5 rounded-2xl bg-white/85 border border-slate-200/80 hover:border-sky-400 cursor-pointer transition space-y-2"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-sky-600" /> {booking.mode}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-bold text-[10px]">
                    {booking.status}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-['Sora'] font-bold text-xs text-slate-900">{booking.pnr}</p>
                    <p className="text-[11px] text-slate-500">{booking.dep}</p>
                  </div>
                  <p className="font-['Space_Grotesk'] font-bold text-xs text-slate-900">
                    {booking.amount == null ? 'Amount unavailable' : `₹${booking.amount.toLocaleString('en-IN')}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-600">No bookings are available for this account yet.</p>
        )}
      </div>
    </div>
  );
}

export default LiveTicketTracker;
