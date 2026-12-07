import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function ProfileEditPage() {
  const { user, refreshAuth, showNotice } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState('');
  const [avatarPreview, setAvatarPreview] = useState(
    resolveMediaUrl(user?.avatar) || '/images/default-avatar.svg'
  );
  const [avatarFile, setAvatarFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user?.username) return undefined;
    let active = true;
    apiRequest(`/api/users/${encodeURIComponent(user.username)}`)
      .then((data) => {
        if (!active) return;
        setName(data.user?.name || '');
        setBio(data.user?.bio || '');
        setAvatarPreview(resolveMediaUrl(data.user?.avatar) || '/images/default-avatar.svg');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.username]);

  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarPreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('bio', bio);
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }

      const res = await apiRequest('/api/profile/edit', {
        method: 'POST',
        body: formData,
      });
      await refreshAuth();
      showNotice('success', res.message || 'Profile updated.');
      navigate(`/users/${encodeURIComponent(user.username)}`, { replace: true });
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow)]">
        <div className="flex items-center justify-between mb-5">
          <h1 className="font-display font-bold text-xl">Edit profile</h1>
          <Link
            to={`/users/${encodeURIComponent(user?.username || '')}`}
            className="text-sm text-[var(--muted)] hover:text-[var(--ink)]"
          >
            Back
          </Link>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-sm text-[var(--muted)]">Loading profile...</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-4">
              <img
                src={avatarPreview}
                alt={name || 'Avatar'}
                className="w-16 h-16 rounded-full object-cover border border-[var(--line)]"
              />
              <label className="px-3.5 py-2 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-xs font-semibold cursor-pointer hover:opacity-90">
                Change avatar
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Full name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Bio</label>
              <textarea
                rows={3}
                maxLength={160}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell people a little about yourself..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm resize-none focus:outline-none focus:border-[var(--lime)]"
              />
              <div className="mt-1 text-right text-[11px] text-[var(--muted)]">{bio.length}/160</div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] font-semibold text-sm hover:opacity-95 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
