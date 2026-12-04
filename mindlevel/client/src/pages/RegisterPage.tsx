import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Brain,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Check,
  X,
} from 'lucide-react';
import { api } from '../api';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function evaluatePasswordRules(password: string) {
  return {
    minLength: password.length >= 8,
    hasUpper: /[A-Z]/.test(password),
    hasLower: /[a-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
  };
}

export function RegisterPage() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [trainingGoal, setTrainingGoal] = useState('Balanced Cognitive Enhancement');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const pwRules = useMemo(() => evaluatePasswordRules(password), [password]);
  const passedCount = Object.values(pwRules).filter(Boolean).length;
  const strengthLabel =
    passedCount <= 1 ? 'Weak' : passedCount === 2 ? 'Fair' : passedCount === 3 ? 'Good' : 'Strong';
  const strengthColor =
    passedCount <= 1
      ? 'bg-rose-500'
      : passedCount === 2
      ? 'bg-amber-500'
      : passedCount === 3
      ? 'bg-[#2563EB]'
      : 'bg-[#0F766E]';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setError('Full name is required (at least 2 characters).');
      return;
    }
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (passedCount < 4) {
      setError('Password must be 8+ characters and include uppercase, lowercase, and a number.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.register({
        fullName: cleanName,
        email: cleanEmail,
        password,
        trainingGoal,
      });
      setSuccessMsg('Account created successfully! Redirecting to Sign In...');
      navigate('/login', {
        replace: true,
        state: {
          registeredEmail: cleanEmail,
          successMessage: 'Registration complete! Sign in with your email and password to begin training.',
        },
      });
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please review your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/60 sm:p-8 animate-fade-up">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#2563EB] text-white shadow-md">
            <Brain className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#1E293B]">Create Your MINDLEVEL Account</h1>
          <p className="mt-1 text-sm text-slate-500">
            Save your 30-level progress, cognitive load calibration, and telemetry reports
          </p>
        </div>

        {successMsg && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#0F766E]/30 bg-[#D1FAE5]/60 p-3.5 text-xs font-semibold text-[#0F766E]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-fullname" className="block text-xs font-bold text-slate-700">
              Full Name
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-fullname"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Rahul Chaurasiya"
                disabled={loading}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-3.5 text-sm font-medium text-[#1E293B] outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-bold text-slate-700">
              Email Address
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={loading}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-3.5 text-sm font-medium text-[#1E293B] outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-goal" className="block text-xs font-bold text-slate-700">
              Primary Training Goal
            </label>
            <select
              id="reg-goal"
              value={trainingGoal}
              onChange={(e) => setTrainingGoal(e.target.value)}
              disabled={loading}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#1E293B] outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
            >
              <option>Balanced Cognitive Enhancement</option>
              <option>Logical &amp; Analytical Mastery</option>
              <option>Working Memory &amp; Recall</option>
              <option>Focus &amp; Decision Speed</option>
              <option>Exam &amp; Problem-Solving Readiness</option>
            </select>
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-bold text-slate-700">
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                disabled={loading}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-11 text-sm font-medium text-[#1E293B] outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {password.length > 0 && (
              <div className="mt-2.5 space-y-2 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-500">Password Strength</span>
                  <span className={passedCount === 4 ? 'text-[#0F766E]' : 'text-slate-700'}>{strengthLabel}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full transition-all duration-300 ${strengthColor}`}
                    style={{ width: `${(passedCount / 4) * 100}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-medium">
                  {[
                    { ok: pwRules.minLength, text: '8+ characters' },
                    { ok: pwRules.hasUpper, text: 'Uppercase letter' },
                    { ok: pwRules.hasLower, text: 'Lowercase letter' },
                    { ok: pwRules.hasNumber, text: 'At least 1 number' },
                  ].map((r) => (
                    <span
                      key={r.text}
                      className={`flex items-center gap-1 ${r.ok ? 'text-[#0F766E]' : 'text-slate-400'}`}
                    >
                      {r.ok ? <Check className="h-3 w-3 shrink-0" /> : <X className="h-3 w-3 shrink-0" />}
                      {r.text}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-bold text-slate-700">
              Confirm Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                disabled={loading}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-11 text-sm font-medium text-[#1E293B] outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((s) => !s)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {confirmPassword && password !== confirmPassword && (
              <p className="mt-1 text-[11px] font-semibold text-rose-600">Passwords do not match.</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-bold text-white shadow-md shadow-[#2563EB]/20 transition hover:bg-[#1D4ED8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating Account...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                Create Account
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-600">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-[#0F766E] hover:underline">
            Sign in to your account
          </Link>
        </div>
      </div>
    </div>
  );
}
