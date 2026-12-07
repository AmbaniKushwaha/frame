import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import PostCard from '../components/PostCard';

export default function PostDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest(`/api/posts/${id}`)
      .then((data) => {
        if (active) setPost(data.post);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Post not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div className="max-w-[560px] mx-auto space-y-4">
      <Link to="/" className="inline-flex items-center text-sm text-[var(--muted)] hover:text-[var(--ink)]">
        &larr; Back to feed
      </Link>

      {loading ? (
        <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
          Loading post...
        </div>
      ) : error || !post ? (
        <div className="rounded-[18px] border border-red-500/40 bg-red-500/10 p-6 text-center text-sm text-red-300">
          {error || 'Post not found.'}
        </div>
      ) : (
        <PostCard
          post={post}
          onDeleted={() => navigate('/', { replace: true })}
        />
      )}
    </div>
  );
}
