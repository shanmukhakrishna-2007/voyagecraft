import { useEffect, useState } from 'react';
import { UserPlus, ShieldOff, ShieldCheck, Trash2, UserMinus, X, KeyRound, BadgeCheck } from 'lucide-react';
import client, { getApiErrorMessage } from '../../shared/api/client';
import StatusPill from '../portal/components/StatusPill';

const INITIAL_FORM = {
  fullName: '',
  email: '',
  tempPassword: '',
  phone: '',
  employeeId: '',
  govIdType: 'AADHAAR',
  govIdNumber: '',
  address: '',
  emergencyContact: '',
  joiningDate: new Date().toISOString().split('T')[0],
  adminNotes: '',
};

export function AdminsPage() {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [offboarding, setOffboarding] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [offboardTarget, setOffboardTarget] = useState(null);
  const [offboardReason, setOffboardReason] = useState('Resigned from position');
  const [offboardMode, setOffboardMode] = useState('demote');

  const fetchAdmins = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await client.get('/api/superadmin/admins');
      setAdmins(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAdmins();
  }, []);

  const handleProvision = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await client.post('/api/superadmin/admins', form);
      setSuccess(`Admin access granted to ${form.email}. They can now use both Admin Portal (/admin) and Customer features.`);
      setForm(INITIAL_FORM);
      setShowModal(false);
      await fetchAdmins();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (admin) => {
    const nextStatus = admin.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setError('');
    setSuccess('');
    try {
      await client.patch(`/api/superadmin/admins/${admin.id}/status`, { status: nextStatus });
      setSuccess(`${admin.fullName} status updated to ${nextStatus}.`);
      await fetchAdmins();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleOffboard = async (e) => {
    e.preventDefault();
    if (!offboardTarget) return;
    setOffboarding(true);
    setError('');
    setSuccess('');
    try {
      await client.delete(
        `/api/superadmin/admins/${offboardTarget.id}?mode=${encodeURIComponent(offboardMode)}&reason=${encodeURIComponent(offboardReason)}`
      );
      setSuccess(
        offboardMode === 'delete'
          ? `Removed ${offboardTarget.fullName} (${offboardTarget.email}) permanently.`
          : `Revoked Admin access for ${offboardTarget.fullName}. Account converted to Customer.`
      );
      setOffboardTarget(null);
      setOffboardReason('Resigned from position');
      await fetchAdmins();
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setOffboarding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-['Sora'] text-2xl font-bold text-slate-900">Admin Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            All Admins share unified full Admin Portal access (so teammates can cover leave) and can also use VoyageCraft as a Customer.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError('');
            setShowModal(true);
          }}
          className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
        >
          <UserPlus className="w-4 h-4" /> Provision New Admin
        </button>
      </div>

      {error && !showModal && !offboardTarget && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700 flex items-center gap-2">
          <BadgeCheck className="w-4 h-4 shrink-0" /> {success}
        </div>
      )}

      <div className="vc-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-white/60 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3.5">Admin & Employee ID</th>
                <th className="px-4 py-3.5">Email & Phone</th>
                <th className="px-4 py-3.5">Verification (Gov ID)</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">Loading admins...</td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">No Admins provisioned yet.</td>
                </tr>
              ) : (
                admins.map((admin) => (
                  <tr key={admin.id} className="hover:bg-white/60 transition">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900">{admin.fullName}</p>
                      <p className="text-[11px] text-slate-500">
                        {admin.employeeId ? `ID: ${admin.employeeId}` : 'Unified Admin'}
                        {admin.joiningDate ? ` · Joined ${admin.joiningDate}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-800">{admin.email}</p>
                      <p className="text-[11px] text-slate-500">{admin.phone || 'No phone recorded'}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      {admin.govIdNumber ? (
                        <>
                          <p className="font-semibold text-slate-800">{admin.govIdType || 'ID'}: {admin.govIdNumber}</p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                            {admin.address || admin.emergencyContact || 'Verified'}
                          </p>
                        </>
                      ) : (
                        <span className="text-slate-400">Not recorded</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusPill status={admin.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(admin)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border transition ${
                            admin.status === 'ACTIVE'
                              ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {admin.status === 'ACTIVE' ? (
                            <>
                              <ShieldOff className="w-3.5 h-3.5" /> Suspend
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" /> Activate
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setError('');
                            setOffboardTarget(admin);
                            setOffboardMode('demote');
                            setOffboardReason('Resigned from position');
                          }}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 transition"
                        >
                          <UserMinus className="w-3.5 h-3.5" /> Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Provision Admin Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleProvision}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-['Sora'] text-lg font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-rose-600" /> Provision Admin Credentials
              </h2>
              <button type="button" onClick={() => setShowModal(false)} className="p-1.5 rounded-full hover:bg-slate-100">
                <X className="w-4 h-4 text-slate-600" />
              </button>
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
              Enter an existing Customer email to upgrade them to Admin, or a new email. All Admins receive unified full Admin Portal access.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="e.g. Maddali Shanmukha Krishna"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="admin@voyagecraft.io or existing customer email"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Password (min 6 chars) *</label>
                <input
                  required
                  minLength={6}
                  value={form.tempPassword}
                  onChange={(e) => setForm({ ...form, tempPassword: e.target.value })}
                  placeholder="e.g. VC@Admin2026"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Employee ID *</label>
                <input
                  required
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  placeholder="VC-EMP-101"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Joining Date *</label>
                <input
                  required
                  type="date"
                  value={form.joiningDate}
                  onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Gov ID Type *</label>
                <select
                  value={form.govIdType}
                  onChange={(e) => setForm({ ...form, govIdType: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white"
                >
                  <option value="AADHAAR">Aadhaar Card</option>
                  <option value="PAN">PAN Card</option>
                  <option value="PASSPORT">Passport</option>
                  <option value="DRIVING_LICENSE">Driving License</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Gov ID Number / Reference *</label>
                <input
                  required
                  value={form.govIdNumber}
                  onChange={(e) => setForm({ ...form, govIdNumber: e.target.value })}
                  placeholder="XXXX-XXXX-4821"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Emergency Contact *</label>
                <input
                  required
                  value={form.emergencyContact}
                  onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                  placeholder="Name & phone number"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Residential City / Address *</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="City, State"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Verification Notes (optional)</label>
              <input
                value={form.adminNotes}
                onChange={(e) => setForm({ ...form, adminNotes: e.target.value })}
                placeholder="Background check verified by HR"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold disabled:opacity-50 transition"
            >
              {saving ? 'Granting Admin Access...' : 'Create Admin & Enable Login'}
            </button>
          </form>
        </div>
      )}

      {/* Offboard / Remove Resigned Admin Modal */}
      {offboardTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleOffboard} className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <h2 className="font-['Sora'] text-lg font-bold text-slate-900 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-red-600" /> Offboard Admin
              </h2>
              <button type="button" onClick={() => setOffboardTarget(null)} className="p-1.5 rounded-full hover:bg-slate-100">
                <X className="w-4 h-4 text-slate-600" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Removing Admin access for <strong>{offboardTarget.fullName}</strong> ({offboardTarget.email}). This action is recorded in the SuperAdmin Audit Log.
            </p>

            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="radio"
                  name="offboardMode"
                  value="demote"
                  checked={offboardMode === 'demote'}
                  onChange={() => setOffboardMode('demote')}
                  className="mt-0.5"
                />
                <span className="text-xs">
                  <strong className="block text-slate-900">Revoke Admin Role (Recommended)</strong>
                  <span className="text-slate-500">Immediately removes all /admin access and converts account back to Customer.</span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-red-200 bg-red-50/40 cursor-pointer">
                <input
                  type="radio"
                  name="offboardMode"
                  value="delete"
                  checked={offboardMode === 'delete'}
                  onChange={() => setOffboardMode('delete')}
                  className="mt-0.5"
                />
                <span className="text-xs">
                  <strong className="block text-red-700">Delete Account Permanently</strong>
                  <span className="text-slate-500">Permanently removes this user account from auth-service.</span>
                </span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Audit Log *</label>
              <input
                required
                value={offboardReason}
                onChange={(e) => setOffboardReason(e.target.value)}
                placeholder="e.g. Resigned / End of contract"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={offboarding}
                onClick={() => setOffboardTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={offboarding}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {offboarding ? 'Processing...' : 'Confirm Offboard'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default AdminsPage;