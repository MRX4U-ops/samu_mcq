import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import {
  Stethoscope, Bell, LogOut, Shield, Menu, X, ChevronRight, Gift, Sun, Moon,
  Check, Trash2, CheckCheck, Megaphone, BookOpen, Crown, Swords, ShieldAlert, Inbox
} from 'lucide-react';
import { notificationsApi, groupNotificationsByDate, getCategoryMeta } from '../utils/notificationsApi';
import styles from './Navbar.module.css';

const NAV_LINKS = [
  { label: 'Practice MCQs', to: '/home' },
  { label: 'Community Hub', to: '/community' },
  { label: 'Medical Learning Library', to: '/telegram-media' },
  { label: '1v1 Battle', badge: 'LIVE', to: '/battle' },
  { label: 'AI Tutor', badge: 'NEW', to: '/ask-ai' },
  { label: 'Study Planner', badge: 'AI', to: '/learning-hub' },
  { label: 'Clinical Cases', to: '/clinical-case' },
  { label: 'Drug Database', to: '/drugs' },
  { label: 'Bookmarks', to: '/bookmarks' },
  { label: 'Leaderboard', to: '/leaderboard' },
  { label: 'Plans', to: '/subscribe' },
  { label: 'Guidance', to: '/guidance' },
];

export default function Navbar() {
  const { user, profile, isSuperAdmin, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    try { return document.documentElement.classList.contains('dark') || localStorage.getItem('samu_theme') === 'dark'; }
    catch { return false; }
  });

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try { localStorage.setItem('samu_theme', next ? 'dark' : 'light'); } catch {}
      return next;
    });
  };

  // Notification State
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifItems, setNotifItems] = useState([]);
  const [notifPage, setNotifPage] = useState(1);
  const [notifHasMore, setNotifHasMore] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [activePromo, setActivePromo] = useState(null);
  const notifRef = useRef(null);

  // Close mobile drawer and notifications whenever location changes
  useEffect(() => {
    setMobileMenuOpen(false);
    setShowNotifications(false);
  }, [location.pathname]);

  // Close notification popover on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    }
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotifications]);

  const loadNotifications = async (page = 1, append = false) => {
    if (!user) return;
    if (!append) setNotifLoading(true);
    try {
      const data = await notificationsApi.list({ page, limit: 10 });
      setNotifItems((prev) => (append ? [...prev, ...(data.notifications || [])] : (data.notifications || [])));
      setUnreadCount(data.unreadCount || 0);
      setNotifHasMore(Boolean(data.hasMore));
      setNotifPage(page);
    } catch (e) {
      console.error('Navbar notification load error:', e);
    } finally {
      setNotifLoading(false);
    }
  };

  // Fetch unread count + promo alert on mount and poll every 60s
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function refreshCounts() {
      try {
        const cnt = await notificationsApi.unreadCount();
        if (!cancelled) setUnreadCount(cnt);
      } catch {}
      try {
        const { data } = await supabase
          .from('promo_codes')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1);
        if (!cancelled && data && data.length > 0) {
          const promo = data[0];
          const val = parseFloat(promo.discount_percentage) || 0;
          const isDays = val < 0;
          const benefit = isDays
            ? `${Math.round(Math.abs(val))} Days Free Access`
            : (val === 100 ? '100% Free Full Access' : `${val}% Discount`);
          setActivePromo({ ...promo, benefit });
        }
      } catch {}
    }
    refreshCounts();
    const timer = setInterval(refreshCounts, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user]);

  useEffect(() => {
    if (showNotifications && user) {
      loadNotifications(1, false);
    }
  }, [showNotifications, user]);

  const handleMarkOneRead = async (n) => {
    if (n.is_read) return;
    setNotifItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    setUnreadCount((c) => Math.max(0, c - 1));
    try { await notificationsApi.markRead(n.id); } catch {}
  };

  const handleDeleteOne = async (id, wasUnread) => {
    setNotifItems((prev) => prev.filter((x) => x.id !== id));
    if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    try { await notificationsApi.remove(id); } catch {}
  };

  const handleMarkAllRead = async () => {
    if (activePromo?.code) {
      localStorage.setItem('samu_read_promo_' + activePromo.code, 'true');
    }
    setNotifItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnreadCount(0);
    try { await notificationsApi.markAllRead(); } catch {}
  };

  const handleClearAllNotifs = async () => {
    setNotifItems([]);
    setUnreadCount(0);
    setNotifHasMore(false);
    try { await notificationsApi.clearAll(); } catch {}
  };

  const renderNotifIcon = (type) => {
    if (type === 'content_updates') return <BookOpen size={15} color="#047857" />;
    if (type?.includes('subscription') || type?.includes('payment')) return <Crown size={15} color="#B45309" />;
    if (type === 'quiz_battle') return <Swords size={15} color="#7E22CE" />;
    if (type === 'account_security') return <ShieldAlert size={15} color="#BE123C" />;
    return <Megaphone size={15} color="#0369A1" />;
  };

  const isSuper = isSuperAdmin || user?.email?.toLowerCase() === 'mohd6396889713@gmail.com' || profile?.role === 'admin';
  const displayName = user?.user_metadata?.full_name || profile?.name || (isSuper ? 'Sameer Ahmad' : (profile?.full_name || user?.email || 'M'));
  const avatarUrl = user?.user_metadata?.avatar_url || profile?.avatar_url || '';
  const initial = displayName[0]?.toUpperCase() || (isSuper ? 'S' : 'M');

  const getAdminUrl = () => {
    if (typeof window === 'undefined') return '/admin/';
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'http://localhost:5174';
    }
    const origin = window.location.origin;
    const pathname = window.location.pathname.replace(/\/$/, '');
    return `${origin}${pathname}/admin/`;
  };
  const adminPanelUrl = getAdminUrl();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <nav className={styles.nav}>
      <div className={styles.inner}>
        {/* Brand Logo */}
        <Link to={user ? '/home' : '/'} className={styles.brand}>
          <div className={styles.logo}>
            <Stethoscope size={19} color="#FFFFFF" strokeWidth={2.4} />
          </div>
          <span className={styles.brandName}>SAMU <span className={styles.brandAccent}>MCQs</span></span>
        </Link>

        {/* Desktop Nav Links */}
        <div className={styles.navLinks}>
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              className={`${styles.navLink} ${location.pathname === link.to ? styles.activeLink : ''}`}
            >
              {link.label}
              {link.badge && (
                <span
                  className={
                    link.badge === 'LIVE'
                      ? styles.badgeLive
                      : link.badge === 'AI'
                        ? styles.badgeAi
                        : styles.badgeNew
                  }
                >
                  {link.badge}
                </span>
              )}
            </Link>
          ))}
        </div>

        {/* Right Actions */}
        <div className={styles.actions}>
          <button
            type="button"
            onClick={toggleTheme}
            className={styles.themeToggleBtn}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {user ? (
            <>
              {isSuper && (
                <Link 
                  to="/admin"
                  className={styles.adminNavPill}
                  title="Open Super Admin Panel"
                >
                  <Shield size={14} />
                  <span className={styles.adminNavText}>Admin Panel</span>
                </Link>
              )}
              {/* Notifications Popover */}
              <div className={styles.bellWrap} ref={notifRef}>
                <button 
                  className={styles.bellBtn} 
                  title="Notifications"
                  onClick={() => setShowNotifications(prev => !prev)}
                  style={{ position: 'relative' }}
                >
                  <Bell size={18} />
                  {unreadCount > 0 && (
                    <span
                      style={{
                        position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16,
                        padding: '0 4px', borderRadius: 999, background: '#EF4444', color: '#fff',
                        fontSize: 10, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className={styles.notificationDropdown}>
                    <div className={styles.notifHeader}>
                      <div className={styles.notifTitleBox}>
                        <h4 className={styles.notifTitle}>Notifications</h4>
                        {unreadCount > 0 && (
                          <span className={styles.notifBadge}>{unreadCount} New</span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {unreadCount > 0 && (
                          <button onClick={handleMarkAllRead} className={styles.notifMarkAllBtn} title="Mark all as read">
                            <CheckCheck size={12} /> All read
                          </button>
                        )}
                        {notifItems.length > 0 && (
                          <button
                            onClick={handleClearAllNotifs}
                            className={styles.notifMarkAllBtn}
                            style={{ color: '#BE123C', borderColor: '#FECDD3' }}
                            title="Clear all"
                          >
                            <Trash2 size={12} /> Clear
                          </button>
                        )}
                      </div>
                    </div>

                    <div className={styles.notifList}>
                      {activePromo && (
                        <div className={styles.notifItem}>
                          <div className={styles.notifIconBox}>
                            <Gift size={18} color="#0284C7" />
                          </div>
                          <div className={styles.notifContent}>
                            <div className={styles.notifItemHeader}>
                              <span className={styles.notifItemTag}>SPECIAL OFFER</span>
                              <span className={styles.notifTime}>Active</span>
                            </div>
                            <div className={styles.notifItemTitle}>
                              New Coupon Code: <strong>{activePromo.code}</strong>
                            </div>
                            <div className={styles.notifItemBody}>
                              Use code <strong>{activePromo.code}</strong> on Plans page to get <strong>{activePromo.benefit}</strong>!
                            </div>
                            <Link
                              to={`/subscribe?code=${activePromo.code}`}
                              onClick={() => setShowNotifications(false)}
                              className={styles.notifActionBtn}
                            >
                              Redeem Coupon →
                            </Link>
                          </div>
                        </div>
                      )}

                      {notifLoading ? (
                        <div style={{ padding: 20, textAlign: 'center', fontSize: 12.5, color: '#64748B' }}>
                          Loading notifications...
                        </div>
                      ) : notifItems.length === 0 ? (
                        <div style={{ padding: '24px 16px', textAlign: 'center', color: '#64748B', fontSize: 12.5 }}>
                          <Inbox size={26} color="#94A3B8" style={{ marginBottom: 6 }} />
                          <div style={{ fontWeight: 700, color: '#334155' }}>No notifications yet</div>
                          <div>You're all caught up!</div>
                        </div>
                      ) : (
                        groupNotificationsByDate(notifItems).map(([groupLabel, groupList]) => (
                          <div key={groupLabel}>
                            <div style={{ padding: '6px 14px 4px', fontSize: 10.5, fontWeight: 800, color: '#64748B', textTransform: 'uppercase', background: '#F8FAFC' }}>
                              {groupLabel}
                            </div>
                            {groupList.map((n) => {
                              const meta = getCategoryMeta(n.type);
                              return (
                                <div key={n.id} className={`${styles.notifItem} ${!n.is_read ? styles.notifItemUnread : ''}`}>
                                  <div className={styles.notifIconBox} style={{ background: meta.bg }}>
                                    {renderNotifIcon(n.type)}
                                  </div>
                                  <div className={styles.notifContent}>
                                    <div className={styles.notifItemHeader}>
                                      <span className={styles.notifItemTag} style={{ background: meta.bg, color: meta.color }}>
                                        {meta.label}
                                      </span>
                                      <span className={styles.notifTime}>
                                        {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                      </span>
                                    </div>
                                    <div className={styles.notifItemTitle}>{n.title}</div>
                                    <div className={styles.notifItemBody}>{n.body}</div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, gap: 6 }}>
                                      {n.data?.actionUrl ? (
                                        <Link
                                          to={n.data.actionUrl}
                                          onClick={() => { handleMarkOneRead(n); setShowNotifications(false); }}
                                          className={styles.notifActionBtn}
                                        >
                                          {n.data.actionText || 'Open'} →
                                        </Link>
                                      ) : <span />}
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                        {!n.is_read && (
                                          <button
                                            type="button"
                                            onClick={() => handleMarkOneRead(n)}
                                            style={{ background: 'transparent', border: 'none', color: '#0284C7', fontSize: 11, fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 2 }}
                                          >
                                            <Check size={11} /> Read
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteOne(n.id, !n.is_read)}
                                          style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: 2 }}
                                          title="Delete"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ))
                      )}

                      {notifHasMore && (
                        <div style={{ padding: 8, textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => loadNotifications(notifPage + 1, true)}
                            style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: 8, padding: '5px 12px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                          >
                            Load more
                          </button>
                        </div>
                      )}
                    </div>

                    <div style={{ padding: '8px 14px', borderTop: '1px solid #E2E8F0', textAlign: 'center', background: '#F8FAFC' }}>
                      <Link
                        to="/notifications"
                        onClick={() => setShowNotifications(false)}
                        style={{ fontSize: 12, fontWeight: 800, color: '#0284C7', textDecoration: 'none' }}
                      >
                        Open Full Notification Center →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
              <Link to="/profile" className={styles.avatarBtn} title="View Profile" style={{ overflow: 'hidden', padding: 0 }}>
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
                ) : (
                  initial
                )}
              </Link>
              <button onClick={handleSignOut} className={styles.logoutNavBtn} title="Sign Out">
                <LogOut size={15} />
                <span className={styles.logoutNavText}>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={styles.loginBtn}>Sign In</Link>
              <Link to="/register" className={styles.registerBtn}>Register Free</Link>
            </>
          )}

          {/* Mobile & Tablet Hamburger Toggle Button */}
          <button
            className={styles.menuToggleBtn}
            onClick={() => setMobileMenuOpen(prev => !prev)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer Menu */}
      {mobileMenuOpen && (
        <div className={styles.mobileDrawer}>
          <div className={styles.mobileDrawerLinks}>
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`${styles.mobileDrawerLink} ${location.pathname === link.to ? styles.mobileActiveLink : ''}`}
              >
                <span>{link.label}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {link.badge && (
                    <span className={link.badge === 'LIVE' ? styles.badgeLive : styles.badgeNew}>
                      {link.badge}
                    </span>
                  )}
                  <ChevronRight size={16} className={styles.mobileDrawerChev} />
                </div>
              </Link>
            ))}
            {isSuper && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className={styles.mobileDrawerAdminLink}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Shield size={16} />
                  <span>Super Admin Portal</span>
                </div>
                <ChevronRight size={16} />
              </Link>
            )}
            {user ? (
              <div className={styles.mobileDrawerUserRow}>
                <Link
                  to="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className={styles.mobileDrawerProfileLink}
                >
                  <div className={styles.avatarBtn}>{initial}</div>
                  <div className={styles.mobileUserInfoText}>
                    <div className={styles.mobileDrawerUserName}>{displayName}</div>
                    <div className={styles.mobileDrawerUserEmail}>{user.email}</div>
                  </div>
                </Link>
                <button
                  onClick={() => { setMobileMenuOpen(false); handleSignOut(); }}
                  className={styles.mobileLogoutBtn}
                  title="Sign Out"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <div className={styles.mobileAuthRow}>
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className={styles.loginBtn} style={{ textAlign: 'center', flex: 1 }}>Sign In</Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)} className={styles.registerBtn} style={{ textAlign: 'center', flex: 1 }}>Register Free</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
