import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  ShieldCheck,
  BarChart3,
  FileCheck2,
  ArrowRight,
  MapPin,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { NexaShiftLogo } from '../../assets/logo';
import { AnimatedGlowOrbs } from '../../components/common/AnimatedGlowOrbs';
import { extractErrorMessage } from '../../services/api';

const ADMIN_PRESETS = [
  {
    label: 'MD (Brandarun)',
    identifier: 'brandarun@gmail.com',
    password: 'GopiTech@MD2026',
    badge: 'All Shops',
  },
  {
    label: 'Shop Admin (Arun)',
    identifier: 'Arun',
    password: 'brand123',
    badge: 'Coimbatore',
  },
];

const EMPLOYEE_PRESETS = [
  {
    label: 'Kumar (GT-001)',
    identifier: 'kumar',
    password: 'brand321',
    badge: 'Chennai Shop',
  },
  {
    label: 'Priya Dharshini (GT-002)',
    identifier: 'priya.dharshini',
    password: 'Employee@2026',
    badge: 'Chennai Shop',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [portal, setPortal] = useState('admin'); // 'admin' | 'employee'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isAdminPortal = portal === 'admin';
  const presets = isAdminPortal ? ADMIN_PRESETS : EMPLOYEE_PRESETS;

  const switchPortal = (nextPortal) => {
    setPortal(nextPortal);
    setIdentifier('');
    setPassword('');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Please enter both your username/email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), password, portal);
      toast.success(`Welcome back, ${user.fullName}!`);
      if (user.role === 'md' || user.role === 'admin') {
        navigate('/md/dashboard', { replace: true });
      } else {
        navigate('/employee/dashboard', { replace: true });
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid login credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const applyPreset = (preset) => {
    setIdentifier(preset.identifier);
    setPassword(preset.password);
    setError('');
  };

  return (
    <div className="flex min-h-screen bg-pink-50/40">
      {/* Left modern light-pink architectural hero panel */}
      <div className="hidden lg:flex lg:w-[54%] flex-col justify-between bg-gradient-to-br from-pink-50 via-rose-100/90 to-fuchsia-100/70 p-12 text-slate-900 relative overflow-hidden border-r border-pink-200/70">
        <AnimatedGlowOrbs variant="hero" />
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage: 'radial-gradient(rgba(190,24,93,0.4) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <NexaShiftLogo variant="dark" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-white/80 px-3 py-1 text-[11px] font-semibold text-rose-700 backdrop-blur-md shadow-sm">
            <Sparkles className="h-3.5 w-3.5 text-pink-500" /> v2.0 Enterprise
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-pink-200 bg-white/80 px-3.5 py-1.5 text-xs font-semibold text-rose-700 shadow-sm">
            <ShieldCheck className="h-4 w-4 text-pink-600" />
            Multi-Shop Role-Based Workforce Platform
          </div>

          <h1 className="text-4xl xl:text-[42px] font-extrabold leading-[1.15] tracking-tight text-slate-900">
            Smart Work Tracking &amp;{' '}
            <span className="bg-gradient-to-r from-pink-600 via-rose-500 to-fuchsia-600 bg-clip-text text-transparent">
              Automated Reporting
            </span>
          </h1>

          <p className="text-base leading-relaxed text-slate-600">
            Built for <span className="font-semibold text-rose-900">NexaShift</span> leadership, branch
            admins, and teams — track live attendance (Present, Late, Absent), task execution, and
            shop-level productivity with instant PDF &amp; Excel exports.
          </p>

          <div className="grid grid-cols-3 gap-3.5 pt-2">
            <div className="rounded-2xl border border-pink-200/80 bg-white/75 p-4 backdrop-blur-md shadow-sm">
              <MapPin className="h-5 w-5 text-pink-600 mb-2.5" />
              <h3 className="text-sm font-bold text-slate-900">5 Shop Branches</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                Chennai, Coimbatore, Madurai, Bengaluru &amp; Salem locations.
              </p>
            </div>
            <div className="rounded-2xl border border-pink-200/80 bg-white/75 p-4 backdrop-blur-md shadow-sm">
              <BarChart3 className="h-5 w-5 text-rose-600 mb-2.5" />
              <h3 className="text-sm font-bold text-slate-900">Task Productivity</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                Measured by completed tasks &amp; daily reports, not login hours.
              </p>
            </div>
            <div className="rounded-2xl border border-pink-200/80 bg-white/75 p-4 backdrop-blur-md shadow-sm">
              <FileCheck2 className="h-5 w-5 text-fuchsia-600 mb-2.5" />
              <h3 className="text-sm font-bold text-slate-900">6 Auto-PDFs</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                Corporate PDF &amp; Excel reports generated from MongoDB.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-500 border-t border-pink-200/70 pt-5">
          <span>© {new Date().getFullYear()} NexaShift HRMS</span>
          <span>MD • Shop Admin • Employee</span>
        </div>
      </div>

      {/* Right login card panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-7 flex justify-center lg:hidden">
            <NexaShiftLogo variant="dark" />
          </div>

          <div className="card rounded-3xl p-8 sm:p-9">
            {/* Separate Admin / MD vs Employee Portal Switcher */}
            <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-pink-200/80 bg-pink-50/70 p-1.5">
              <button
                type="button"
                onClick={() => switchPortal('admin')}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all duration-200 ${
                  isAdminPortal
                    ? 'bg-gradient-to-r from-rose-700 via-pink-600 to-fuchsia-700 text-white shadow-[0_6px_18px_-3px_rgba(190,24,93,0.6)]'
                    : 'text-slate-600 hover:text-rose-900 hover:bg-white/60'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin / MD Login
              </button>
              <button
                type="button"
                onClick={() => switchPortal('employee')}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all duration-200 ${
                  !isAdminPortal
                    ? 'bg-gradient-to-r from-rose-700 via-pink-600 to-fuchsia-700 text-white shadow-[0_6px_18px_-3px_rgba(190,24,93,0.6)]'
                    : 'text-slate-600 hover:text-rose-900 hover:bg-white/60'
                }`}
              >
                <UserCheck className="h-4 w-4" />
                Employee Login
              </button>
            </div>

            <div className="mb-5">
              <span className="inline-block rounded-full bg-pink-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-800">
                {isAdminPortal ? 'Management Portal' : 'Staff Self-Service Portal'}
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900">
                {isAdminPortal ? 'Admin / MD Sign In' : 'Employee Sign In'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {isAdminPortal
                  ? 'Sign in as Managing Director (Brandarun) or Shop Admin (Arun).'
                  : 'Sign in with your personal employee username or email.'}
              </p>
            </div>

            {error && (
              <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label-text" htmlFor="identifier">
                  {isAdminPortal ? 'Admin / MD Username or Gmail' : 'Employee Username or Email'}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      isAdminPortal ? 'e.g. brandarun@gmail.com or Arun' : 'e.g. kumar or priya.dharshini'
                    }
                    className="input-field pl-10"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label-text" htmlFor="password">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-field pl-10 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3 mt-1">
                {submitting
                  ? 'Signing in...'
                  : isAdminPortal
                  ? 'Sign In to Admin / MD Portal'
                  : 'Sign In to Employee Portal'}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            {/* Quick-Fill Presets for Active Portal */}
            <div className="mt-6 border-t border-pink-100 pt-5">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {isAdminPortal ? 'Quick Fill Admin / MD Accounts' : 'Quick Fill Employee Accounts'}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {presets.map((preset) => (
                  <button
                    key={preset.identifier}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="group rounded-xl border border-pink-200/80 bg-pink-50/50 px-3 py-2 text-left transition hover:border-rose-400 hover:bg-pink-100/70"
                  >
                    <div className="text-[11px] font-bold text-slate-800 group-hover:text-rose-900 truncate">
                      {preset.label}
                    </div>
                    <div className="text-[10px] font-medium text-rose-600">{preset.badge}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
