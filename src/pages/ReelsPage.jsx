import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import PostCard from '../components/PostCard';

export default function ReelsPage() {
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest('/api/reels')
      .then((data) => {
        if (active) setReels(data.reels || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load Reels.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAuthorFollowChange = (username, following) => {
    setReels((prev) =>
      prev.map((item) =>
        item.author?.username === username ? { ...item, isFollowingAuthor: following } : item
      )
    );
  };

  const handleDeleted = (postId) => {
    setReels((prev) => prev.filter((item) => item.id !== postId));
  };

  return (
    <div className="max-w-[520px] mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-bold text-xl">Reels</h1>
          <p className="text-xs text-[var(--muted)]">Short videos from creators on Frame</p>
        </div>
        <Link
          to="/posts/new?mode=video"
          className="px-3.5 py-2 rounded-xl bg-[var(--lime)] text-[#191a16] text-xs font-bold"
        >
          Upload Reel
        </Link>
      </div>

      {loading ? (
        <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          Loading Reels...
        </div>
      ) : error ? (
        <div className="rounded-[18px] border border-red-500/40 bg-red-500/10 p-6 text-center text-sm text-red-300">
          {error}
        </div>
      ) : reels.length === 0 ? (
        <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-3">
          <h2 className="font-display font-bold text-lg">No Reels yet</h2>
          <p className="text-sm text-[var(--muted)]">Upload a short vertical or horizontal video up to 90 seconds.</p>
          <Link
            to="/posts/new?mode=video"
            className="inline-block px-5 py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] font-semibold text-sm"
          >
            Create Reel
          </Link>
        </div>
      ) : (
        reels.map((reel) => (
          <PostCard
            key={reel.id}
            post={reel}
            isReel
            onAuthorFollowChange={handleAuthorFollowChange}
            onDeleted={handleDeleted}
          />
        ))
      )}
    </div>
  );
}
