import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { resolveMediaUrl } from '../lib/api';
import {
  BellIcon,
  HomeIcon,
  LogoutIcon,
  PlusIcon,
  ReelsIcon,
  SearchIcon,
  SendPlaneIcon,
  SettingsGearIcon,
} from './Icons';

function NavBadge({ count }) {
  if (!count || count <= 0) return null;
  return (
    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--orange)] text-white text-[10px] font-bold grid place-items-center leading-none border-2 border-[var(--paper)]">
      {count > 99 ? '99+' : count}
    </span>
  );
}

export default function Layout({ children, fullWidth = false }) {
  const { user, unreadMessageCount, unreadNotificationCount, notice, showNotice, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      showNotice('error', err.message || 'Could not log out.');
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
        {notice && (
          <div
            className={`notice-toast rounded-xl px-4 py-3 text-sm font-medium border shadow-lg ${
              notice.type === 'error'
                ? 'bg-red-500/15 border-red-500/35 text-red-400'
                : 'bg-[var(--surface)] border-[var(--line)] text-[var(--ink)]'
            }`}
          >
            {notice.text}
          </div>
        )}
        <main className="px-4 py-8">{children}</main>
      </div>
    );
  }

  const navLinkClass = ({ isActive }) =>
    `relative w-11 h-11 rounded-xl grid place-items-center transition-colors ${
      isActive
        ? 'bg-[var(--surface-soft)] text-[var(--ink)] font-semibold'
        : 'text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]'
    }`;

  const isProfileActive = location.pathname === `/users/${user.username}`;
  const isMessagesActive = location.pathname.startsWith('/messages');

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)] md:pl-[72px] pb-16 md:pb-0">
      {notice && (
        <div
          className={`notice-toast rounded-xl px-4 py-3 text-sm font-medium border shadow-lg ${
            notice.type === 'error'
              ? 'bg-red-950/90 border-red-500/40 text-red-200'
              : 'bg-[var(--surface)] border-[var(--line)] text-[var(--ink)]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Desktop Left Icon Rail */}
      <aside className="hidden md:flex fixed top-0 left-0 bottom-0 w-[72px] z-30 bg-[var(--paper)] border-r border-[var(--line)] flex-col items-center py-5 px-2.5 gap-6">
        <Link to="/" className="grid place-items-center" aria-label="Frame home">
          <span className="w-[34px] h-[34px] rounded-[11px] bg-[var(--lime)] text-[#191a16] font-display font-extrabold text-[21px] tracking-[-2px] grid place-items-center">
            fr
          </span>
        </Link>

        <nav className="flex flex-col items-center justify-between flex-1 w-full gap-3" aria-label="Main navigation">
          <div className="flex flex-col items-center gap-2.5">
            <NavLink to="/" end className={navLinkClass} title="Feed" aria-label="Feed">
              <HomeIcon />
            </NavLink>
            <NavLink to="/reels" className={navLinkClass} title="Reels" aria-label="Reels">
              <ReelsIcon />
            </NavLink>
            <NavLink to="/search" className={navLinkClass} title="Search" aria-label="Search">
              <SearchIcon />
            </NavLink>
            <NavLink to="/posts/new" className={navLinkClass} title="Create" aria-label="Create post">
              <PlusIcon />
            </NavLink>
            <NavLink to="/notifications" className={navLinkClass} title="Notifications" aria-label="Notifications">
              <BellIcon />
              <NavBadge count={unreadNotificationCount} />
            </NavLink>
            <NavLink
              to="/messages"
              className={() =>
                `relative w-11 h-11 rounded-xl grid place-items-center transition-colors ${
                  isMessagesActive
                    ? 'bg-[var(--surface-soft)] text-[var(--ink)] font-semibold'
                    : 'text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--ink)]'
                }`
              }
              title="Messages"
              aria-label="Messages"
            >
              <SendPlaneIcon />
              <NavBadge count={unreadMessageCount} />
            </NavLink>
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <NavLink to="/settings" className={navLinkClass} title="Settings" aria-label="Settings">
              <SettingsGearIcon />
            </NavLink>
            <Link
              to={`/users/${encodeURIComponent(user.username)}`}
              className={`w-11 h-11 rounded-xl grid place-items-center transition-colors ${
                isProfileActive ? 'bg-[var(--surface-soft)]' : 'hover:bg-[var(--surface-soft)]'
              }`}
              title={`@${user.username}`}
              aria-label="Profile"
            >
              <img
                src={resolveMediaUrl(user.avatar) || '/images/default-avatar.svg'}
                alt={user.name}
                className={`w-7 h-7 rounded-full object-cover border ${
                  isProfileActive ? 'border-[var(--lime)] ring-2 ring-[var(--lime)]/40' : 'border-[var(--line)]'
                }`}
              />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="w-11 h-11 rounded-xl grid place-items-center text-[var(--muted)] hover:bg-[var(--surface-soft)] hover:text-red-400 transition-colors"
            >
              <LogoutIcon />
            </button>
          </div>
        </nav>
      </aside>

      {/* Mobile Top Bar (Brand + Search + Notifications) */}
      <header className="md:hidden sticky top-0 z-30 h-14 px-4 bg-[var(--paper)]/95 backdrop-blur-md border-b border-[var(--line)] flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-2.5 font-display font-extrabold text-[22px] tracking-[-1.2px]">
          <span className="w-[32px] h-[32px] rounded-[10px] bg-[var(--lime)] text-[#191a16] font-display font-extrabold text-[19px] tracking-[-2px] grid place-items-center">
            fr
          </span>
          <span>Frame</span>
        </Link>

        <div className="flex items-center gap-2">
          <NavLink to="/search" className={navLinkClass} aria-label="Search">
            <SearchIcon />
          </NavLink>
          <NavLink to="/notifications" className={navLinkClass} aria-label="Notifications">
            <BellIcon />
            <NavBadge count={unreadNotificationCount} />
          </NavLink>
        </div>
      </header>

      {/* Main Content */}
      <main className={fullWidth ? 'w-full' : 'max-w-[980px] mx-auto px-4 sm:px-6 py-5 sm:py-7'}>
        {children}
      </main>

      {/* Mobile Bottom Navigation (Feed, Reels, Create, Messages, Profile — Search is in top bar) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 px-3 bg-[var(--paper)]/95 backdrop-blur-md border-t border-[var(--line)] flex items-center justify-around"
        aria-label="Mobile navigation"
      >
        <NavLink to="/" end className={navLinkClass} aria-label="Feed">
          <HomeIcon />
        </NavLink>
        <NavLink to="/reels" className={navLinkClass} aria-label="Reels">
          <ReelsIcon />
        </NavLink>
        <NavLink to="/posts/new" className={navLinkClass} aria-label="Create post">
          <PlusIcon />
        </NavLink>
        <NavLink
          to="/messages"
          className={() =>
            `relative w-11 h-11 rounded-xl grid place-items-center transition-colors ${
              isMessagesActive ? 'bg-[var(--surface-soft)] text-[var(--ink)]' : 'text-[var(--muted)]'
            }`
          }
          aria-label="Messages"
        >
          <SendPlaneIcon />
          <NavBadge count={unreadMessageCount} />
        </NavLink>
        <Link
          to={`/users/${encodeURIComponent(user.username)}`}
          className={`w-11 h-11 rounded-xl grid place-items-center ${
            isProfileActive ? 'bg-[var(--surface-soft)]' : ''
          }`}
          aria-label="Profile"
        >
          <img
            src={resolveMediaUrl(user.avatar) || '/images/default-avatar.svg'}
            alt={user.name}
            className={`w-7 h-7 rounded-full object-cover border ${
              isProfileActive ? 'border-[var(--lime)] ring-2 ring-[var(--lime)]/40' : 'border-[var(--line)]'
            }`}
          />
        </Link>
      </nav>
    </div>
  );
}
