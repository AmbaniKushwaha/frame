import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, formatMessageTime, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ChevronLeftIcon, SendPlaneIcon } from '../components/Icons';

const MAX_MESSAGE_LENGTH = 1000;

export default function MessagesPage() {
  const { id: activeId } = useParams();
  const navigate = useNavigate();
  const {
    user,
    socket,
    setUnreadMessageCount,
    setUnreadNotificationCount,
    showNotice,
  } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextBefore, setNextBefore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const threadEndRef = useRef(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (activeId) {
        const data = await apiRequest(`/api/messages/${activeId}`);
        setConversations(data.conversations || []);
        setActiveConversation(data.activeConversation || null);
        setMessages(data.messages || []);
        setHasMore(Boolean(data.hasMore));
        setNextBefore(data.nextBefore || null);
        if (typeof data.unreadMessageCount === 'number') {
          setUnreadMessageCount(data.unreadMessageCount);
        }
        if (typeof data.unreadNotificationCount === 'number') {
          setUnreadNotificationCount(data.unreadNotificationCount);
        }
      } else {
        const data = await apiRequest('/api/messages');
        setConversations(data.conversations || []);
        setActiveConversation(null);
        setMessages([]);
        setHasMore(false);
        setNextBefore(null);
      }
    } catch (err) {
      setError(err.message || 'Could not load messages.');
    } finally {
      setLoading(false);
    }
  }, [activeId, setUnreadMessageCount, setUnreadNotificationCount]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!loading && activeId && threadEndRef.current) {
      threadEndRef.current.scrollIntoView({ behavior: 'auto' });
    }
  }, [loading, activeId]);

  useEffect(() => {
    if (!socket) return undefined;

    if (activeId) {
      socket.emit('conversation:join', activeId);
    }

    const handleNewMessage = async (msg) => {
      if (!msg) return;
      if (activeId && msg.conversationId === activeId) {
        const isOwn = msg.senderId === user?.id;
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, { ...msg, isOwn }];
        });
        setTimeout(() => {
          threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 40);

        if (!isOwn) {
          try {
            const readRes = await apiRequest(`/api/messages/${activeId}/read`, { method: 'POST' });
            if (typeof readRes.unreadMessageCount === 'number') {
              setUnreadMessageCount(readRes.unreadMessageCount);
            }
            if (typeof readRes.unreadNotificationCount === 'number') {
              setUnreadNotificationCount(readRes.unreadNotificationCount);
            }
          } catch {
            // Non-blocking read sync
          }
        }
      }

      setConversations((prev) => {
        const existing = prev.find((c) => c.id === msg.conversationId);
        if (!existing) {
          apiRequest('/api/messages')
            .then((res) => setConversations(res.conversations || []))
            .catch(() => {});
          return prev;
        }
        const isOwn = msg.senderId === user?.id;
        const updated = {
          ...existing,
          lastMessageText: msg.text,
          lastMessageFromMe: isOwn,
          lastMessageAt: msg.createdAt,
          unreadCount:
            activeId === msg.conversationId || isOwn ? 0 : (existing.unreadCount || 0) + 1,
        };
        return [updated, ...prev.filter((c) => c.id !== msg.conversationId)];
      });
    };

    const handleConversationRead = (payload) => {
      if (!payload || payload.conversationId !== activeId) return;
      if (payload.readerId && payload.readerId !== user?.id) {
        setMessages((prev) =>
          prev.map((m) => (m.isOwn ? { ...m, readByOther: true } : m))
        );
      }
    };

    socket.on('message:new', handleNewMessage);
    socket.on('conversation:read', handleConversationRead);

    return () => {
      if (activeId) {
        socket.emit('conversation:leave', activeId);
      }
      socket.off('message:new', handleNewMessage);
      socket.off('conversation:read', handleConversationRead);
    };
  }, [socket, activeId, user?.id, setUnreadMessageCount, setUnreadNotificationCount]);

  const handleLoadOlder = async () => {
    if (!activeId || !nextBefore || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await apiRequest(
        `/api/messages/${activeId}?before=${encodeURIComponent(nextBefore)}`
      );
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = (res.messages || []).filter((m) => !existingIds.has(m.id));
        return [...older, ...prev];
      });
      setHasMore(Boolean(res.hasMore));
      setNextBefore(res.nextBefore || null);
    } catch (err) {
      showNotice('error', err.message || 'Could not load older messages.');
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async (event) => {
    event.preventDefault();
    if (!activeId || sending) return;
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    try {
      const res = await apiRequest(`/api/messages/${activeId}/messages`, {
        method: 'POST',
        body: { text },
      });
      setDraft('');
      if (res.message) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === res.message.id)) return prev;
          return [...prev, { ...res.message, isOwn: true }];
        });
        setConversations((prev) => {
          const existing = prev.find((c) => c.id === activeId);
          if (!existing) return prev;
          const updated = {
            ...existing,
            lastMessageText: res.message.text,
            lastMessageFromMe: true,
            lastMessageAt: res.message.createdAt,
            unreadCount: 0,
          };
          return [updated, ...prev.filter((c) => c.id !== activeId)];
        });
        setTimeout(() => {
          threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 40);
      }
    } catch (err) {
      showNotice('error', err.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] overflow-hidden shadow-[var(--shadow)] grid grid-cols-1 md:grid-cols-[310px_1fr] h-[calc(100vh-140px)] min-h-[480px]">
        {/* Conversation List Sidebar */}
        <aside
          className={`border-r border-[var(--line)] flex flex-col min-h-0 ${
            activeId ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-3.5 border-b border-[var(--line)] flex items-center justify-between">
            <h1 className="font-display font-bold text-lg">Messages</h1>
            <Link
              to="/search"
              className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
            >
              Find people
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--line)]/60">
            {loading && conversations.length === 0 ? (
              <p className="p-5 text-sm text-[var(--muted)]">Loading conversations...</p>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm text-[var(--muted)]">No conversations yet.</p>
                <p className="text-xs text-[var(--muted)]">
                  Visit a profile or feed post options to send a message.
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isActive = conv.id === activeId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => navigate(`/messages/${conv.id}`)}
                    className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors ${
                      isActive
                        ? 'bg-[var(--surface-soft)]'
                        : 'hover:bg-[var(--surface-soft)]/60'
                    }`}
                  >
                    <img
                      src={resolveMediaUrl(conv.otherUser.avatar) || '/images/default-avatar.svg'}
                      alt={conv.otherUser.name}
                      className="w-10 h-10 rounded-full object-cover border border-[var(--line)] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate">
                          {conv.otherUser.username}
                        </span>
                        {conv.lastMessageAt && (
                          <span className="text-[11px] text-[var(--muted)] shrink-0">
                            {formatMessageTime(conv.lastMessageAt)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p
                          className={`text-xs truncate ${
                            conv.unreadCount > 0 ? 'font-semibold text-[var(--ink)]' : 'text-[var(--muted)]'
                          }`}
                        >
                          {conv.lastMessageText
                            ? `${conv.lastMessageFromMe ? 'You: ' : ''}${conv.lastMessageText}`
                            : 'Start chatting'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--orange)] text-white text-[10px] font-bold grid place-items-center shrink-0">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Active Chat Pane */}
        <section
          className={`flex flex-col min-h-0 ${
            activeId ? 'flex' : 'hidden md:flex'
          }`}
        >
          {error ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <p className="text-sm text-red-400">{error}</p>
              <Link to="/messages" className="text-xs font-semibold underline">
                Back to inbox
              </Link>
            </div>
          ) : !activeId || !activeConversation ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl border border-[var(--line)] bg-[var(--surface-soft)] grid place-items-center text-[var(--muted)] mb-1">
                <SendPlaneIcon className="w-5 h-5" />
              </div>
              <h2 className="font-display font-bold text-base">Your messages</h2>
              <p className="text-xs text-[var(--muted)] max-w-xs">
                Select a conversation from your inbox or message someone from their profile.
              </p>
            </div>
          ) : (
            <>
              <header className="px-4 py-3 border-b border-[var(--line)] flex items-center gap-3">
                <Link
                  to="/messages"
                  aria-label="Back to inbox"
                  className="md:hidden w-8 h-8 rounded-full grid place-items-center hover:bg-[var(--surface-soft)]"
                >
                  <ChevronLeftIcon />
                </Link>
                <Link
                  to={`/users/${encodeURIComponent(activeConversation.otherUser.username)}`}
                  className="flex items-center gap-2.5 min-w-0"
                >
                  <img
                    src={resolveMediaUrl(activeConversation.otherUser.avatar) || '/images/default-avatar.svg'}
                    alt={activeConversation.otherUser.name}
                    className="w-9 h-9 rounded-full object-cover border border-[var(--line)] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {activeConversation.otherUser.name}
                    </div>
                    <div className="text-xs text-[var(--muted)] truncate">
                      @{activeConversation.otherUser.username}
                    </div>
                  </div>
                </Link>
              </header>

              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {hasMore && (
                  <div className="text-center pb-2">
                    <button
                      type="button"
                      onClick={handleLoadOlder}
                      disabled={loadingOlder}
                      className="px-3.5 py-1.5 rounded-full border border-[var(--line)] text-xs font-semibold hover:bg-[var(--surface-soft)] disabled:opacity-60"
                    >
                      {loadingOlder ? 'Loading...' : 'Load older messages'}
                    </button>
                  </div>
                )}

                {messages.length === 0 ? (
                  <p className="text-center text-xs text-[var(--muted)] py-8">
                    No messages yet. Say hello to @{activeConversation.otherUser.username}!
                  </p>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.isOwn ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words ${
                          msg.isOwn
                            ? 'bg-[var(--lime)] text-[#191a16] font-medium rounded-br-sm'
                            : 'bg-[var(--surface-soft)] text-[var(--ink)] border border-[var(--line)] rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <div className="mt-1 px-1 text-[10px] text-[var(--muted)] flex items-center gap-1.5">
                        <span>{formatMessageTime(msg.createdAt)}</span>
                        {msg.isOwn && msg.readByOther && <span>• Seen</span>}
                      </div>
                    </div>
                  ))
                )}
                <div ref={threadEndRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-3 border-t border-[var(--line)] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={MAX_MESSAGE_LENGTH}
                  placeholder={`Message @${activeConversation.otherUser.username}...`}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--surface-soft)] text-sm focus:outline-none focus:border-[var(--lime)]"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[var(--lime)] text-[#191a16] text-sm font-semibold disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
