import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Brain,
  Mail,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api';
import { evaluatePasswordRules } from './RegisterPage';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [step, setStep] = useState<'request' | 'reset'>(initialToken ? 'reset' : 'request');
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState(initialToken);
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const pwRules = useMemo(() => evaluatePasswordRules(newPassword), [newPassword]);
  const passedAll = Object.values(pwRules).every(Boolean);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_RE.test(cleanEmail)) {
      setError('Please enter a valid registered email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.forgotPassword(cleanEmail);
      setInfoMsg(res.message);
      if (res.previewResetToken) {
        setPreviewToken(res.previewResetToken);
        setResetToken(res.previewResetToken);
      }
      setStep('reset');
    } catch (err: any) {
      setError(err.message || 'Unable to process password reset request.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    const cleanToken = resetToken.trim();
    if (!cleanToken) {
      setError('Please enter the password reset token.');
      return;
    }
    if (!passedAll) {
      setError('New password must be 8+ characters with uppercase, lowercase, and a number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.verifyResetToken(cleanToken);
      const res = await api.resetPassword({ token: cleanToken, newPassword });
      navigate('/login', {
        replace: true,
        state: {
          registeredEmail: email.trim().toLowerCase() || undefined,
          successMessage: res.message || 'Password reset successfully! Please sign in.',
        },
      });
    } catch (err: any) {
      setError(err.message || 'Failed to reset password. Check your token and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/60 sm:p-8 animate-fade-up">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#2563EB] text-white shadow-md">
            <Brain className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#1E293B]">
            {step === 'request' ? 'Reset Your Password' : 'Enter Verification Token'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {step === 'request'
              ? 'Enter your registered email address to receive a password reset token.'
              : 'Verify your token and choose a strong new password.'}
          </p>
        </div>

        {infoMsg && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#0F766E]/30 bg-[#D1FAE5]/60 p-3.5 text-xs font-semibold text-[#0F766E]"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{infoMsg}</span>
          </div>
        )}

        {previewToken && step === 'reset' && (
          <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-700">
            <p className="font-bold text-[#2563EB]">Verification Token Issued (15 min expiry)</p>
            <p className="mt-1 break-all font-mono text-[11px] text-slate-600">{previewToken}</p>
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

        {step === 'request' ? (
          <form onSubmit={handleRequestReset} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="fp-email" className="block text-xs font-bold text-slate-700">
                Registered Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="fp-email"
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

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-bold text-white shadow-md shadow-[#0F766E]/20 transition hover:bg-[#0D655E] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending Reset Token...
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Request Password Reset
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep('reset');
              }}
              className="w-full text-center text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Already have a reset token? Enter it here
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="fp-token" className="block text-xs font-bold text-slate-700">
                Reset Token
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="fp-token"
                  type="text"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste verification token"
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-3.5 font-mono text-xs font-medium text-[#1E293B] outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="fp-new-pw" className="block text-xs font-bold text-slate-700">
                New Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="fp-new-pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8+ chars, upper, lower & number"
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-11 text-sm font-medium text-[#1E293B] outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="fp-confirm-pw" className="block text-xs font-bold text-slate-700">
                Confirm New Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="fp-confirm-pw"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-3.5 text-sm font-medium text-[#1E293B] outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-2 focus:ring-[#0F766E]/20 disabled:opacity-60"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-bold text-white shadow-md shadow-[#2563EB]/20 transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Resetting Password...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Verify Token &amp; Update Password
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep('request');
              }}
              className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-700 hover:underline"
            >
              Request a different reset token
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-600">
          <Link to="/login" className="inline-flex items-center gap-1 font-bold text-[#0F766E] hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
