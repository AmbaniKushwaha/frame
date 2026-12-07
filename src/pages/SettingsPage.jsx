import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { applyThemePreference, useAuth } from '../context/AuthContext';

const THEME_OPTIONS = [
  { value: 'dark', label: 'Dark', desc: 'Crisp dark canvas (default)' },
  { value: 'light', label: 'Light', desc: 'Warm paper light canvas' },
  { value: 'system', label: 'System', desc: 'Follows your device theme' },
];

export default function SettingsPage() {
  const { user, updateUser, logout, showNotice } = useAuth();
  const navigate = useNavigate();

  const [theme, setTheme] = useState(user?.theme || 'dark');
  const [themeBusy, setThemeBusy] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');

  const handleThemeChange = async (nextTheme) => {
    if (themeBusy) return;
    setTheme(nextTheme);
    applyThemePreference(nextTheme);
    setThemeBusy(true);
    try {
      const res = await apiRequest('/api/settings/theme', {
        method: 'POST',
        body: { theme: nextTheme },
      });
      updateUser((prev) => (prev ? { ...prev, theme: res.theme } : prev));
      showNotice('success', res.message || 'Theme updated.');
    } catch (err) {
      showNotice('error', err.message || 'Could not save theme.');
    } finally {
      setThemeBusy(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (pwdBusy) return;
    setPwdError('');
    setPwdSuccess('');
    setPwdBusy(true);
    try {
      const res = await apiRequest('/api/settings/password', {
        method: 'POST',
        body: passwords,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPwdSuccess(res.message || 'Password updated.');
    } catch (err) {
      setPwdError(err.message || 'Could not update password.');
    } finally {
      setPwdBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      showNotice('error', err.message || 'Could not log out.');
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <h1 className="font-display font-bold text-2xl">Settings</h1>

      {/* Appearance */}
      <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow)]">
        <h2 className="font-display font-bold text-base">Appearance</h2>
        <p className="text-xs text-[var(--muted)] mt-0.5 mb-4">Choose how Frame looks across your devices.</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {THEME_OPTIONS.map((option) => {
            const active = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleThemeChange(option.value)}
                className={`text-left p-3.5 rounded-xl border transition-colors ${
                  active
                    ? 'border-[var(--lime)] bg-[var(--lime)]/10'
                    : 'border-[var(--line)] bg-[var(--surface-soft)]/60 hover:bg-[var(--surface-soft)]'
                }`}
              >
                <div className="font-semibold text-sm">{option.label}</div>
                <div className="text-[11px] text-[var(--muted)] mt-0.5">{option.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Security / Change Password */}
      <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow)]">
        <h2 className="font-display font-bold text-base">Change password</h2>
        <p className="text-xs text-[var(--muted)] mt-0.5 mb-4">
          Enter your current password to set a new one. We email a security confirmation when your password changes.
        </p>

        {pwdError && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400">
            {pwdError}
          </div>
        )}
        {pwdSuccess && (
          <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-300">
            {pwdSuccess}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Current password</label>
            <input
              type="password"
              required
              value={passwords.currentPassword}
              onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1">New password</label>
            <input
              type="password"
              required
              minLength={8}
              value={passwords.newPassword}
              onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Confirm new password</label>
            <input
              type="password"
              required
              minLength={8}
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
            />
          </div>
          <button
            type="submit"
            disabled={pwdBusy}
            className="px-5 py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] font-semibold text-sm hover:opacity-95 disabled:opacity-60"
          >
            {pwdBusy ? 'Updating...' : 'Update password'}
          </button>
        </form>
      </section>

      {/* Account Session */}
      <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow)] flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base">Session</h2>
          <p className="text-xs text-[var(--muted)] mt-0.5">Signed in as @{user?.username}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="px-4 py-2 rounded-xl border border-red-500/40 text-red-400 text-sm font-semibold hover:bg-red-500/10"
        >
          Log out
        </button>
      </section>
    </div>
  );
}
