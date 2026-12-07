import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { CloseIcon, ReelsIcon, SettingsGearIcon } from '../components/Icons';
import PostCard from '../components/PostCard';
import UserListModal from '../components/UserListModal';

export default function ProfilePage() {
  const { username } = useParams();
  const navigate = useNavigate();
  const { logout, showNotice } = useAuth();

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [followersList, setFollowersList] = useState([]);
  const [followingList, setFollowingList] = useState([]);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [followBusy, setFollowBusy] = useState(false);
  const [modalMode, setModalMode] = useState(null);
  const [activePost, setActivePost] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setActivePost(null);
    apiRequest(`/api/users/${encodeURIComponent(username)}`)
      .then((data) => {
        if (!active) return;
        setProfile(data.user);
        setPosts(data.posts || []);
        setFollowersList(data.followersList || []);
        setFollowingList(data.followingList || []);
        setIsOwnProfile(Boolean(data.isOwnProfile));
        setIsFollowing(Boolean(data.isFollowing));
      })
      .catch((err) => {
        if (active) setError(err.message || 'User not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [username]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handleToggleFollow = async () => {
    if (!profile || followBusy) return;
    setFollowBusy(true);
    try {
      const res = await apiRequest(`/api/users/${encodeURIComponent(profile.username)}/follow`, {
        method: 'POST',
      });
      setIsFollowing(Boolean(res.following));
      if (Array.isArray(res.followers)) {
        setFollowersList(res.followers);
      }
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              followersCount:
                typeof res.followersCount === 'number' ? res.followersCount : prev.followersCount,
            }
          : prev
      );
    } catch (err) {
      showNotice('error', err.message || 'Could not update follow.');
    } finally {
      setFollowBusy(false);
    }
  };

  const handleMessageUser = async () => {
    if (!profile) return;
    try {
      const res = await apiRequest(`/api/messages/with/${encodeURIComponent(profile.username)}`, {
        method: 'POST',
      });
      navigate(res.url || `/messages/${res.conversationId}`);
    } catch (err) {
      showNotice('error', err.message || 'Could not open messages.');
    }
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      showNotice('error', err.message || 'Could not log out.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
        Loading profile...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="max-w-xl mx-auto rounded-[18px] border border-red-500/40 bg-red-500/10 p-6 text-center text-sm text-red-300">
        {error || 'User not found.'}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-7 shadow-[var(--shadow)]">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <img
            src={resolveMediaUrl(profile.avatar) || '/images/default-avatar.svg'}
            alt={profile.name}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border border-[var(--line)] shrink-0"
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display font-bold text-xl sm:text-2xl truncate">{profile.name}</h1>
                <p className="text-sm text-[var(--muted)]">@{profile.username}</p>
              </div>

              {isOwnProfile && (
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    aria-label="Account menu"
                    className="w-9 h-9 rounded-full grid place-items-center border border-[var(--line)] text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]"
                  >
                    <SettingsGearIcon className="w-4 h-4" />
                  </button>
                  {menuOpen && (
                    <div className="absolute right-0 mt-1.5 w-40 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl py-1.5 z-20 text-sm">
                      <Link
                        to="/settings"
                        onClick={() => setMenuOpen(false)}
                        className="block px-3.5 py-2 hover:bg-[var(--surface-soft)]"
                      >
                        Settings
                      </Link>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-3.5 py-2 text-red-400 hover:bg-red-500/10"
                      >
                        Log out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {profile.bio && (
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink)] whitespace-pre-line break-words">
                {profile.bio}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
              <div>
                <span className="font-bold">{posts.length}</span>{' '}
                <span className="text-[var(--muted)]">{posts.length === 1 ? 'post' : 'posts'}</span>
              </div>
              <button
                type="button"
                onClick={() => setModalMode('followers')}
                className="hover:underline"
              >
                <span className="font-bold">{profile.followersCount ?? followersList.length}</span>{' '}
                <span className="text-[var(--muted)]">followers</span>
              </button>
              <button
                type="button"
                onClick={() => setModalMode('following')}
                className="hover:underline"
              >
                <span className="font-bold">{profile.followingCount ?? followingList.length}</span>{' '}
                <span className="text-[var(--muted)]">following</span>
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              {isOwnProfile ? (
                <>
                  <Link
                    to="/profile/edit"
                    className="px-4 py-2 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm font-semibold hover:opacity-90"
                  >
                    Edit profile
                  </Link>
                  <Link
                    to="/posts/new"
                    className="px-4 py-2 rounded-xl bg-[var(--lime)] text-[#191a16] text-sm font-semibold hover:opacity-95"
                  >
                    New post
                  </Link>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleToggleFollow}
                    disabled={followBusy}
                    className={`px-5 py-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60 ${
                      isFollowing
                        ? 'border border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink)] hover:border-red-400/50'
                        : 'bg-[var(--lime)] text-[#191a16] hover:opacity-95'
                    }`}
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={handleMessageUser}
                    className="px-5 py-2 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm font-semibold hover:opacity-90"
                  >
                    Message
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {posts.length === 0 ? (
        <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          No posts shared yet.
        </div>
      ) : (
        <section className="grid grid-cols-3 gap-1.5 sm:gap-3">
          {posts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => setActivePost(post)}
              className="group relative aspect-square rounded-lg sm:rounded-xl overflow-hidden border border-[var(--line)] bg-black text-left"
            >
              {post.isVideo && post.video ? (
                <>
                  <video
                    src={resolveMediaUrl(post.video)}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 text-white grid place-items-center">
                    <ReelsIcon className="w-3.5 h-3.5" />
                  </span>
                </>
              ) : (
                <>
                  <img
                    src={resolveMediaUrl(post.photos?.[0])}
                    alt={post.caption || 'Post'}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                    loading="lazy"
                  />
                  {post.photos?.length > 1 && (
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-semibold">
                      1/{post.photos.length}
                    </span>
                  )}
                </>
              )}
            </button>
          ))}
        </section>
      )}

      {activePost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActivePost(null);
          }}
        >
          <div className="w-full max-w-[560px] my-auto relative">
            <button
              type="button"
              onClick={() => setActivePost(null)}
              aria-label="Close post view"
              className="ml-auto mb-2 w-9 h-9 rounded-full bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] grid place-items-center shadow-lg"
            >
              <CloseIcon />
            </button>
            <PostCard
              post={activePost}
              showFollowButton={false}
              onDeleted={(deletedId) => {
                setPosts((prev) => prev.filter((item) => item.id !== deletedId));
                setActivePost(null);
              }}
            />
          </div>
        </div>
      )}

      <UserListModal
        open={modalMode === 'followers'}
        title="Followers"
        users={followersList}
        emptyText="No followers yet."
        onClose={() => setModalMode(null)}
      />

      <UserListModal
        open={modalMode === 'following'}
        title="Following"
        users={followingList}
        emptyText="Not following anyone yet."
        onClose={() => setModalMode(null)}
      />
    </div>
  );
}
