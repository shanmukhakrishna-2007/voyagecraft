import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Globe2, Lock, Mail, Phone, ShieldAlert, User } from 'lucide-react';
import { apiClient, createAuthSession, getApiErrorMessage, getAuthRedirectPath } from '../../shared/api/client';
import { useAuthStore } from '../../shared/store/authStore';

export function SignupPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const setSession = useAuthStore((s) => s.setSession);
  const navigate = useNavigate();

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await apiClient.post('/api/auth/register', { fullName, email, phone, password });
      const session = createAuthSession(data);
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
        src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1800&q=85"
        alt="Mountain lake travel"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-br from-sky-100/50 via-white/35 to-violet-100/50 backdrop-blur-[4px]" />

      {/* Apple Frosted Glass Card */}
      <form
        onSubmit={handleSignup}
        className="relative z-10 vc-card w-full max-w-md p-8 sm:p-10 rounded-3xl space-y-5"
      >
        <Link to="/" className="inline-flex items-center gap-2 font-['Sora'] font-bold text-lg text-slate-900">
          <span className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
            <Globe2 className="w-4 h-4" />
          </span>
          Voyage<span className="text-sky-600">Craft</span>
        </Link>

        <div>
          <h1 className="font-['Sora'] text-2xl font-bold text-slate-900">Create Account</h1>
          <p className="text-xs text-amber-800 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-2 mt-2 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            Admins cannot sign up here (provisioned by SuperAdmin).
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50/90 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input type="text" required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/80 border border-white text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40" />
          </div>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input type="email" required placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/80 border border-white text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40" />
          </div>
          <div className="relative">
            <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input type="text" placeholder="Phone (+91-...)" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/80 border border-white text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40" />
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input type="password" required minLength={8} placeholder="Password (min 8 chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/80 border border-white text-sm text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500/40" />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition"
        >
          {loading ? 'Creating Account...' : <>Start Exploring <ArrowRight className="w-4 h-4" /></>}
        </button>

        <p className="text-xs text-center text-slate-600 pt-1">
          Already have an account?{' '}
          <Link to="/login" className="text-sky-700 font-semibold hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}

export default SignupPage;