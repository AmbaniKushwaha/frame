import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '../lib/api';
import { CloseIcon } from './Icons';

export default function UserListModal({ open, title, users, emptyText, loading, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[380px] max-h-[70vh] flex flex-col rounded-2xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--line)]">
          <h3 className="font-semibold text-[15px]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full grid place-items-center text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)] transition-colors"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-3 py-2 divide-y divide-[var(--line)]/50">
          {loading ? (
            <p className="py-6 text-center text-sm text-[var(--muted)]">Loading...</p>
          ) : !users || users.length === 0 ? (
            <p className="py-6 text-center text-sm text-[var(--muted)]">{emptyText}</p>
          ) : (
            users.map((person) => (
              <Link
                key={person.id || person._id || person.username}
                to={`/users/${encodeURIComponent(person.username)}`}
                onClick={onClose}
                className="flex items-center gap-3 py-2.5 px-2 rounded-xl hover:bg-[var(--surface-soft)] transition-colors"
              >
                <img
                  src={resolveMediaUrl(person.avatar) || '/images/default-avatar.svg'}
                  alt={person.name}
                  className="w-9 h-9 rounded-full object-cover border border-[var(--line)] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-sm truncate">{person.name}</div>
                  <div className="text-xs text-[var(--muted)] truncate">@{person.username}</div>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
