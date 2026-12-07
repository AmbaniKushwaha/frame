import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  CarouselStackIcon,
  CloseIcon,
  GridIcon,
  PhotoIcon,
  PlusIcon,
  ReelsIcon,
  SettingsGearIcon,
} from '../components/Icons';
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
  const [activeTab, setActiveTab] = useState('all');
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setActivePost(null);
    setActiveTab('all');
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

  const filteredPosts = useMemo(() => {
    if (activeTab === 'reels') return posts.filter((p) => Boolean(p.isVideo && p.video));
    if (activeTab === 'photos') return posts.filter((p) => !p.isVideo);
    return posts;
  }, [posts, activeTab]);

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
      <div className="max-w-[680px] mx-auto rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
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

  const followersCount = profile.followersCount ?? followersList.length;
  const followingCount = profile.followingCount ?? followingList.length;

  return (
    <div className="max-w-[680px] mx-auto">
      {/* Top Profile Header Bar */}
      <div className="flex items-center justify-between px-1 pb-4">
        <div className="w-9 h-9 flex items-center justify-start">
          {isOwnProfile ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-expanded={menuOpen}
                className="w-9 h-9 rounded-full grid place-items-center text-[var(--ink)] hover:bg-[var(--surface-soft)] transition-colors"
              >
                <SettingsGearIcon className="w-[22px] h-[22px]" />
              </button>
              {menuOpen && (
                <div className="absolute left-0 mt-1.5 w-44 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl py-1.5 z-20 text-sm">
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
          ) : (
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="w-9 h-9 rounded-full grid place-items-center text-[var(--ink)] hover:bg-[var(--surface-soft)] transition-colors text-lg"
            >
              &larr;
            </button>
          )}
        </div>

        <h1 className="font-display font-bold text-[16px] sm:text-[17px] tracking-tight truncate px-2">
          {profile.username}
        </h1>

        <div className="w-9 h-9 flex items-center justify-end">
          {isOwnProfile && (
            <Link
              to="/posts/new"
              aria-label="Create post"
              title="Create post"
              className="w-9 h-9 rounded-full grid place-items-center text-[var(--ink)] hover:bg-[var(--surface-soft)] transition-colors"
            >
              <PlusIcon className="w-[22px] h-[22px]" />
            </Link>
          )}
        </div>
      </div>

      {/* Avatar + Stats Row */}
      <section className="px-1 space-y-3.5">
        <div className="flex items-center gap-6 sm:gap-9">
          <img
            src={resolveMediaUrl(profile.avatar) || '/images/default-avatar.svg'}
            alt={profile.name}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-2 border-[var(--line)] bg-[var(--surface-soft)] shrink-0"
          />

          <div className="flex-1 min-w-0">
            <div className="text-[14px] font-semibold text-[var(--ink)] truncate mb-2">
              {profile.username}
            </div>
            <div className="grid grid-cols-3 gap-2 max-w-[300px]">
              <div className="text-left">
                <div className="font-bold text-[16px] sm:text-[17px] leading-tight">
                  {posts.length}
                </div>
                <div className="text-xs text-[var(--muted)] whitespace-nowrap">
                  {posts.length === 1 ? 'post' : 'posts'}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalMode('followers')}
                className="text-left group"
              >
                <div className="font-bold text-[16px] sm:text-[17px] leading-tight group-hover:underline">
                  {followersCount}
                </div>
                <div className="text-xs text-[var(--muted)] whitespace-nowrap">
                  {followersCount === 1 ? 'follower' : 'followers'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setModalMode('following')}
                className="text-left group"
              >
                <div className="font-bold text-[16px] sm:text-[17px] leading-tight group-hover:underline">
                  {followingCount}
                </div>
                <div className="text-xs text-[var(--muted)] whitespace-nowrap">
                  following
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Name, Bio & Handle */}
        <div className="space-y-1">
          <div className="font-semibold text-[14px] leading-snug">{profile.name}</div>
          {profile.bio && (
            <p className="text-[13.5px] leading-relaxed text-[var(--ink)] whitespace-pre-line break-words">
              {profile.bio}
            </p>
          )}
          <div className="text-[13px] font-medium text-[var(--muted)]">@{profile.username}</div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {isOwnProfile ? (
            <>
              <Link
                to="/profile/edit"
                className="py-2 px-3 rounded-[10px] bg-[var(--surface-soft)] border border-[var(--line)] text-[13px] font-semibold text-center text-[var(--ink)] hover:opacity-90 transition-opacity"
              >
                Edit Profile
              </Link>
              <Link
                to="/posts/new"
                className="py-2 px-3 rounded-[10px] bg-[var(--surface-soft)] border border-[var(--line)] text-[13px] font-semibold text-center text-[var(--ink)] hover:opacity-90 transition-opacity"
              >
                Share Post
              </Link>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleToggleFollow}
                disabled={followBusy}
                className={`py-2 px-3 rounded-[10px] text-[13px] font-semibold transition-colors disabled:opacity-60 ${
                  isFollowing
                    ? 'bg-[var(--surface-soft)] border border-[var(--line)] text-[var(--ink)] hover:border-red-400/50'
                    : 'bg-[var(--lime)] text-[#191a16] hover:opacity-95'
                }`}
              >
                {isFollowing ? 'Following' : 'Follow'}
              </button>
              <button
                type="button"
                onClick={handleMessageUser}
                className="py-2 px-3 rounded-[10px] bg-[var(--surface-soft)] border border-[var(--line)] text-[13px] font-semibold text-[var(--ink)] hover:opacity-90 transition-opacity"
              >
                Message
              </button>
            </>
          )}
        </div>
      </section>

      {/* Content Tabs */}
      <div className="mt-6 border-t border-[var(--line)] grid grid-cols-3">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          aria-label="All posts"
          aria-pressed={activeTab === 'all'}
          className={`h-11 grid place-items-center border-b-2 transition-colors ${
            activeTab === 'all'
              ? 'border-[var(--ink)] text-[var(--ink)]'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <GridIcon className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reels')}
          aria-label="Reels"
          aria-pressed={activeTab === 'reels'}
          className={`h-11 grid place-items-center border-b-2 transition-colors ${
            activeTab === 'reels'
              ? 'border-[var(--ink)] text-[var(--ink)]'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <ReelsIcon className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('photos')}
          aria-label="Photos"
          aria-pressed={activeTab === 'photos'}
          className={`h-11 grid place-items-center border-b-2 transition-colors ${
            activeTab === 'photos'
              ? 'border-[var(--ink)] text-[var(--ink)]'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <PhotoIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Media Grid */}
      {filteredPosts.length === 0 ? (
        <div className="py-12 px-4 text-center text-sm text-[var(--muted)]">
          {activeTab === 'reels'
            ? 'No Reels shared yet.'
            : activeTab === 'photos'
              ? 'No photos shared yet.'
              : 'No posts shared yet.'}
        </div>
      ) : (
        <section className="grid grid-cols-3 gap-0.5 sm:gap-1 pt-0.5">
          {filteredPosts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => setActivePost(post)}
              className="group relative aspect-[4/5] overflow-hidden bg-black text-left"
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
                  <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/60 text-white grid place-items-center">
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
                    <span className="absolute top-2 right-2 text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
                      <CarouselStackIcon className="w-4 h-4" />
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
