import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserRound, Users, Plus, Trash2, Save, LockKeyhole } from 'lucide-react';
import Navbar from '../../shared/components/Navbar';
import Footer from '../../shared/components/Footer';
import client, { getApiErrorMessage } from '../../shared/api/client';
import useAuthStore from '../../shared/store/authStore';

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30';

export function ProfilePage() {
  const navigate = useNavigate();
  const logout = useAuthStore((state) => state.logout);
  const [profile, setProfile] = useState({ fullName: '', email: '', phone: '' });
  const [travelers, setTravelers] = useState([]);
  const [draft, setDraft] = useState({ fullName: '', email: '', phone: '', relationship: '' });
  const [loading, setLoading] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  useEffect(() => {
    Promise.allSettled([
      client.get('/api/auth/profile'),
      client.get('/api/auth/travelers'),
    ]).then(([profileResult, travelersResult]) => {
      const errors = [];
      if (profileResult.status === 'fulfilled' && profileResult.value.data && typeof profileResult.value.data === 'object') {
        setProfile(profileResult.value.data);
        setProfileLoaded(true);
      } else if (profileResult.status === 'fulfilled') {
        errors.push('Profile: service returned an invalid response.');
      } else {
        errors.push(`Profile: ${getApiErrorMessage(profileResult.reason)}`);
      }
      if (travelersResult.status === 'fulfilled' && Array.isArray(travelersResult.value.data)) {
        setTravelers(travelersResult.value.data);
      } else if (travelersResult.status === 'rejected') {
        errors.push(`Saved travelers: ${getApiErrorMessage(travelersResult.reason)}`);
      } else {
        errors.push('Saved travelers: service returned an invalid response.');
      }
      setError(errors.join(' '));
      setLoading(false);
    });
  }, []);

  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const { data } = await client.put('/api/auth/profile', {
        fullName: profile.fullName,
        phone: profile.phone,
      });
      if (data && typeof data === 'object') {
        setProfile(data);
      } else {
        const refreshed = await client.get('/api/auth/profile');
        if (!refreshed.data || typeof refreshed.data !== 'object') throw new Error('Profile service returned an invalid response.');
        setProfile(refreshed.data);
      }
      setNotice('Profile saved.');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const addTraveler = async (event) => {
    event.preventDefault();
    setAdding(true);
    setNotice('');
    setError('');
    try {
      const { data } = await client.post('/api/auth/travelers', {
        fullName: draft.fullName,
        email: draft.email,
        phone: draft.phone || null,
        relationship: draft.relationship || null,
      });
      if (data && typeof data === 'object') {
        setTravelers((current) => [...current, data]);
      } else {
        const refreshed = await client.get('/api/auth/travelers');
        if (!Array.isArray(refreshed.data)) throw new Error('Saved travelers service returned an invalid response.');
        setTravelers(refreshed.data);
      }
      setDraft({ fullName: '', email: '', phone: '', relationship: '' });
      setNotice('Saved traveler added.');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setAdding(false);
    }
  };

  const updatePassword = async (event) => {
    event.preventDefault();
    setNotice('');
    setError('');
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (passwords.newPassword.length < 8) {
      setError('New password must contain at least 8 characters.');
      return;
    }
    setSaving(true);
    try {
      await client.put('/api/auth/profile', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setNotice('Password changed. Please sign in again.');
      window.setTimeout(() => {
        logout();
        navigate('/login', { replace: true });
      }, 1200);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const deleteTraveler = async (traveler) => {
    const travelerId = traveler.id || traveler.travelerId;
    if (!travelerId) {
      setError('Cannot remove this traveler because the service did not return an ID.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await client.delete(`/api/auth/travelers/${encodeURIComponent(travelerId)}`);
      setTravelers((current) => current.filter((entry) => (entry.id || entry.travelerId) !== travelerId));
      setNotice('Saved traveler removed.');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  };

  return (
    <div data-mode="airways" className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-6 px-4 pb-20 pt-28 sm:px-6">
        <header>
          <h1 className="flex items-center gap-2 font-['Sora'] text-3xl font-bold"><UserRound className="h-7 w-7 text-sky-600" /> My profile</h1>
          <p className="mt-1 text-sm text-slate-500">Manage your account details and saved co-travelers.</p>
        </header>

        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {loading ? <p className="text-sm text-slate-500">Loading account details…</p> : (
          <>
            <form onSubmit={saveProfile} className="vc-card space-y-4 rounded-3xl p-6">
              <h2 className="font-['Sora'] text-lg font-bold">Account details</h2>
              <fieldset disabled={!profileLoaded} className="space-y-4">
              <label className="block space-y-1 text-xs font-semibold text-slate-600">Full name
                <input required className={fieldClass} value={profile.fullName || ''} onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-slate-600">Email
                <input readOnly className={`${fieldClass} bg-slate-100`} value={profile.email || ''} />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-slate-600">Phone
                <input className={fieldClass} value={profile.phone || ''} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} />
              </label>
              <button disabled={saving || !profileLoaded} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
                <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save profile'}
              </button>
              </fieldset>
            </form>

            <form onSubmit={updatePassword} className="vc-card space-y-4 rounded-3xl p-6">
              <h2 className="flex items-center gap-2 font-['Sora'] text-lg font-bold">
                <LockKeyhole className="h-5 w-5 text-sky-600" /> Change password
              </h2>
              <label className="block space-y-1 text-xs font-semibold text-slate-600">Current password
                <input required type="password" autoComplete="current-password" className={fieldClass} value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-slate-600">New password
                <input required minLength={8} type="password" autoComplete="new-password" className={fieldClass} value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-slate-600">Confirm new password
                <input required minLength={8} type="password" autoComplete="new-password" className={fieldClass} value={passwords.confirmPassword} onChange={(event) => setPasswords({ ...passwords, confirmPassword: event.target.value })} />
              </label>
              <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
                <LockKeyhole className="h-4 w-4" /> {saving ? 'Updating…' : 'Update password'}
              </button>
            </form>

            <section className="vc-card space-y-5 rounded-3xl p-6">
              <h2 className="flex items-center gap-2 font-['Sora'] text-lg font-bold"><Users className="h-5 w-5 text-sky-600" /> Saved co-travelers</h2>
              {travelers.length ? (
                <ul className="space-y-2">
                  {travelers.map((traveler) => (
                    <li key={traveler.id || traveler.travelerId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/80 p-4">
                      <div>
                        <p className="font-semibold">{traveler.fullName || traveler.name || 'Name not provided'}</p>
                        <p className="text-xs text-slate-500">{[traveler.email, traveler.phone, traveler.relationship].filter(Boolean).join(' • ') || 'No additional details'}</p>
                      </div>
                      <button type="button" onClick={() => deleteTraveler(traveler)} aria-label={`Remove ${traveler.fullName || traveler.name || 'saved traveler'}`} className="rounded-lg p-2 text-rose-700 hover:bg-rose-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-slate-500">No saved co-travelers.</p>}

              <form onSubmit={addTraveler} className="grid gap-3 border-t border-slate-200 pt-5 sm:grid-cols-2">
                <input required aria-label="Traveler name" className={fieldClass} placeholder="Full name" value={draft.fullName} onChange={(event) => setDraft({ ...draft, fullName: event.target.value })} />
                <input type="email" required aria-label="Traveler email" className={fieldClass} placeholder="Email" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
                <input aria-label="Traveler phone" className={fieldClass} placeholder="Phone (optional)" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
                <input aria-label="Relationship" className={fieldClass} placeholder="Relationship (optional)" value={draft.relationship} onChange={(event) => setDraft({ ...draft, relationship: event.target.value })} />
                <button disabled={adding} className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2">
                  <Plus className="h-4 w-4" /> {adding ? 'Adding…' : 'Add traveler'}
                </button>
              </form>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}

export default ProfilePage;
