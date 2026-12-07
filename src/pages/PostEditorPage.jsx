import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { apiRequest, createSubmissionToken, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { CloseIcon } from '../components/Icons';

const MAX_PHOTOS = 10;
const MAX_VIDEO_SECONDS = 90;

export default function PostEditorPage({ isEdit = false }) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showNotice } = useAuth();

  const initialMode = searchParams.get('mode') === 'video' ? 'video' : 'image';
  const [mediaType, setMediaType] = useState(initialMode);
  const [caption, setCaption] = useState('');
  const [keptImages, setKeptImages] = useState([]);
  const [existingVideo, setExistingVideo] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [videoDurationOk, setVideoDurationOk] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);

  const submissionTokenRef = useRef(createSubmissionToken());
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!isEdit || !id) return undefined;
    let active = true;
    setLoading(true);
    apiRequest(`/api/posts/${id}`)
      .then((data) => {
        if (!active) return;
        const p = data.post;
        if (!p.isOwner) {
          navigate(`/posts/${id}`, { replace: true });
          return;
        }
        setMediaType(p.isVideo ? 'video' : 'image');
        setCaption(p.caption || '');
        setKeptImages(p.photos || []);
        setExistingVideo(p.video || '');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load post.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isEdit, id, navigate]);

  useEffect(() => {
    const urls = selectedFiles.map((file) => URL.createObjectURL(file));
    setPreviewUrls(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedFiles]);

  const handleModeSwitch = (nextMode) => {
    if (isEdit || submitting) return;
    setMediaType(nextMode);
    setSelectedFiles([]);
    setVideoDurationOk(true);
    setError('');
  };

  const handleSelectPhotos = (filesList) => {
    setError('');
    const incoming = Array.from(filesList || []).filter((file) => file.type.startsWith('image/'));
    if (incoming.length === 0) return;

    const totalAllowed = MAX_PHOTOS - keptImages.length;
    const next = [...selectedFiles, ...incoming].slice(0, Math.max(0, totalAllowed));
    if (selectedFiles.length + incoming.length > totalAllowed) {
      setError(`You can upload up to ${MAX_PHOTOS} photos in a single post.`);
    }
    setSelectedFiles(next);
  };

  const handleSelectVideo = (filesList) => {
    setError('');
    const file = Array.from(filesList || []).find((item) => item.type.startsWith('video/'));
    if (!file) return;

    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      if (probe.duration && probe.duration > MAX_VIDEO_SECONDS) {
        setVideoDurationOk(false);
        setSelectedFiles([]);
        setError(`Reels must be ${MAX_VIDEO_SECONDS} seconds or shorter.`);
      } else {
        setVideoDurationOk(true);
        setSelectedFiles([file]);
      }
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      setVideoDurationOk(true);
      setSelectedFiles([file]);
    };
    probe.src = url;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingRef.current || submitting) return;
    setError('');

    if (mediaType === 'image') {
      const totalPhotos = keptImages.length + selectedFiles.length;
      if (totalPhotos === 0) {
        setError('Please select at least one photo.');
        return;
      }
    } else {
      if (!videoDurationOk) {
        setError(`Reels must be ${MAX_VIDEO_SECONDS} seconds or shorter.`);
        return;
      }
      if (!existingVideo && selectedFiles.length === 0) {
        setError('Please choose a video to upload.');
        return;
      }
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('caption', caption);

      if (!isEdit) {
        formData.append('submissionToken', submissionTokenRef.current);
      }

      if (mediaType === 'image') {
        if (isEdit) {
          keptImages.forEach((url) => formData.append('keptImages', url));
        }
        selectedFiles.forEach((file) => formData.append('images', file));
      } else if (selectedFiles[0]) {
        formData.append('video', selectedFiles[0]);
      }

      const endpoint = isEdit ? `/api/posts/${id}` : '/api/posts';
      const method = isEdit ? 'PUT' : 'POST';
      const res = await apiRequest(endpoint, { method, body: formData });

      showNotice('success', res.message || (isEdit ? 'Post updated.' : 'Post created.'));
      navigate(res.redirectUrl || (mediaType === 'video' ? '/reels' : '/'), { replace: true });
    } catch (err) {
      setError(err.message || 'Could not save post.');
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-lg mx-auto rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--muted)]">
        Loading editor...
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto">
      <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 shadow-[var(--shadow)]">
        <div className="flex items-center justify-between gap-3 mb-5">
          <h1 className="font-display font-bold text-xl">
            {isEdit ? `Edit ${mediaType === 'video' ? 'Reel' : 'post'}` : 'Create'}
          </h1>
          <Link to={isEdit ? `/posts/${id}` : '/'} className="text-sm text-[var(--muted)] hover:text-[var(--ink)]">
            Cancel
          </Link>
        </div>

        {!isEdit && (
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--surface-soft)] border border-[var(--line)] mb-5">
            <button
              type="button"
              onClick={() => handleModeSwitch('image')}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                mediaType === 'image'
                  ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              Photo post
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('video')}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                mediaType === 'video'
                  ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              Reel video
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mediaType === 'image' ? (
            <div>
              <label className="block rounded-2xl border-2 border-dashed border-[var(--line)] hover:border-[var(--lime)] bg-[var(--surface-soft)]/50 p-6 text-center cursor-pointer transition-colors">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleSelectPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
                <div className="font-semibold text-sm">Choose photos</div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  Select up to {MAX_PHOTOS} photos ({keptImages.length + selectedFiles.length}/{MAX_PHOTOS} selected)
                </p>
              </label>

              {(keptImages.length > 0 || previewUrls.length > 0) && (
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {keptImages.map((url, idx) => (
                    <div key={`kept-${url}-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-[var(--line)] bg-black/40">
                      <img src={resolveMediaUrl(url)} alt={`Existing ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setKeptImages((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove photo"
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white grid place-items-center"
                      >
                        <CloseIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {previewUrls.map((url, idx) => (
                    <div key={`new-${idx}`} className="relative aspect-square rounded-xl overflow-hidden border border-[var(--line)] bg-black/40">
                      <img src={url} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove selected photo"
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white grid place-items-center"
                      >
                        <CloseIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block rounded-2xl border-2 border-dashed border-[var(--line)] hover:border-[var(--lime)] bg-[var(--surface-soft)]/50 p-6 text-center cursor-pointer transition-colors">
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    handleSelectVideo(e.target.files);
                    e.target.value = '';
                  }}
                />
                <div className="font-semibold text-sm">
                  {isEdit ? 'Replace Reel video (optional)' : 'Choose Reel video'}
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">MP4 or WebM up to {MAX_VIDEO_SECONDS} seconds</p>
              </label>

              {(previewUrls[0] || existingVideo) && (
                <div className="mt-3 rounded-xl overflow-hidden border border-[var(--line)] bg-black">
                  <video
                    src={previewUrls[0] || resolveMediaUrl(existingVideo)}
                    controls
                    playsInline
                    className="w-full max-h-80 object-contain"
                  />
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--muted)] mb-1">Caption</label>
            <textarea
              rows={3}
              maxLength={500}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm resize-none focus:outline-none focus:border-[var(--lime)]"
            />
            <div className="mt-1 text-right text-[11px] text-[var(--muted)]">{caption.length}/500</div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] font-semibold text-sm hover:opacity-95 disabled:opacity-60"
          >
            {submitting
              ? isEdit
                ? 'Saving...'
                : 'Publishing...'
              : isEdit
                ? 'Save changes'
                : mediaType === 'video'
                  ? 'Publish Reel'
                  : 'Publish post'}
          </button>
        </form>
      </div>
    </div>
  );
}
