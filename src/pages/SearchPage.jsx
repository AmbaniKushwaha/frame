import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { SearchIcon } from '../components/Icons';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [query, setQuery] = useState(initialQuery);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const q = searchParams.get('q') || '';
    setQuery(q);
    let active = true;
    setLoading(true);
    setError('');

    apiRequest(`/api/search?q=${encodeURIComponent(q)}`)
      .then((data) => {
        if (active) setUsers(data.users || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Search failed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [searchParams]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      setSearchParams({ q: trimmed });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
        <h1 className="font-display font-bold text-xl mb-3">Search people</h1>
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <SearchIcon className="w-4 h-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by username or name..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] text-sm font-semibold"
          >
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-[18px] border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] divide-y divide-[var(--line)] overflow-hidden">
        {loading ? (
          <p className="p-6 text-center text-sm text-[var(--muted)]">Searching...</p>
        ) : users.length === 0 ? (
          <p className="p-6 text-center text-sm text-[var(--muted)]">
            {searchParams.get('q') ? 'No matching people found.' : 'Type a username or name to find people.'}
          </p>
        ) : (
          users.map((person) => (
            <Link
              key={person.id || person._id || person.username}
              to={`/users/${encodeURIComponent(person.username)}`}
              className="flex items-center gap-3.5 p-4 hover:bg-[var(--surface-soft)] transition-colors"
            >
              <img
                src={resolveMediaUrl(person.avatar) || '/images/default-avatar.svg'}
                alt={person.name}
                className="w-11 h-11 rounded-full object-cover border border-[var(--line)] shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm truncate">{person.name}</div>
                <div className="text-xs text-[var(--muted)] truncate">@{person.username}</div>
              </div>
              <span className="text-xs font-semibold text-[var(--muted)]">View</span>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
