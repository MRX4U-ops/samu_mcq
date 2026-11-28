import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell, CheckCheck, Trash2, ChevronLeft, Megaphone, BookOpen,
  Crown, Swords, ShieldAlert, Check, ExternalLink, Inbox
} from 'lucide-react';
import Navbar from '../components/Navbar';
import {
  notificationsApi,
  groupNotificationsByDate,
  getCategoryMeta,
} from '../utils/notificationsApi';
import styles from './NotificationsPage.module.css';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'content_updates', label: 'MCQ & Content' },
  { key: 'subscription', label: 'Subscription' },
  { key: 'quiz_battle', label: 'Quiz & Battle' },
  { key: 'account_security', label: 'Security' },
];

export function renderCategoryIcon(type) {
  if (type === 'content_updates') return <BookOpen size={17} color="#047857" />;
  if (type?.includes('subscription') || type?.includes('payment')) return <Crown size={17} color="#B45309" />;
  if (type === 'quiz_battle') return <Swords size={17} color="#7E22CE" />;
  if (type === 'account_security') return <ShieldAlert size={17} color="#BE123C" />;
  return <Megaphone size={17} color="#0369A1" />;
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [filterType, setFilterType] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const loadPage = useCallback(async (targetPage = 1, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const res = await notificationsApi.list({
        page: targetPage,
        limit: 15,
        type: filterType,
        unreadOnly,
      });
      setItems((prev) => (append ? [...prev, ...(res.notifications || [])] : (res.notifications || [])));
      setUnreadCount(res.unreadCount || 0);
      setHasMore(Boolean(res.hasMore));
      setPage(targetPage);
    } catch (err) {
      console.error('Load notifications error:', err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [filterType, unreadOnly]);

  useEffect(() => {
    loadPage(1, false);
  }, [loadPage]);

  const handleMarkRead = async (item) => {
    if (item.is_read) return;
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, is_read: true } : x)));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await notificationsApi.markRead(item.id);
    } catch {}
  };

  const handleMarkAllRead = async () => {
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnreadCount(0);
    try {
      await notificationsApi.markAllRead();
    } catch {}
  };

  const handleDelete = async (id, wasUnread) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
    if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await notificationsApi.remove(id);
    } catch {}
  };

  const handleClearAll = async () => {
    setItems([]);
    setUnreadCount(0);
    setHasMore(false);
    try {
      await notificationsApi.clearAll();
    } catch {}
  };

  const grouped = groupNotificationsByDate(items);

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.header}>
          <Link to="/home" className={styles.backBtn}>
            <ChevronLeft size={18} />
            <span>Back to Dashboard</span>
          </Link>

          <div className={styles.titleRow}>
            <div className={styles.titleWrap}>
              <div className={styles.iconBox}>
                <Bell size={24} color="#0284C7" />
              </div>
              <div>
                <h1 className={styles.title}>
                  Notification Center
                  {unreadCount > 0 && <span className={styles.unreadPill}>{unreadCount} unread</span>}
                </h1>
                <p className={styles.sub}>Announcements, MCQ updates, subscription alerts, battle invites & security.</p>
              </div>
            </div>

            <div className={styles.headerActions}>
              {unreadCount > 0 && (
                <button type="button" className={styles.actionBtn} onClick={handleMarkAllRead}>
                  <CheckCheck size={15} />
                  <span>Mark All Read</span>
                </button>
              )}
              {items.length > 0 && (
                <button type="button" className={styles.clearBtn} onClick={handleClearAll}>
                  <Trash2 size={15} />
                  <span>Clear All</span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className={styles.filterBar}>
          <div className={styles.filterPills}>
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={`${styles.filterPill} ${filterType === f.key ? styles.filterPillActive : ''}`}
                onClick={() => setFilterType(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className={styles.unreadToggle}>
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
            />
            <span>Unread only</span>
          </label>
        </div>

        {loading ? (
          <div className={styles.emptyCard}>Loading notifications...</div>
        ) : items.length === 0 ? (
          <div className={styles.emptyCard}>
            <Inbox size={40} color="#94A3B8" />
            <h3>No notifications here</h3>
            <p>You're all caught up! Important updates, quiz invites, and subscription alerts will appear here.</p>
          </div>
        ) : (
          <div className={styles.groups}>
            {grouped.map(([groupName, groupItems]) => (
              <div key={groupName} className={styles.groupSection}>
                <div className={styles.groupTitle}>{groupName}</div>
                <div className={styles.list}>
                  {groupItems.map((n) => {
                    const meta = getCategoryMeta(n.type);
                    const actionUrl = n.data?.actionUrl;
                    const actionText = n.data?.actionText;
                    const imageUrl = n.data?.imageUrl;
                    return (
                      <div
                        key={n.id}
                        className={`${styles.card} ${!n.is_read ? styles.cardUnread : ''}`}
                      >
                        <div className={styles.cardIcon} style={{ background: meta.bg }}>
                          {renderCategoryIcon(n.type)}
                        </div>
                        <div className={styles.cardBody}>
                          <div className={styles.cardTop}>
                            <span className={styles.catTag} style={{ background: meta.bg, color: meta.color }}>
                              {meta.label}
                            </span>
                            <span className={styles.timeText}>
                              {new Date(n.created_at).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <div className={styles.cardTitle}>
                            {!n.is_read && <span className={styles.unreadDot} />}
                            <span>{n.title}</span>
                          </div>
                          <div className={styles.cardText}>{n.body}</div>
                          {imageUrl && (
                            <img src={imageUrl} alt={n.title} className={styles.bannerImg} />
                          )}
                          <div className={styles.cardFooter}>
                            <div className={styles.cardLinks}>
                              {actionUrl && (
                                <button
                                  type="button"
                                  className={styles.ctaLink}
                                  onClick={() => {
                                    handleMarkRead(n);
                                    if (actionUrl.startsWith('http')) window.open(actionUrl, '_blank');
                                    else navigate(actionUrl);
                                  }}
                                >
                                  <span>{actionText || 'Open'}</span>
                                  <ExternalLink size={12} />
                                </button>
                              )}
                            </div>
                            <div className={styles.cardActions}>
                              {!n.is_read && (
                                <button
                                  type="button"
                                  className={styles.miniBtn}
                                  onClick={() => handleMarkRead(n)}
                                  title="Mark as read"
                                >
                                  <Check size={13} /> Mark read
                                </button>
                              )}
                              <button
                                type="button"
                                className={styles.miniDeleteBtn}
                                onClick={() => handleDelete(n.id, !n.is_read)}
                                title="Delete notification"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {hasMore && (
              <div style={{ textAlign: 'center', marginTop: 12 }}>
                <button
                  type="button"
                  className={styles.loadMoreBtn}
                  onClick={() => loadPage(page + 1, true)}
                  disabled={loadingMore}
                >
                  {loadingMore ? 'Loading...' : 'Load Older Notifications'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
