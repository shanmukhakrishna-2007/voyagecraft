import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, ShieldAlert, Globe2 } from 'lucide-react';
import client, { createAuthSession, getApiErrorMessage, getAuthRedirectPath } from '../../shared/api/client';
import useAuthStore from '../../shared/store/authStore';

export function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('login');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await client.post('/api/auth/forgot-password', { email });
        setNotice(res.data?.message || res.data?.detail || `Password reset endpoint returned successfully (HTTP ${res.status}).`);
        return;
      }
      if (mode === 'reset') {
        const res = await client.post('/api/auth/reset-password', { email, code: resetCode, newPassword });
        setNotice(res.data?.message || res.data?.detail || `Password reset endpoint returned successfully (HTTP ${res.status}).`);
        setMode('login');
        setPassword('');
        setResetCode('');
        setNewPassword('');
        return;
      }
      const res = await client.post('/api/auth/login', { email, password });
      const session = createAuthSession(res.data);
      setSession(session);
      navigate(getAuthRedirectPath(session.user.role));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-6 overflow-hidden">
      {/* Scenic Travel Backdrop */}
      <img
        src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1800&q=85"
        alt="Travel ocean"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-sky-100/50 via-white/35 to-indigo-100/50 backdrop-blur-[4px]" />

      {/* Apple Frosted Glass Card */}
      <form
        onSubmit={handleLogin}
        className="relative z-10 vc-card w-full max-w-md p-8 sm:p-10 rounded-3xl space-y-5"
      >
        <Link to="/" className="inline-flex items-center gap-2 font-['Sora'] font-bold text-lg text-slate-900">
          <span className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
            <Globe2 className="w-4 h-4" />
          </span>
          Voyage<span className="text-sky-600">Craft</span>
        </Link>

        <div>
          <h1 className="font-['Sora'] text-2xl font-bold text-slate-900">
            {mode === 'login' ? 'Welcome back' : mode === 'forgot' ? 'Forgot password' : 'Reset password'}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
              {mode === 'login' ? 'Sign in for Customer, Admin, or SuperAdmin access.' : mode === 'forgot' ? 'Request a password reset for your account.' : 'Enter the reset token and choose a new password.'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50/90 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {notice && <p role="status" className="p-3 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs text-emerald-800">{notice}</p>}

        <div className="space-y-3.5">
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/80 border border-white text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>

          {mode === 'login' && <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/80 border border-white text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>}
          {mode === 'reset' && <>
            <input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={resetCode} onChange={(e) => setResetCode(e.target.value)} placeholder="6-digit reset code" className="w-full px-4 py-3 rounded-xl bg-white/80 border border-white text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40" />
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input type="password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/80 border border-white text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40" />
            </div>
          </>}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition"
        >
          {loading ? 'Please wait…' : <>{mode === 'login' ? 'Sign In' : mode === 'forgot' ? 'Send reset request' : 'Reset password'} <ArrowRight className="w-4 h-4" /></>}
        </button>

        {mode === 'login' && <button type="button" onClick={() => { setMode('forgot'); setError(''); setNotice(''); }} className="w-full text-xs text-sky-700 font-semibold hover:underline">
          Forgot password?
        </button>}
        {mode === 'forgot' && <button type="button" onClick={() => { setMode('reset'); setError(''); setNotice(''); }} className="w-full text-xs text-sky-700 font-semibold hover:underline">
          Already have a reset token?
        </button>}
        {mode !== 'login' && <button type="button" onClick={() => { setMode('login'); setError(''); setNotice(''); }} className="w-full text-xs text-slate-600 hover:underline">
          Back to sign in
        </button>}
        {mode === 'login' && <p className="text-xs text-center text-slate-600 pt-1">
          New traveller?{' '}
          <Link to="/signup" className="text-sky-700 font-semibold hover:underline">
            Create Account
          </Link>
        </p>}
      </form>
    </div>
  );
}

export default LoginPage;