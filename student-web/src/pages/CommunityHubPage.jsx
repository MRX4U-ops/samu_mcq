import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Users, Plus, Search, Heart, MessageSquare, ThumbsUp, Bug, Lightbulb,
  HelpCircle, BookOpen, Megaphone, Pin, Edit3, Trash2, Flag, ShieldBan,
  Send, X, Image as ImageIcon, Award, CheckCircle2, Clock, Flame, Sparkles,
  ChevronUp, CornerDownRight, AlertTriangle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import Footer from '../components/Footer';
import styles from './CommunityHubPage.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

const CATEGORIES = [
  { id: 'all', label: 'All', icon: Users },
  { id: 'general', label: 'General Discussion', icon: MessageSquare },
  { id: 'suggestion', label: 'Suggestions', icon: Sparkles },
  { id: 'feature_request', label: 'Feature Requests', icon: Lightbulb },
  { id: 'bug_report', label: 'Bug Reports', icon: Bug },
  { id: 'help_support', label: 'Help & Support', icon: HelpCircle },
  { id: 'academic', label: 'Academic Discussion', icon: BookOpen },
];

const SORTS = [
  { id: 'latest', label: 'Latest' },
  { id: 'popular', label: 'Most Popular' },
  { id: 'discussed', label: 'Most Discussed' },
  { id: 'most_voted', label: 'Most Voted' },
  { id: 'unanswered', label: 'Unanswered' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'resolved', label: 'Resolved' },
];

const DATE_RANGES = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
];

const CAT_META = {
  general: { label: 'General Discussion', bg: '#EFF6FF', color: '#1D4ED8' },
  suggestion: { label: 'Suggestion', bg: '#F5F3FF', color: '#6D28D9' },
  feature_request: { label: 'Feature Request', bg: '#FEF3C7', color: '#B45309' },
  bug_report: { label: 'Bug Report', bg: '#FEF2F2', color: '#B91C1C' },
  help_support: { label: 'Help & Support', bg: '#ECFDF5', color: '#047857' },
  academic: { label: 'Academic Discussion', bg: '#F0F9FF', color: '#0369A1' },
};

const BUG_STATUS_STYLE = {
  Submitted: { bg: '#F1F5F9', color: '#475569' },
  'Under Review': { bg: '#FEF3C7', color: '#B45309' },
  Confirmed: { bg: '#DBEAFE', color: '#1D4ED8' },
  'In Progress': { bg: '#E0E7FF', color: '#4338CA' },
  Fixed: { bg: '#DCFCE7', color: '#15803D' },
  Rejected: { bg: '#FEE2E2', color: '#B91C1C' },
};

function timeAgo(iso) {
  if (!iso) return '';
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Avatar({ name, url, size = 38 }) {
  const initial = (name || 'S').trim().charAt(0).toUpperCase();
  if (url) {
    return (
      <img
        src={url}
        alt={name}
        className={styles.avatarImg}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div className={styles.avatarFallback} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial}
    </div>
  );
}

export default function CommunityHubPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [posts, setPosts] = useState([]);
  const [sidebar, setSidebar] = useState({
    mostRequestedFeatures: [],
    trendingDiscussions: [],
    activeMembers: [],
    announcements: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('latest');
  const [dateRange, setDateRange] = useState('all');
  const [search, setSearch] = useState('');
  const [showDrafts, setShowDrafts] = useState(false);

  // Composer Modal
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'general',
    tags: '',
    pageFeature: '',
    deviceType: navigator.userAgent.includes('Mobile') ? 'Mobile Browser' : 'Desktop Browser',
    browserVersion: navigator.userAgent.slice(0, 60),
    stepsToReproduce: '',
    attachments: [],
  });
  const [submitting, setSubmitting] = useState(false);
  const [composerError, setComposerError] = useState('');

  // Comments Drawer / Expanded Post
  const [openPostId, setOpenPostId] = useState(searchParams.get('post') || null);
  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [replyTarget, setReplyTarget] = useState(null); // { postId, parentId, authorName }
  const [editingComment, setEditingComment] = useState(null); // { id, content }

  // Report & Profile Modals
  const [reportModal, setReportModal] = useState(null); // { targetType, targetId }
  const [reportReason, setReportReason] = useState('');
  const [studentProfileModal, setStudentProfileModal] = useState(null);
  const [toast, setToast] = useState('');

  const socketRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const getToken = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || '';
  }, []);

  const authFetch = useCallback(async (path, options = {}) => {
    const token = await getToken();
    const res = await fetch(`${API_BASE_URL}/api/community${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }, [getToken]);

  const loadSidebar = useCallback(async () => {
    try {
      const data = await authFetch('/sidebar');
      setSidebar(data);
    } catch {}
  }, [authFetch]);

  const loadFeed = useCallback(async (pageNum = 1, append = false) => {
    if (!append) setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        category,
        sort,
        dateRange,
        search,
        drafts: String(showDrafts),
        page: String(pageNum),
        limit: '15',
      });
      const data = await authFetch(`/feed?${params.toString()}`);
      setPosts((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
      setPage(data.page || 1);
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch, category, sort, dateRange, search, showDrafts]);

  const loadComments = useCallback(async (postId) => {
    try {
      const data = await authFetch(`/posts/${postId}`);
      setCommentsByPost((prev) => ({ ...prev, [postId]: data.comments || [] }));
      if (data.post) {
        setPosts((prev) => {
          const exists = prev.some((p) => p.id === data.post.id);
          return exists ? prev.map((p) => (p.id === data.post.id ? data.post : p)) : [data.post, ...prev];
        });
      }
    } catch {}
  }, [authFetch]);

  useEffect(() => {
    loadFeed(1, false);
  }, [loadFeed]);

  useEffect(() => {
    loadSidebar();
  }, [loadSidebar]);

  useEffect(() => {
    if (openPostId) {
      loadComments(openPostId);
    }
  }, [openPostId, loadComments]);

  // Real-time Socket.IO subscription
  useEffect(() => {
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('community_join');
    });

    socket.on('community:post_created', (newPost) => {
      if (!showDrafts && (category === 'all' || category === newPost.category)) {
        setPosts((prev) => (prev.some((p) => p.id === newPost.id) ? prev : [newPost, ...prev]));
      }
      loadSidebar();
    });

    socket.on('community:post_updated', (updated) => {
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated, likedByMe: p.likedByMe, votedByMe: p.votedByMe } : p)));
      loadSidebar();
    });

    socket.on('community:bug_updated', (updated) => {
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated, likedByMe: p.likedByMe, votedByMe: p.votedByMe } : p)));
    });

    socket.on('community:post_deleted', ({ id }) => {
      setPosts((prev) => prev.filter((p) => p.id !== id));
      loadSidebar();
    });

    socket.on('community:reaction_updated', ({ postId, likeCount }) => {
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, likeCount } : p)));
    });

    socket.on('community:vote_updated', ({ postId, voteCount }) => {
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, voteCount } : p)));
      loadSidebar();
    });

    socket.on('community:comment_created', ({ postId, commentCount, comment }) => {
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, commentCount } : p)));
      setCommentsByPost((prev) => {
        if (!prev[postId]) return prev;
        if (prev[postId].some((c) => c.id === comment.id)) return prev;
        return { ...prev, [postId]: [...prev[postId], comment] };
      });
    });

    socket.on('community:comment_updated', ({ postId, comment }) => {
      setCommentsByPost((prev) => {
        if (!prev[postId]) return prev;
        return {
          ...prev,
          [postId]: prev[postId].map((c) => (c.id === comment.id ? { ...c, ...comment } : c)),
        };
      });
    });

    socket.on('community:comment_deleted', ({ postId, commentId, commentCount }) => {
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, commentCount } : p)));
      setCommentsByPost((prev) => {
        if (!prev[postId]) return prev;
        return { ...prev, [postId]: prev[postId].filter((c) => c.id !== commentId) };
      });
    });

    socket.on('community:announcement_created', (ann) => {
      setSidebar((prev) => ({
        ...prev,
        announcements: [ann, ...(prev.announcements || [])].slice(0, 4),
      }));
    });

    return () => {
      socket.disconnect();
    };
  }, [category, showDrafts, loadSidebar]);

  const handleImagePick = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    for (const f of files) {
      if (f.size > 5 * 1024 * 1024) {
        setComposerError('Each screenshot must be under 5 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setForm((prev) => ({
          ...prev,
          attachments: [
            ...prev.attachments.slice(0, 2),
            { fileName: f.name, mimeType: f.type || 'image/png', base64Data: reader.result },
          ],
        }));
      };
      reader.readAsDataURL(f);
    }
  };

  const openNewComposer = (presetCategory = 'general') => {
    setEditingPost(null);
    setComposerError('');
    setForm({
      title: '',
      description: '',
      category: presetCategory,
      tags: '',
      pageFeature: '',
      deviceType: navigator.userAgent.includes('Mobile') ? 'Mobile Browser' : 'Desktop Browser',
      browserVersion: navigator.userAgent.slice(0, 60),
      stepsToReproduce: '',
      attachments: [],
    });
    setComposerOpen(true);
  };

  const openEditComposer = (post) => {
    setEditingPost(post);
    setComposerError('');
    setForm({
      title: post.title,
      description: post.description,
      category: post.category,
      tags: (post.tags || []).join(', '),
      pageFeature: post.bugMeta?.pageFeature || '',
      deviceType: post.bugMeta?.deviceType || '',
      browserVersion: post.bugMeta?.browserVersion || '',
      stepsToReproduce: post.bugMeta?.stepsToReproduce || '',
      attachments: [],
    });
    setComposerOpen(true);
  };

  const handleSavePost = async (status = 'published') => {
    setComposerError('');
    setSubmitting(true);
    try {
      if (editingPost) {
        const updated = await authFetch(`/posts/${editingPost.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: form.title,
            description: form.description,
            status,
          }),
        });
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        showToast(status === 'draft' ? 'Draft updated' : 'Post updated!');
      } else {
        const created = await authFetch('/posts', {
          method: 'POST',
          body: JSON.stringify({ ...form, status }),
        });
        if (status === 'published' && !showDrafts) {
          setPosts((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]));
        }
        showToast(status === 'draft' ? 'Saved to drafts' : 'Published to Community Hub!');
      }
      setComposerOpen(false);
      loadSidebar();
    } catch (err) {
      setComposerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('Delete this post permanently?')) return;
    try {
      await authFetch(`/posts/${postId}`, { method: 'DELETE' });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      showToast('Post deleted');
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleReact = async (postId) => {
    try {
      const res = await authFetch(`/posts/${postId}/react`, { method: 'POST' });
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likeCount: res.likeCount, likedByMe: res.likedByMe } : p))
      );
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleVote = async (postId) => {
    try {
      const res = await authFetch(`/posts/${postId}/vote`, { method: 'POST' });
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, voteCount: res.voteCount, votedByMe: res.votedByMe } : p))
      );
      loadSidebar();
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleAddComment = async (postId) => {
    const content = (commentInputs[postId] || '').trim();
    if (!content) return;
    try {
      const parentId = replyTarget && replyTarget.postId === postId ? replyTarget.parentId : null;
      const created = await authFetch(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content, parentId }),
      });
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
      setReplyTarget(null);
      setCommentsByPost((prev) => {
        const list = prev[postId] || [];
        return list.some((c) => c.id === created.id) ? prev : { ...prev, [postId]: [...list, created] };
      });
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleSaveCommentEdit = async (postId) => {
    if (!editingComment) return;
    try {
      const updated = await authFetch(`/comments/${editingComment.id}`, {
        method: 'PUT',
        body: JSON.stringify({ content: editingComment.content }),
      });
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).map((c) => (c.id === updated.id ? { ...c, ...updated } : c)),
      }));
      setEditingComment(null);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteComment = async (postId, commentId) => {
    try {
      await authFetch(`/comments/${commentId}`, { method: 'DELETE' });
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).filter((c) => c.id !== commentId),
      }));
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleLikeComment = async (postId, commentId) => {
    try {
      const res = await authFetch(`/comments/${commentId}/like`, { method: 'POST' });
      setCommentsByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] || []).map((c) =>
          c.id === commentId ? { ...c, likeCount: res.likeCount, likedByMe: res.likedByMe } : c
        ),
      }));
    } catch {}
  };

  const handleSubmitReport = async () => {
    if (!reportModal || !reportReason.trim()) return;
    try {
      await authFetch('/reports', {
        method: 'POST',
        body: JSON.stringify({ ...reportModal, reason: reportReason }),
      });
      setReportModal(null);
      setReportReason('');
      showToast('Report submitted to moderators.');
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleBlockUser = async (targetUserId, targetName) => {
    if (!window.confirm(`Mute/block ${targetName} from your Community Hub feed?`)) return;
    try {
      await authFetch('/block', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      setPosts((prev) => prev.filter((p) => p.authorId !== targetUserId));
      showToast(`${targetName} muted from your feed.`);
    } catch (err) {
      showToast(err.message);
    }
  };

  const openStudentProfile = async (userId) => {
    try {
      const data = await authFetch(`/profile/${userId}`);
      setStudentProfileModal(data);
    } catch (err) {
      showToast(err.message);
    }
  };

  const renderCommentTree = (postId, commentsList, parentId = null) => {
    const branch = commentsList.filter((c) => (c.parentId || null) === parentId);
    if (branch.length === 0) return null;
    return branch.map((c) => (
      <div key={c.id} className={parentId ? styles.nestedComment : styles.commentItem}>
        <div className={styles.commentHead}>
          <button
            type="button"
            className={styles.authorBtn}
            onClick={() => openStudentProfile(c.authorId)}
          >
            <Avatar name={c.authorName} url={c.authorAvatar} size={26} />
            <span className={styles.commentAuthor}>{c.authorName}</span>
            {c.authorCourse && <span className={styles.coursePill}>{c.authorCourse}</span>}
          </button>
          <span className={styles.commentTime}>{timeAgo(c.createdAt)}</span>
        </div>

        {editingComment?.id === c.id ? (
          <div className={styles.editCommentRow}>
            <input
              type="text"
              value={editingComment.content}
              onChange={(e) => setEditingComment({ ...editingComment, content: e.target.value })}
              className={styles.commentInput}
            />
            <button type="button" className={styles.saveMiniBtn} onClick={() => handleSaveCommentEdit(postId)}>
              Save
            </button>
            <button type="button" className={styles.cancelMiniBtn} onClick={() => setEditingComment(null)}>
              Cancel
            </button>
          </div>
        ) : (
          <p className={styles.commentText}>
            {c.content}
            {c.editedAt && <span className={styles.editedTag}> (edited)</span>}
          </p>
        )}

        <div className={styles.commentActions}>
          <button
            type="button"
            className={`${styles.miniAction} ${c.likedByMe ? styles.miniActionActive : ''}`}
            onClick={() => handleLikeComment(postId, c.id)}
          >
            <ThumbsUp size={12} /> {c.likeCount || 0}
          </button>
          {(c.depth || 0) < 3 && (
            <button
              type="button"
              className={styles.miniAction}
              onClick={() => setReplyTarget({ postId, parentId: c.id, authorName: c.authorName })}
            >
              <CornerDownRight size={12} /> Reply
            </button>
          )}
          {user?.id === c.authorId ? (
            <>
              <button
                type="button"
                className={styles.miniAction}
                onClick={() => setEditingComment({ id: c.id, content: c.content })}
              >
                <Edit3 size={12} /> Edit
              </button>
              <button
                type="button"
                className={styles.miniActionDanger}
                onClick={() => handleDeleteComment(postId, c.id)}
              >
                <Trash2 size={12} /> Delete
              </button>
            </>
          ) : (
            <button
              type="button"
              className={styles.miniAction}
              onClick={() => setReportModal({ targetType: 'comment', targetId: c.id })}
            >
              <Flag size={12} /> Report
            </button>
          )}
        </div>

        {renderCommentTree(postId, commentsList, c.id)}
      </div>
    ));
  };

  return (
    <div className={styles.page}>
      <Navbar />
      {toast && <div className={styles.toast}>{toast}</div>}

      <main className={styles.container}>
        {/* Hero / Top Section */}
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <div className={styles.heroBadge}>
              <Users size={15} />
              <span>INTERNAL STUDENT NETWORK</span>
            </div>
            <h1 className={styles.heroTitle}>SSMU COMMUNITY HUB</h1>
            <p className={styles.heroSub}>
              Connect • Discuss • Suggest • Improve — ask academic questions, vote on new features, and track bug fixes live.
            </p>
          </div>
          <div className={styles.heroActions}>
            <button type="button" className={styles.createBtn} onClick={() => openNewComposer('general')}>
              <Plus size={18} />
              <span>+ Create New Post</span>
            </button>
          </div>
        </section>

        {/* Pinned Announcements */}
        {sidebar.announcements?.length > 0 && (
          <section className={styles.announcementsStrip}>
            {sidebar.announcements.slice(0, 2).map((ann) => (
              <div key={ann.id} className={styles.announcementCard}>
                <div className={styles.announcementHead}>
                  <span className={styles.announcementPill}>
                    <Megaphone size={13} /> {ann.category || 'Announcement'}
                  </span>
                  {ann.pinned && (
                    <span className={styles.pinTag}>
                      <Pin size={12} /> Pinned
                    </span>
                  )}
                </div>
                <h3>{ann.title}</h3>
                <p>{ann.message}</p>
              </div>
            ))}
          </section>
        )}

        {/* Search + Category Pills */}
        <section className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={16} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search discussions, BUG-2026-..., feature requests, comments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
            {search && (
              <button type="button" className={styles.clearBtn} onClick={() => setSearch('')}>
                <X size={14} />
              </button>
            )}
          </div>

          <div className={styles.filterGroup}>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className={styles.select}>
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
            <select value={dateRange} onChange={(e) => setDateRange(e.target.value)} className={styles.select}>
              {DATE_RANGES.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
            <button
              type="button"
              className={`${styles.draftsBtn} ${showDrafts ? styles.draftsBtnActive : ''}`}
              onClick={() => setShowDrafts((v) => !v)}
            >
              My Drafts
            </button>
          </div>
        </section>

        {/* Category Navigation */}
        <nav className={styles.categoryTabs}>
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                className={`${styles.catTab} ${category === cat.id && !showDrafts ? styles.catTabActive : ''}`}
                onClick={() => {
                  setShowDrafts(false);
                  setCategory(cat.id);
                }}
              >
                <Icon size={15} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main 2-Column Layout */}
        <div className={styles.mainLayout}>
          <div className={styles.feedCol}>
            {error && (
              <div className={styles.errorBanner}>
                <AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            {loading ? (
              <div className={styles.loadingBox}>Loading community discussions...</div>
            ) : posts.length === 0 ? (
              <div className={styles.emptyBox}>
                <MessageSquare size={36} />
                <h3>{showDrafts ? 'No saved drafts yet' : 'No discussions found'}</h3>
                <p>Start the conversation — share an idea, ask a question, or report an issue.</p>
                <button type="button" className={styles.createBtn} onClick={() => openNewComposer(category === 'all' ? 'general' : category)}>
                  <Plus size={16} /> Create First Post
                </button>
              </div>
            ) : (
              posts.map((post) => {
                const cMeta = CAT_META[post.category] || CAT_META.general;
                const bugStyle = post.bugMeta ? BUG_STATUS_STYLE[post.bugMeta.bugStatus] || BUG_STATUS_STYLE.Submitted : null;
                const isExpanded = openPostId === post.id;
                const postComments = commentsByPost[post.id] || [];

                return (
                  <article key={post.id} className={`${styles.postCard} ${post.pinned ? styles.postCardPinned : ''}`}>
                    <div className={styles.postHeader}>
                      <button
                        type="button"
                        className={styles.authorBtn}
                        onClick={() => openStudentProfile(post.authorId)}
                      >
                        <Avatar name={post.authorName} url={post.authorAvatar} size={40} />
                        <div className={styles.authorMeta}>
                          <div className={styles.authorNameRow}>
                            <span className={styles.authorName}>{post.authorName}</span>
                            {post.authorCourse && <span className={styles.coursePill}>{post.authorCourse}</span>}
                          </div>
                          <span className={styles.postTime}>
                            <Clock size={12} /> {timeAgo(post.createdAt)}
                            {post.editedAt && ' · edited'}
                          </span>
                        </div>
                      </button>

                      <div className={styles.postBadges}>
                        {post.pinned && (
                          <span className={styles.pinTag}>
                            <Pin size={12} /> Pinned
                          </span>
                        )}
                        <span className={styles.catBadge} style={{ background: cMeta.bg, color: cMeta.color }}>
                          {cMeta.label}
                        </span>
                      </div>
                    </div>

                    <div className={styles.postBodyRow}>
                      {post.category === 'feature_request' && (
                        <button
                          type="button"
                          className={`${styles.voteBox} ${post.votedByMe ? styles.voteBoxActive : ''}`}
                          onClick={() => handleVote(post.id)}
                          title={post.votedByMe ? 'Remove vote' : 'Vote for this feature'}
                        >
                          <ChevronUp size={18} />
                          <span>{post.voteCount || 0}</span>
                          <small>Votes</small>
                        </button>
                      )}

                      <div className={styles.postContent}>
                        <div className={styles.titleRow}>
                          <h2 className={styles.postTitle}>{post.title}</h2>
                          {post.bugMeta && (
                            <div className={styles.bugMetaPills}>
                              <span className={styles.bugIdPill}>{post.bugMeta.reportId}</span>
                              <span
                                className={styles.bugStatusPill}
                                style={{ background: bugStyle.bg, color: bugStyle.color }}
                              >
                                {post.bugMeta.bugStatus}
                              </span>
                            </div>
                          )}
                          {post.featureMeta?.devStatus && post.featureMeta.devStatus !== 'Submitted' && (
                            <span className={styles.devStatusPill}>{post.featureMeta.devStatus}</span>
                          )}
                        </div>

                        <p className={styles.postDesc}>{post.description}</p>

                        {post.bugMeta && (post.bugMeta.pageFeature || post.bugMeta.stepsToReproduce) && (
                          <div className={styles.bugDetailsBox}>
                            {post.bugMeta.pageFeature && (
                              <div><strong>Page / Feature:</strong> {post.bugMeta.pageFeature}</div>
                            )}
                            {post.bugMeta.deviceType && (
                              <div><strong>Device:</strong> {post.bugMeta.deviceType}</div>
                            )}
                            {post.bugMeta.stepsToReproduce && (
                              <div><strong>Steps to Reproduce:</strong> {post.bugMeta.stepsToReproduce}</div>
                            )}
                            {post.bugMeta.resolutionMessage && (
                              <div className={styles.resolutionNote}>
                                <CheckCircle2 size={14} />
                                <span><strong>Resolution:</strong> {post.bugMeta.resolutionMessage}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {post.attachments?.length > 0 && (
                          <div className={styles.attachmentsGrid}>
                            {post.attachments.map((att) => (
                              <a
                                key={att.key}
                                href={`${API_BASE_URL}/api/community/attachment?key=${encodeURIComponent(att.key)}`}
                                target="_blank"
                                rel="noreferrer"
                                className={styles.attachmentLink}
                              >
                                <img
                                  src={`${API_BASE_URL}/api/community/attachment?key=${encodeURIComponent(att.key)}`}
                                  alt={att.fileName}
                                  className={styles.attachmentImg}
                                />
                              </a>
                            ))}
                          </div>
                        )}

                        {post.tags?.length > 0 && (
                          <div className={styles.tagsRow}>
                            {post.tags.map((t) => (
                              <span key={t} className={styles.tagPill}>#{t}</span>
                            ))}
                          </div>
                        )}

                        {post.officialReply && (
                          <div className={styles.officialReply}>
                            <strong>Official Admin Reply</strong>
                            <p>{post.officialReply.message}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className={styles.postActions}>
                      <button
                        type="button"
                        className={`${styles.actionBtn} ${post.likedByMe ? styles.actionBtnLiked : ''}`}
                        onClick={() => handleReact(post.id)}
                      >
                        <Heart size={15} fill={post.likedByMe ? 'currentColor' : 'none'} />
                        <span>{post.likeCount || 0}</span>
                      </button>

                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => {
                          if (isExpanded) {
                            setOpenPostId(null);
                          } else {
                            setOpenPostId(post.id);
                            setSearchParams({ post: post.id });
                          }
                        }}
                      >
                        <MessageSquare size={15} />
                        <span>{post.commentCount || 0} Comments</span>
                      </button>

                      {user?.id === post.authorId ? (
                        <div className={styles.ownerActions}>
                          <button type="button" className={styles.actionBtn} onClick={() => openEditComposer(post)}>
                            <Edit3 size={14} /> Edit
                          </button>
                          <button type="button" className={styles.actionBtnDanger} onClick={() => handleDeletePost(post.id)}>
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      ) : (
                        <div className={styles.ownerActions}>
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => setReportModal({ targetType: 'post', targetId: post.id })}
                          >
                            <Flag size={14} /> Report
                          </button>
                          <button
                            type="button"
                            className={styles.actionBtn}
                            onClick={() => handleBlockUser(post.authorId, post.authorName)}
                            title="Mute user"
                          >
                            <ShieldBan size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Comments Thread */}
                    {isExpanded && (
                      <div className={styles.commentsSection}>
                        {replyTarget?.postId === post.id && (
                          <div className={styles.replyBanner}>
                            <span>Replying to <strong>@{replyTarget.authorName}</strong></span>
                            <button type="button" onClick={() => setReplyTarget(null)}>Cancel</button>
                          </div>
                        )}
                        <div className={styles.commentComposer}>
                          <input
                            type="text"
                            placeholder="Write a comment or @mention a student..."
                            value={commentInputs[post.id] || ''}
                            onChange={(e) => setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleAddComment(post.id);
                            }}
                            className={styles.commentInput}
                          />
                          <button type="button" className={styles.sendCommentBtn} onClick={() => handleAddComment(post.id)}>
                            <Send size={15} />
                          </button>
                        </div>

                        <div className={styles.commentsList}>
                          {postComments.length === 0 ? (
                            <p className={styles.noComments}>No comments yet. Be the first to reply!</p>
                          ) : (
                            renderCommentTree(post.id, postComments, null)
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}

            {hasMore && (
              <div className={styles.loadMoreWrap}>
                <button type="button" className={styles.loadMoreBtn} onClick={() => loadFeed(page + 1, true)}>
                  Load More Discussions
                </button>
              </div>
            )}
          </div>

          {/* Right Sidebar */}
          <aside className={styles.sidebarCol}>
            {/* Most Requested Features */}
            <div className={styles.sideCard}>
              <div className={styles.sideCardHead}>
                <Lightbulb size={16} color="#D97706" />
                <h3>Most Requested Features</h3>
              </div>
              {sidebar.mostRequestedFeatures?.length === 0 ? (
                <p className={styles.sideEmpty}>No feature requests yet.</p>
              ) : (
                <div className={styles.sideList}>
                  {sidebar.mostRequestedFeatures.map((f) => (
                    <div key={f.id} className={styles.sideFeatureItem} onClick={() => { setCategory('feature_request'); setOpenPostId(f.id); }}>
                      <span className={styles.sideVoteCount}>▲ {f.voteCount || 0}</span>
                      <span className={styles.sideFeatureTitle}>{f.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Trending Discussions */}
            <div className={styles.sideCard}>
              <div className={styles.sideCardHead}>
                <Flame size={16} color="#EA580C" />
                <h3>Trending Discussions</h3>
              </div>
              {sidebar.trendingDiscussions?.length === 0 ? (
                <p className={styles.sideEmpty}>No trending topics yet.</p>
              ) : (
                <div className={styles.sideList}>
                  {sidebar.trendingDiscussions.map((t) => (
                    <div key={t.id} className={styles.sideTrendItem} onClick={() => setOpenPostId(t.id)}>
                      <span className={styles.sideTrendTitle}>{t.title}</span>
                      <small>{t.likeCount || 0} likes · {t.commentCount || 0} comments</small>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Members */}
            <div className={styles.sideCard}>
              <div className={styles.sideCardHead}>
                <Award size={16} color="#2563EB" />
                <h3>Active Contributors</h3>
              </div>
              {sidebar.activeMembers?.length === 0 ? (
                <p className={styles.sideEmpty}>Be the first contributor!</p>
              ) : (
                <div className={styles.sideList}>
                  {sidebar.activeMembers.map((m) => (
                    <button key={m.id} type="button" className={styles.sideMemberBtn} onClick={() => openStudentProfile(m.id)}>
                      <Avatar name={m.name} url={m.avatarUrl} size={30} />
                      <div className={styles.sideMemberInfo}>
                        <span>{m.name}</span>
                        {m.course && <small>{m.course}</small>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Post Composer Modal */}
      {composerOpen && (
        <div className={styles.modalBackdrop} onClick={() => setComposerOpen(false)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <h2>{editingPost ? 'Edit Post' : 'Create New Post'}</h2>
              <button type="button" className={styles.closeIconBtn} onClick={() => setComposerOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {composerError && <div className={styles.modalError}>{composerError}</div>}

            <div className={styles.modalBody}>
              {!editingPost && (
                <label className={styles.field}>
                  <span>Category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                  >
                    {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className={styles.field}>
                <span>{form.category === 'bug_report' ? 'Error Title' : 'Post Title'}</span>
                <input
                  type="text"
                  placeholder="Write a clear, descriptive title..."
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>

              <label className={styles.field}>
                <span>{form.category === 'bug_report' ? 'Problem Description' : 'Description'}</span>
                <textarea
                  rows={5}
                  placeholder="Share details, questions, or @mention another student..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </label>

              {form.category === 'bug_report' && !editingPost && (
                <div className={styles.bugFieldsGrid}>
                  <label className={styles.field}>
                    <span>Page or Feature</span>
                    <input
                      type="text"
                      placeholder="e.g. Quiz Page, Battle Lobby"
                      value={form.pageFeature}
                      onChange={(e) => setForm({ ...form, pageFeature: e.target.value })}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Device Type</span>
                    <input
                      type="text"
                      value={form.deviceType}
                      onChange={(e) => setForm({ ...form, deviceType: e.target.value })}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Browser / App Version</span>
                    <input
                      type="text"
                      value={form.browserVersion}
                      onChange={(e) => setForm({ ...form, browserVersion: e.target.value })}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Steps to Reproduce</span>
                    <textarea
                      rows={2}
                      placeholder="1. Open... 2. Click..."
                      value={form.stepsToReproduce}
                      onChange={(e) => setForm({ ...form, stepsToReproduce: e.target.value })}
                    />
                  </label>
                </div>
              )}

              {!editingPost && (
                <>
                  <label className={styles.field}>
                    <span>Tags (comma-separated, optional)</span>
                    <input
                      type="text"
                      placeholder="anatomy, quiz, ui"
                      value={form.tags}
                      onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    />
                  </label>

                  <div className={styles.field}>
                    <span>Screenshot / Image Attachment (optional, max 3)</span>
                    <label className={styles.uploadBtn}>
                      <ImageIcon size={16} />
                      <span>Choose Image(s)</span>
                      <input type="file" accept="image/*" multiple hidden onChange={handleImagePick} />
                    </label>
                    {form.attachments.length > 0 && (
                      <div className={styles.previewRow}>
                        {form.attachments.map((att, idx) => (
                          <div key={idx} className={styles.previewItem}>
                            <img src={att.base64Data} alt={att.fileName} />
                            <button
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  attachments: prev.attachments.filter((_, i) => i !== idx),
                                }))
                              }
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className={styles.modalFoot}>
              <button type="button" className={styles.cancelBtn} onClick={() => setComposerOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className={styles.draftBtn}
                disabled={submitting}
                onClick={() => handleSavePost('draft')}
              >
                Save Draft
              </button>
              <button
                type="button"
                className={styles.publishBtn}
                disabled={submitting}
                onClick={() => handleSavePost('published')}
              >
                {submitting ? 'Saving...' : 'Publish Post'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportModal && (
        <div className={styles.modalBackdrop} onClick={() => setReportModal(null)}>
          <div className={styles.smallModal} onClick={(e) => e.stopPropagation()}>
            <h3>Report Content</h3>
            <p>Help keep SSMU Community Hub safe and respectful.</p>
            <textarea
              rows={3}
              placeholder="Explain why you are reporting this content..."
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className={styles.reportInput}
            />
            <div className={styles.modalFoot}>
              <button type="button" className={styles.cancelBtn} onClick={() => setReportModal(null)}>
                Cancel
              </button>
              <button type="button" className={styles.publishBtn} onClick={handleSubmitReport}>
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Community Profile Modal */}
      {studentProfileModal && (
        <div className={styles.modalBackdrop} onClick={() => setStudentProfileModal(null)}>
          <div className={styles.smallModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.profileModalHead}>
              <Avatar name={studentProfileModal.name} url={studentProfileModal.avatarUrl} size={56} />
              <div>
                <h3>{studentProfileModal.name}</h3>
                {studentProfileModal.course && <span className={styles.coursePill}>{studentProfileModal.course}</span>}
                {studentProfileModal.joinedAt && (
                  <p className={styles.joinedText}>
                    Joined {new Date(studentProfileModal.joinedAt).toLocaleDateString()}
                  </p>
                )}
              </div>
            </div>
            <div className={styles.profileStatsGrid}>
              <div><strong>{studentProfileModal.postsCount}</strong><span>Posts</span></div>
              <div><strong>{studentProfileModal.commentsCount}</strong><span>Comments</span></div>
              <div><strong>{studentProfileModal.helpfulContributions}</strong><span>Helpful Score</span></div>
            </div>
            {studentProfileModal.badges?.length > 0 && (
              <div className={styles.badgesWrap}>
                {studentProfileModal.badges.map((b) => (
                  <span key={b} className={styles.repBadge}><Award size={12} /> {b}</span>
                ))}
              </div>
            )}
            <div className={styles.modalFoot}>
              <button type="button" className={styles.cancelBtn} onClick={() => setStudentProfileModal(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
      <BottomNav />
    </div>
  );
}
