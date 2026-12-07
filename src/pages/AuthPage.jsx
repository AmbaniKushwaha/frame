import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ mode }) {
  const { user, loading, authError, googleClientId, refreshAuth, showNotice } = useAuth();
  const { token } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [warningMessage, setWarningMessage] = useState('');
  const [resetValid, setResetValid] = useState(mode === 'reset' ? null : true);
  const [googleError, setGoogleError] = useState('');
  const googleSlotRef = useRef(null);

  useEffect(() => {
    setError('');
    setSuccessMessage('');
    setWarningMessage('');
  }, [mode, token]);

  useEffect(() => {
    if (mode !== 'reset' || !token) return undefined;
    let active = true;
    setResetValid(null);
    apiRequest(`/api/auth/reset-password/${encodeURIComponent(token)}`)
      .then(() => {
        if (active) setResetValid(true);
      })
      .catch((err) => {
        if (active) {
          setResetValid(false);
          setError(err.message || 'This reset link is invalid or has expired.');
        }
      });
    return () => {
      active = false;
    };
  }, [mode, token]);

  useEffect(() => {
    if ((mode !== 'login' && mode !== 'register') || !googleClientId || !googleSlotRef.current) {
      return undefined;
    }

    let cancelled = false;

    const handleCredential = async (response) => {
      if (!response?.credential) return;
      setGoogleError('');
      try {
        const res = await apiRequest('/api/auth/google', {
          method: 'POST',
          body: { credential: response.credential },
        });
        await refreshAuth();
        showNotice('success', res.message || 'Signed in with Google.');
        navigate(res.redirectUrl || '/', { replace: true });
      } catch (err) {
        setGoogleError(err.message || 'Could not sign in with Google.');
      }
    };

    const renderButton = () => {
      if (cancelled || !window.google?.accounts?.id || !googleSlotRef.current) return;
      googleSlotRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: handleCredential,
      });
      window.google.accounts.id.renderButton(googleSlotRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: mode === 'register' ? 'signup_with' : 'continue_with',
      });
    };

    if (window.google?.accounts?.id) {
      renderButton();
      return () => {
        cancelled = true;
      };
    }

    const scriptId = 'google-identity-services-sdk';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const onLoad = () => renderButton();
    script.addEventListener('load', onLoad);
    return () => {
      cancelled = true;
      script.removeEventListener('load', onLoad);
    };
  }, [mode, googleClientId, refreshAuth, navigate, showNotice]);

  if (!loading && user && (mode === 'login' || mode === 'register')) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    setSuccessMessage('');
    setWarningMessage('');
    setSubmitting(true);

    try {
      if (mode === 'register') {
        const res = await apiRequest('/api/auth/register', {
          method: 'POST',
          body: {
            name: form.name,
            username: form.username,
            email: form.email,
            password: form.password,
          },
        });
        await refreshAuth();
        showNotice('success', res.message || 'Account created.');
        navigate('/', { replace: true });
      } else if (mode === 'login') {
        const res = await apiRequest('/api/auth/login', {
          method: 'POST',
          body: { email: form.email, password: form.password },
        });
        await refreshAuth();
        showNotice('success', res.message || 'Welcome back.');
        navigate('/', { replace: true });
      } else if (mode === 'forgot') {
        const res = await apiRequest('/api/auth/forgot-password', {
          method: 'POST',
          body: { email: form.email },
        });
        setSuccessMessage(res.message);
      } else if (mode === 'reset') {
        const res = await apiRequest(`/api/auth/reset-password/${encodeURIComponent(token)}`, {
          method: 'POST',
          body: { password: form.password, confirmPassword: form.confirmPassword },
        });
        showNotice('success', res.message || 'Password updated. Please sign in.');
        navigate('/login', { replace: true });
      }
    } catch (err) {
      if (mode === 'forgot' && err.status === 503) {
        setWarningMessage(err.message);
      } else {
        setError(err.message || 'Something went wrong.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const titles = {
    register: { heading: 'Create your account', sub: 'Join Frame to share photos, Reels, and stories.' },
    login: { heading: 'Welcome back', sub: 'Sign in to continue to your Frame feed.' },
    forgot: { heading: 'Reset your password', sub: 'Enter your email and we will send a reset link.' },
    reset: { heading: 'Choose a new password', sub: 'Set a strong password with at least 8 characters.' },
  }[mode];

  return (
    <div className="min-h-[82vh] flex items-center justify-center">
      <div className="w-full max-w-[420px] rounded-[22px] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-7 shadow-[var(--shadow)]">
        <div className="flex items-center gap-2.5 mb-5">
          <span className="w-[34px] h-[34px] rounded-[11px] bg-[var(--lime)] text-[#191a16] font-display font-extrabold text-[21px] tracking-[-2px] grid place-items-center">
            fr
          </span>
          <span className="font-display font-extrabold text-2xl tracking-[-1px]">Frame</span>
        </div>

        <h1 className="font-display font-bold text-2xl tracking-tight">{titles.heading}</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">{titles.sub}</p>

        {(error || authError) && (
          <div className="mt-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400">
            {error || authError}
          </div>
        )}
        {warningMessage && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-sm text-amber-300">
            {warningMessage}
          </div>
        )}
        {successMessage && (
          <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
            {successMessage}
          </div>
        )}

        {mode === 'reset' && resetValid === false ? (
          <div className="mt-5">
            <Link
              to="/forgot-password"
              className="inline-block w-full text-center py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] font-semibold text-sm"
            >
              Request a new reset link
            </Link>
          </div>
        ) : mode === 'reset' && resetValid === null ? (
          <p className="mt-5 text-sm text-[var(--muted)]">Checking reset link...</p>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Full name</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Alex Morgan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                    placeholder="alexmorgan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
                  />
                </div>
              </>
            )}

            {(mode === 'register' || mode === 'login' || mode === 'forgot') && (
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
                />
              </div>
            )}

            {(mode === 'register' || mode === 'login' || mode === 'reset') && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[var(--muted)]">
                    {mode === 'reset' ? 'New password' : 'Password'}
                  </label>
                  {mode === 'login' && (
                    <Link to="/forgot-password" className="text-xs text-[var(--muted)] hover:text-[var(--ink)] underline">
                      Forgot password?
                    </Link>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
                />
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Confirm password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.confirmPassword}
                  onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] font-semibold text-sm hover:opacity-95 transition-opacity disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'register'
                  ? 'Create account'
                  : mode === 'login'
                    ? 'Sign in'
                    : mode === 'forgot'
                      ? 'Send reset link'
                      : 'Update password'}
            </button>
          </form>
        )}

        {(mode === 'login' || mode === 'register') && googleClientId && (
          <>
            <div className="flex items-center gap-3 my-5 text-[11px] uppercase tracking-wider text-[var(--muted)]">
              <span className="flex-1 h-px bg-[var(--line)]" />
              <span>or</span>
              <span className="flex-1 h-px bg-[var(--line)]" />
            </div>
            <div className="flex flex-col items-center gap-2">
              <div ref={googleSlotRef} className="min-h-[40px] flex justify-center" />
              {googleError && <p className="text-xs text-red-400 text-center">{googleError}</p>}
            </div>
          </>
        )}

        <p className="mt-5 text-center text-sm text-[var(--muted)]">
          {mode === 'register' ? (
            <>
              Already have an account?{' '}
              <Link to="/login" className="text-[var(--ink)] font-semibold hover:underline">
                Sign in
              </Link>
            </>
          ) : mode === 'login' ? (
            <>
              New to Frame?{' '}
              <Link to="/register" className="text-[var(--ink)] font-semibold hover:underline">
                Create account
              </Link>
            </>
          ) : (
            <Link to="/login" className="text-[var(--ink)] font-semibold hover:underline">
              Back to sign in
            </Link>
          )}
        </p>
      </div>
    </div>
  );
}
