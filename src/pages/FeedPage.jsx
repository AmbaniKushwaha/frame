import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/PostCard';

export default function FeedPage() {
  const { user, loading: authLoading, authError, refreshAuth } = useAuth();
  const [posts, setPosts] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    setError('');
    apiRequest('/api/feed')
      .then((data) => {
        if (!active) return;
        setPosts(data.posts || []);
        setPeople(data.people || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load feed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (authLoading) {
    return (
      <div className="max-w-[560px] mx-auto rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
        Loading feed...
      </div>
    );
  }

  if (authError && !user) {
    return (
      <div className="max-w-[560px] mx-auto rounded-[18px] border border-red-500/40 bg-red-500/10 p-6 text-center space-y-3">
        <p className="text-sm text-red-300">{authError}</p>
        <button
          type="button"
          onClick={() => refreshAuth()}
          className="px-4 py-2 rounded-xl bg-[var(--lime)] text-[#191a16] text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/register" replace />;
  }

  const handleAuthorFollowChange = (username, following) => {
    setPosts((prev) =>
      prev.map((item) =>
        item.author?.username === username ? { ...item, isFollowingAuthor: following } : item
      )
    );
  };

  const handleDeleted = (postId) => {
    setPosts((prev) => prev.filter((item) => item.id !== postId));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,560px)_280px] gap-7 items-start justify-center">
      <div className="space-y-5">
        {loading ? (
          <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
            Loading feed...
          </div>
        ) : error ? (
          <div className="rounded-[18px] border border-red-500/40 bg-red-500/10 p-6 text-center text-sm text-red-300">
            {error}
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-3">
            <h2 className="font-display font-bold text-lg">No posts yet</h2>
            <p className="text-sm text-[var(--muted)]">Share your first photo or Reel to start the feed.</p>
            <Link
              to="/posts/new"
              className="inline-block px-5 py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] font-semibold text-sm"
            >
              Create post
            </Link>
          </div>
        ) : (
          posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onAuthorFollowChange={handleAuthorFollowChange}
              onDeleted={handleDeleted}
            />
          ))
        )}
      </div>

      <aside className="hidden lg:block space-y-4 sticky top-6">
        {user && (
          <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4">
            <div className="flex items-center gap-3">
              <Link to={`/users/${encodeURIComponent(user.username)}`}>
                <img
                  src={resolveMediaUrl(user.avatar) || '/images/default-avatar.svg'}
                  alt={user.name}
                  className="w-11 h-11 rounded-full object-cover border border-[var(--line)]"
                />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/users/${encodeURIComponent(user.username)}`}
                  className="font-semibold text-sm hover:underline block truncate"
                >
                  {user.name}
                </Link>
                <p className="text-xs text-[var(--muted)] truncate">@{user.username}</p>
              </div>
            </div>
            <Link
              to="/posts/new"
              className="mt-4 block w-full text-center py-2 rounded-xl bg-[var(--lime)] text-[#191a16] font-semibold text-sm hover:opacity-95"
            >
              New post or Reel
            </Link>
          </div>
        )}

        {people.length > 0 && (
          <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4">
            <h2 className="font-semibold text-xs uppercase tracking-wider text-[var(--muted)] mb-3">
              People on Frame
            </h2>
            <div className="space-y-3">
              {people.map((person) => (
                <Link
                  key={person._id || person.id || person.username}
                  to={`/users/${encodeURIComponent(person.username)}`}
                  className="flex items-center gap-2.5 group"
                >
                  <img
                    src={resolveMediaUrl(person.avatar) || '/images/default-avatar.svg'}
                    alt={person.name}
                    className="w-9 h-9 rounded-full object-cover border border-[var(--line)]"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold group-hover:underline truncate">
                      {person.name}
                    </div>
                    <div className="text-xs text-[var(--muted)] truncate">@{person.username}</div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
