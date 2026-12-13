import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL, apiRequest, setCsrfToken } from '../lib/api';
import { ensureGoogleInitialized } from '../lib/googleAuth';

const AuthContext = createContext(null);

export function applyThemePreference(theme) {
  const mode = theme === 'light' || theme === 'dark' || theme === 'system' ? theme : 'dark';
  const systemDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
  const root = document.documentElement;
  root.setAttribute('data-theme', mode);
  root.setAttribute('data-resolved-theme', resolved);
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#0b0d10' : '#f7f6f2');
  }
  try {
    window.localStorage.setItem('frame.theme', mode);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const [googleClientId, setGoogleClientId] = useState('');
  const [notice, setNotice] = useState(null);
  const [socket, setSocket] = useState(null);
  const noticeTimerRef = useRef(null);

  const showNotice = useCallback((type, text) => {
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    if (!text) {
      setNotice(null);
      return;
    }
    setNotice({ type, text });
    noticeTimerRef.current = setTimeout(() => {
      setNotice(null);
    }, 4500);
  }, []);

  const refreshAuth = useCallback(async () => {
    setAuthError('');
    try {
      const data = await apiRequest('/api/auth/me');
      setUser(data.user || null);
      setUnreadNotificationCount(data.unreadNotificationCount || 0);
      setUnreadMessageCount(data.unreadMessageCount || 0);
      setGoogleClientId(data.googleClientId || '');
      setCsrfToken(data.csrfToken || '');
      if (data.user?.theme) {
        applyThemePreference(data.user.theme);
      }
      return data;
    } catch (err) {
      setUser(null);
      setCsrfToken('');
      setAuthError(err?.message || 'Unable to connect to the server.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    if (!googleClientId) return;
    ensureGoogleInitialized(googleClientId).catch(() => {});
  }, [googleClientId]);

  useEffect(() => {
    const media =
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    if (!media) return undefined;
    const handleChange = () => {
      const current = document.documentElement.getAttribute('data-theme');
      if (current === 'system') {
        applyThemePreference('system');
      }
    };
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (!user?.id) {
      setSocket(null);
      return undefined;
    }

    const client = io(API_BASE_URL || undefined, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });

    client.on('inbox:update', (payload) => {
      if (typeof payload?.unreadMessageCount === 'number') {
        setUnreadMessageCount(payload.unreadMessageCount);
      }
      if (typeof payload?.unreadNotificationCount === 'number') {
        setUnreadNotificationCount(payload.unreadNotificationCount);
      }
    });

    setSocket(client);

    return () => {
      client.disconnect();
      setSocket(null);
    };
  }, [user?.id]);

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setCsrfToken('');
    setUser(null);
    setUnreadMessageCount(0);
    setUnreadNotificationCount(0);
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser((prev) => {
      const merged = typeof nextUser === 'function' ? nextUser(prev) : nextUser;
      if (merged?.theme) {
        applyThemePreference(merged.theme);
      }
      return merged;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        unreadNotificationCount,
        setUnreadNotificationCount,
        unreadMessageCount,
        setUnreadMessageCount,
        googleClientId,
        notice,
        showNotice,
        refreshAuth,
        logout,
        updateUser,
        socket,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
