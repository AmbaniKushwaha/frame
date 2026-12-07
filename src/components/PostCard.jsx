import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, buildApiUrl, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import {
  BookmarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CommentIcon,
  DotsIcon,
  HeartIcon,
  SendPlaneIcon,
  VolumeIcon,
} from './Icons';
import UserListModal from './UserListModal';

export default function PostCard({
  post: initialPost,
  onAuthorFollowChange,
  onDeleted,
  showFollowButton = true,
  isReel = false,
}) {
  const { user, showNotice } = useAuth();
  const navigate = useNavigate();

  const [post, setPost] = useState(initialPost);
  const [slide, setSlide] = useState(0);
  const [muted, setMuted] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [likesModalOpen, setLikesModalOpen] = useState(false);
  const [likesLoading, setLikesLoading] = useState(false);
  const [likesUsers, setLikesUsers] = useState(initialPost.likedUsers || []);

  const videoRef = useRef(null);
  const menuRef = useRef(null);
  const touchStartX = useRef(null);

  useEffect(() => {
    setPost(initialPost);
    setLikesUsers(initialPost.likedUsers || []);
  }, [initialPost]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            videoEl.play().catch(() => {});
          } else {
            videoEl.pause();
          }
        });
      },
      { threshold: [0.25, 0.55] }
    );

    observer.observe(videoEl);
    return () => observer.disconnect();
  }, [post.id, post.isVideo]);

  const photos = post.photos || [];
  const isMultiPhoto = !post.isVideo && photos.length > 1;
  const activeSlide = Math.min(slide, Math.max(0, photos.length - 1));

  const firstLiker =
    post.likedUsers?.[0]?.name?.split(' ')[0] ||
    post.likedUsers?.[0]?.username ||
    (post.likesCount ? 'Someone' : '');
  const otherLikes = Math.max(0, (post.likesCount || 0) - 1);
  const likesSummary = !post.likesCount
    ? ''
    : post.likesCount === 1
      ? `Liked by ${firstLiker}`
      : `Liked by ${firstLiker} and ${otherLikes} ${otherLikes === 1 ? 'other' : 'others'}`;

  const handleToggleFollow = async () => {
    if (!post.author?.username || followBusy) return;
    setFollowBusy(true);
    try {
      const res = await apiRequest(`/api/users/${encodeURIComponent(post.author.username)}/follow`, {
        method: 'POST',
      });
      setPost((prev) => ({ ...prev, isFollowingAuthor: Boolean(res.following) }));
      if (onAuthorFollowChange) {
        onAuthorFollowChange(post.author.username, Boolean(res.following));
      }
    } catch (err) {
      showNotice('error', err.message || 'Could not update follow status.');
    } finally {
      setFollowBusy(false);
    }
  };

  const handleToggleLike = async () => {
    if (likeBusy) return;
    setLikeBusy(true);
    try {
      const res = await apiRequest(`/api/posts/${post.id}/like`, { method: 'POST' });
      setPost((prev) => ({
        ...prev,
        liked: Boolean(res.liked),
        likesCount: typeof res.likesCount === 'number' ? res.likesCount : prev.likesCount,
        likedUsers: Array.isArray(res.likedUsers) ? res.likedUsers : prev.likedUsers,
      }));
      if (Array.isArray(res.likedUsers)) {
        setLikesUsers(res.likedUsers);
      }
    } catch (err) {
      showNotice('error', err.message || 'Could not update like.');
    } finally {
      setLikeBusy(false);
    }
  };

  const handleOpenLikes = async () => {
    setLikesModalOpen(true);
    setLikesLoading(true);
    try {
      const res = await apiRequest(`/api/posts/${post.id}/likes`);
      setLikesUsers(res.likedUsers || []);
    } catch {
      // Keep fallback cached likedUsers
    } finally {
      setLikesLoading(false);
    }
  };

  const handleSubmitComment = async (event) => {
    event.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) {
      setCommentError('Please enter a comment.');
      return;
    }
    if (commentBusy) return;
    setCommentBusy(true);
    setCommentError('');
    try {
      const res = await apiRequest(`/api/posts/${post.id}/comments`, {
        method: 'POST',
        body: { text: trimmed },
      });
      if (res.comment) {
        setPost((prev) => ({
          ...prev,
          comments: [...(prev.comments || []), res.comment],
        }));
      }
      setCommentText('');
      setCommentsOpen(true);
    } catch (err) {
      setCommentError(err.message || 'Could not add comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await apiRequest(`/api/posts/${post.id}/comments/${commentId}`, { method: 'DELETE' });
      setPost((prev) => ({
        ...prev,
        comments: (prev.comments || []).filter((c) => c.id !== commentId),
      }));
    } catch (err) {
      showNotice('error', err.message || 'Could not delete comment.');
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/posts/${post.id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${post.isVideo ? 'Reel' : 'Post'} by @${post.author.username}`,
          url: shareUrl,
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showNotice('success', 'Link copied to clipboard.');
        return;
      }
      showNotice('success', shareUrl);
    } catch {
      // User cancelled share dialog
    }
  };

  const handleStartMessage = async () => {
    setMenuOpen(false);
    try {
      const res = await apiRequest(`/api/messages/with/${encodeURIComponent(post.author.username)}`, {
        method: 'POST',
      });
      navigate(res.url || `/messages/${res.conversationId}`);
    } catch (err) {
      showNotice('error', err.message || 'Could not open conversation.');
    }
  };

  const handleDeletePost = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      const res = await apiRequest(`/api/posts/${post.id}`, { method: 'DELETE' });
      showNotice('success', res.message || 'Post deleted.');
      setConfirmDelete(false);
      if (onDeleted) {
        onDeleted(post.id);
      }
    } catch (err) {
      showNotice('error', err.message || 'Could not delete post.');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted && videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  const downloadHref = buildApiUrl(`/api/posts/${post.id}/download${isMultiPhoto ? `?index=${activeSlide}` : ''}`);

  return (
    <article className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-3.5 sm:p-4 shadow-[var(--shadow)]">
      {/* Compact Author Row */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to={`/users/${encodeURIComponent(post.author.username)}`} className="shrink-0">
            <img
              src={resolveMediaUrl(post.author.avatar) || '/images/default-avatar.svg'}
              alt={post.author.name}
              className="w-9 h-9 rounded-full object-cover border border-[var(--line)]"
            />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                to={`/users/${encodeURIComponent(post.author.username)}`}
                className="font-semibold text-[14px] hover:underline truncate"
              >
                {post.author.username}
              </Link>
              <span className="hidden sm:inline text-[var(--muted)] text-xs">•</span>
              <time className="hidden sm:inline text-xs text-[var(--muted)]">{post.date}</time>
            </div>
            <p className="text-xs text-[var(--muted)] truncate">
              {isReel || post.isVideo ? 'Reel' : post.author.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {showFollowButton && user && !post.isOwner && (
            <button
              type="button"
              onClick={handleToggleFollow}
              disabled={followBusy}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors disabled:opacity-60 ${
                post.isFollowingAuthor
                  ? 'border border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink)] hover:border-red-400/50'
                  : 'border border-[var(--line)] bg-transparent text-[var(--ink)] hover:bg-[var(--surface-soft)]'
              }`}
            >
              {post.isFollowingAuthor ? 'Following' : 'Follow'}
            </button>
          )}

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Post options"
              aria-expanded={menuOpen}
              className="w-8 h-8 rounded-full grid place-items-center text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] transition-colors"
            >
              <DotsIcon className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-xl py-1.5 z-20 text-sm">
                <Link
                  to={`/posts/${post.id}`}
                  onClick={() => setMenuOpen(false)}
                  className="block px-3.5 py-2 hover:bg-[var(--surface-soft)]"
                >
                  Open post
                </Link>
                {!post.isOwner && (
                  <button
                    type="button"
                    onClick={handleStartMessage}
                    className="w-full text-left px-3.5 py-2 hover:bg-[var(--surface-soft)]"
                  >
                    Message @{post.author.username}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleShare();
                  }}
                  className="w-full text-left px-3.5 py-2 hover:bg-[var(--surface-soft)]"
                >
                  Copy link
                </button>
                {post.isOwner && (
                  <>
                    <Link
                      to={`/posts/${post.id}/edit`}
                      onClick={() => setMenuOpen(false)}
                      className="block px-3.5 py-2 hover:bg-[var(--surface-soft)]"
                    >
                      Edit {post.isVideo ? 'reel' : 'post'}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDelete(true);
                      }}
                      className="w-full text-left px-3.5 py-2 text-red-400 hover:bg-red-500/10"
                    >
                      Delete {post.isVideo ? 'reel' : 'post'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Media Area */}
      <div className="relative rounded-[14px] overflow-hidden border border-[var(--line)] bg-black/90">
        {post.isVideo && post.video ? (
          <div className="relative flex items-center justify-center bg-black">
            <video
              ref={videoRef}
              src={resolveMediaUrl(post.video)}
              playsInline
              loop
              muted={muted}
              controls
              preload="metadata"
              className="w-full max-h-[560px] object-contain bg-black"
            />
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute reel' : 'Mute reel'}
              title={muted ? 'Unmute' : 'Mute'}
              className="absolute right-3 bottom-14 z-10 w-8 h-8 rounded-full grid place-items-center bg-black/75 text-white border border-white/20 backdrop-blur-sm hover:scale-105 transition-transform"
            >
              <VolumeIcon muted={muted} />
            </button>
          </div>
        ) : (
          <div
            className="relative select-none"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (!isMultiPhoto || touchStartX.current === null) return;
              const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
              touchStartX.current = null;
              if (Math.abs(delta) > 40) {
                setSlide((prev) =>
                  delta < 0 ? Math.min(photos.length - 1, prev + 1) : Math.max(0, prev - 1)
                );
              }
            }}
          >
            <img
              src={resolveMediaUrl(photos[activeSlide])}
              alt={post.caption || `Post by ${post.author.username}`}
              className="w-full max-h-[560px] object-cover bg-[var(--surface-soft)] block"
              loading="lazy"
            />

            {isMultiPhoto && (
              <>
                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/70 text-white border border-white/15">
                  {activeSlide + 1} / {photos.length}
                </span>

                {activeSlide > 0 && (
                  <button
                    type="button"
                    onClick={() => setSlide((s) => Math.max(0, s - 1))}
                    aria-label="Previous photo"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full grid place-items-center bg-black/65 text-white border border-white/15 hover:bg-black/85"
                  >
                    <ChevronLeftIcon />
                  </button>
                )}

                {activeSlide < photos.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setSlide((s) => Math.min(photos.length - 1, s + 1))}
                    aria-label="Next photo"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full grid place-items-center bg-black/65 text-white border border-white/15 hover:bg-black/85"
                  >
                    <ChevronRightIcon />
                  </button>
                )}

                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-2 py-1 rounded-full bg-black/45">
                  {photos.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSlide(idx)}
                      aria-label={`View photo ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeSlide ? 'w-4 bg-[var(--lime)]' : 'w-1.5 bg-white/55'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Action Row */}
      <div className="flex items-center justify-between mt-3">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={likeBusy}
            aria-pressed={post.liked}
            aria-label={post.liked ? 'Unlike post' : 'Like post'}
            className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${
              post.liked ? 'text-rose-500' : 'text-[var(--ink)] hover:text-[var(--muted)]'
            }`}
          >
            <HeartIcon filled={post.liked} className="w-[22px] h-[22px]" />
            <span>{post.likesCount || 0}</span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((prev) => !prev)}
            aria-expanded={commentsOpen}
            aria-label="Comments"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink)] hover:text-[var(--muted)] transition-colors"
          >
            <CommentIcon className="w-[21px] h-[21px]" />
            <span>{post.comments?.length || 0}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label={post.isVideo ? 'Share reel' : 'Share post'}
            title="Share"
            className="w-8 h-8 rounded-full grid place-items-center text-[var(--ink)] hover:text-[var(--muted)] transition-colors"
          >
            <SendPlaneIcon className="w-[20px] h-[20px]" />
          </button>
        </div>

        <a
          href={downloadHref}
          download
          aria-label={`Save ${post.isVideo ? 'reel' : isMultiPhoto ? 'current photo' : 'photo'}`}
          title="Download"
          className="w-8 h-8 rounded-full grid place-items-center text-[var(--ink)] hover:text-[var(--lime)] transition-colors"
        >
          <BookmarkIcon className="w-[21px] h-[21px]" />
        </a>
      </div>

      {/* Liked By Line */}
      {likesSummary && (
        <button
          type="button"
          onClick={handleOpenLikes}
          className="mt-2 text-left text-[13px] font-medium text-[var(--ink)] hover:underline block"
        >
          {likesSummary}
        </button>
      )}

      {/* Caption */}
      {post.caption && (
        <p className="mt-1.5 text-[14px] leading-relaxed break-words">
          <Link
            to={`/users/${encodeURIComponent(post.author.username)}`}
            className="font-semibold mr-1.5 hover:underline"
          >
            {post.author.username}
          </Link>
          <span>{post.caption}</span>
        </p>
      )}

      {/* Comments Peek & Section */}
      {post.comments?.length > 0 && !commentsOpen && (
        <button
          type="button"
          onClick={() => setCommentsOpen(true)}
          className="mt-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)]"
        >
          View {post.comments.length === 1 ? '1 comment' : `all ${post.comments.length} comments`}
        </button>
      )}

      {commentsOpen && (
        <div className="mt-3 pt-3 border-t border-[var(--line)] space-y-2.5">
          {post.comments?.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">No comments yet. Be the first to comment.</p>
          ) : (
            <ul className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {post.comments.map((comment) => (
                <li key={comment.id} className="flex items-start justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <Link
                      to={`/users/${encodeURIComponent(comment.author.username)}`}
                      className="font-semibold mr-1.5 hover:underline"
                    >
                      {comment.author.username}
                    </Link>
                    <span className="break-words">{comment.text}</span>
                    <span className="ml-2 text-[11px] text-[var(--muted)]">{comment.date}</span>
                  </div>
                  {comment.canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(comment.id)}
                      className="text-[11px] text-red-400 hover:underline shrink-0"
                    >
                      Delete
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleSubmitComment} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Add a comment..."
              maxLength={300}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:border-[var(--lime)]"
            />
            <button
              type="submit"
              disabled={commentBusy}
              className="px-3.5 py-2 rounded-xl bg-[var(--lime)] text-[#191a16] text-xs font-bold disabled:opacity-60"
            >
              {commentBusy ? '...' : 'Post'}
            </button>
          </form>
          {commentError && <p className="text-xs text-red-400">{commentError}</p>}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-2xl">
            <h3 className="font-semibold text-base">Delete {post.isVideo ? 'reel' : 'post'}?</h3>
            <p className="mt-1.5 text-sm text-[var(--muted)]">
              This action permanently deletes this {post.isVideo ? 'reel' : 'post'} and cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl border border-[var(--line)] text-sm font-medium hover:bg-[var(--surface-soft)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeletePost}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      <UserListModal
        open={likesModalOpen}
        title="Liked by"
        users={likesUsers}
        loading={likesLoading}
        emptyText="No likes yet."
        onClose={() => setLikesModalOpen(false)}
      />
    </article>
  );
}
