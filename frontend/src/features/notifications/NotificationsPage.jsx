import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Plane, Sparkles, ShieldCheck } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';

export function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    client
      .get('/api/notifications')
      .then((res) => {
        if (!Array.isArray(res.data)) throw new Error('Notification service returned an invalid response.');
        setItems(res.data.map((notification) => ({
          id: notification.id,
          title: notification.title,
          body: notification.message,
          time: notification.createdAt ? new Date(notification.createdAt).toLocaleString('en-IN') : 'Date unavailable',
          read: notification.read,
          icon: notification.category === 'BOOKING' ? Plane
            : notification.category === 'REFUND' ? ShieldCheck
              : Sparkles,
        })));
      })
      .catch((requestError) => {
        setItems([]);
        setError(getApiErrorMessage(requestError));
      })
      .finally(() => setLoading(false));
  }, []);

  const markRead = async (id) => {
    setError('');
    try {
      await client.patch(`/api/notifications/${id}/read`);
      setItems((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  };

  const markAllRead = async () => {
    const unreadItems = items.filter((item) => !item.read);
    const results = await Promise.allSettled(unreadItems.map((item) => client.patch(`/api/notifications/${item.id}/read`)));
    const readIds = new Set(unreadItems.filter((_, index) => results[index].status === 'fulfilled').map((item) => item.id));
    setItems((current) => current.map((item) => (readIds.has(item.id) ? { ...item, read: true } : item)));
    const failedResult = results.find((result) => result.status === 'rejected');
    setError(failedResult ? getApiErrorMessage(failedResult.reason) : '');
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-28 pb-20 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-['Sora'] text-3xl font-bold flex items-center gap-2.5">
              <Bell className="w-7 h-7 text-sky-600" /> Notifications
            </h1>
            <p className="text-xs text-slate-500 mt-1">Live boarding alerts, destination arrivals, and fare drops</p>
          </div>
          <button
            onClick={markAllRead}
            disabled={items.every((item) => item.read)}
            className="px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 shadow-sm"
          >
            <CheckCheck className="w-4 h-4 text-sky-600" /> Mark all read
          </button>
        </div>

        {error && <p role="alert" className="text-sm text-red-700">Notifications could not be updated: {error}</p>}
        {loading && <p className="text-sm text-slate-500">Loading notifications...</p>}
        <div className="space-y-3">
          {items.map((n) => {
            const Icon = n.icon;
            return (
              <div
                key={n.id}
                onClick={() => !n.read && markRead(n.id)}
                className={`vc-card p-5 rounded-2xl cursor-pointer transition flex items-start gap-4 ${
                  n.read ? 'opacity-75' : 'border-sky-300 ring-1 ring-sky-200/70'
                }`}
              >
                <span className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </span>
                <div className="flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-['Sora'] font-bold text-sm text-slate-900">{n.title}</h3>
                    <span className="text-[11px] text-slate-500 shrink-0">{n.time}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.body}</p>
                </div>
              </div>
            );
          })}
          {!loading && !error && items.length === 0 && (
            <p className="text-sm text-slate-500">No notifications are available for this account.</p>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default NotificationsPage;