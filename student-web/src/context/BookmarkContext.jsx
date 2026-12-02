import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Star, AlertCircle, RotateCw, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

const BookmarkContext = createContext(null);

export const CONTENT_TYPE_META = {
  mcq: { label: 'MCQ', plural: 'MCQs', color: '#4F46E5', bg: '#EEF2FF' },
  situational_task: { label: 'Situational Task', plural: 'Situational Tasks', color: '#7C3AED', bg: '#F5F3FF' },
  topic: { label: 'Topic', plural: 'Topics', color: '#0284C7', bg: '#E0F2FE' },
  master_topic: { label: 'Master Topic', plural: 'Master Topics', color: '#0369A1', bg: '#E0F2FE' },
  drug: { label: 'Drug', plural: 'Drugs', color: '#0D9488', bg: '#CCFBF1' },
  drug_classification: { label: 'Classification', plural: 'Classifications', color: '#0F766E', bg: '#CCFBF1' },
  pharmacology_note: { label: 'Pharmacology Note', plural: 'Pharmacology Notes', color: '#059669', bg: '#D1FAE5' },
  clinical_case: { label: 'Clinical Case', plural: 'Clinical Cases', color: '#D97706', bg: '#FEF3C7' },
  video: { label: 'Video', plural: 'Videos', color: '#DC2626', bg: '#FEE2E2' },
  study_note: { label: 'Study Note', plural: 'Notes', color: '#2563EB', bg: '#DBEAFE' },
  explanation: { label: 'Explanation', plural: 'Explanations', color: '#EA580C', bg: '#FFEDD5' },
  ai_response: { label: 'AI Response', plural: 'AI Responses', color: '#9333EA', bg: '#F3E8FF' },
  resource: { label: 'Resource', plural: 'Resources', color: '#475569', bg: '#F1F5F9' },
};

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function makeKey(contentType, contentId) {
  return `${String(contentType || '').toLowerCase()}::${String(contentId || '')}`;
}

export function BookmarkProvider({ children }) {
  const { user } = useAuth();
  const [bookmarks, setBookmarks] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const cacheKey = user?.id ? `samu_vault_cache_${user.id}` : null;

  const showToast = useCallback((nextToast) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(nextToast);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, nextToast?.type === 'error' ? 6000 : 3000);
  }, []);

  const writeCache = useCallback((nextBookmarks, nextFolders) => {
    if (!cacheKey) return;
    try {
      localStorage.setItem(cacheKey, JSON.stringify({
        bookmarks: nextBookmarks,
        folders: nextFolders,
        ts: Date.now(),
      }));
    } catch {}
  }, [cacheKey]);

  const refreshVault = useCallback(async () => {
    if (!user?.id) {
      setBookmarks([]);
      setFolders([]);
      setSyncError('');
      return;
    }
    setLoading(true);
    setSyncError('');
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/bookmarks`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to load bookmarks');
      const b = Array.isArray(data.bookmarks) ? data.bookmarks : [];
      const f = Array.isArray(data.folders) ? data.folders : [];
      setBookmarks(b);
      setFolders(f);
      writeCache(b, f);
    } catch (err) {
      setSyncError(err.message || 'Could not sync bookmarks');
    } finally {
      setLoading(false);
    }
  }, [user?.id, writeCache]);

  // Load cache immediately, then sync with backend on user change
  useEffect(() => {
    if (!user?.id) {
      setBookmarks([]);
      setFolders([]);
      setSyncError('');
      return;
    }
    if (cacheKey) {
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.bookmarks)) setBookmarks(parsed.bookmarks);
          if (Array.isArray(parsed.folders)) setFolders(parsed.folders);
        }
      } catch {}
    }
    refreshVault();
  }, [user?.id, cacheKey, refreshVault]);

  const bookmarkMap = useMemo(() => {
    const map = new Map();
    for (const b of bookmarks) {
      map.set(makeKey(b.content_type, b.content_id), b);
    }
    return map;
  }, [bookmarks]);

  const isBookmarked = useCallback((contentType, contentId) => {
    return bookmarkMap.has(makeKey(contentType, contentId));
  }, [bookmarkMap]);

  const getBookmark = useCallback((contentType, contentId) => {
    return bookmarkMap.get(makeKey(contentType, contentId)) || null;
  }, [bookmarkMap]);

  const toggleBookmark = useCallback(async (item) => {
    if (!user?.id) {
      showToast({ type: 'error', message: 'Please sign in to save bookmarks.' });
      return { ok: false };
    }
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/bookmarks/toggle`, {
        method: 'POST',
        headers,
        body: JSON.stringify(item),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update bookmark');

      if (data.bookmarked && data.bookmark) {
        setBookmarks((prev) => {
          const filtered = prev.filter((b) => b.id !== data.bookmark.id);
          const next = [data.bookmark, ...filtered];
          writeCache(next, folders);
          return next;
        });
        showToast({ type: 'success', message: 'Added to Bookmarks', actionRoute: '/bookmarks' });
        return { ok: true, bookmarked: true, bookmark: data.bookmark };
      } else {
        setBookmarks((prev) => {
          const next = prev.filter(
            (b) => !(b.content_type === item.content_type && b.content_id === String(item.content_id))
          );
          writeCache(next, folders);
          return next;
        });
        showToast({ type: 'info', message: 'Removed from Bookmarks' });
        return { ok: true, bookmarked: false };
      }
    } catch (err) {
      showToast({
        type: 'error',
        message: err.message || 'Could not save bookmark. Please try again.',
        retryItem: item,
      });
      return { ok: false, error: err.message };
    }
  }, [user?.id, folders, writeCache, showToast]);

  const updateBookmark = useCallback(async (id, patch) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/bookmarks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to update bookmark');
    setBookmarks((prev) => {
      const next = prev.map((b) => (b.id === id ? data.bookmark : b));
      writeCache(next, folders);
      return next;
    });
    return data.bookmark;
  }, [folders, writeCache]);

  const deleteBookmark = useCallback(async (id) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/bookmarks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to delete bookmark');
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      writeCache(next, folders);
      return next;
    });
    showToast({ type: 'info', message: 'Removed from Bookmarks' });
  }, [folders, writeCache, showToast]);

  const bulkAction = useCallback(async ({ action, ids, folderId }) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/bookmarks/bulk`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action, ids, folderId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Bulk action failed');
    await refreshVault();
    return data;
  }, [refreshVault]);

  const createFolder = useCallback(async (name) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/bookmarks/folders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to create folder');
    setFolders((prev) => {
      const next = [...prev, data.folder];
      writeCache(bookmarks, next);
      return next;
    });
    return data.folder;
  }, [bookmarks, writeCache]);

  const renameFolder = useCallback(async (folderId, name) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/bookmarks/folders/${encodeURIComponent(folderId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to rename folder');
    await refreshVault();
    return data.folder;
  }, [refreshVault]);

  const deleteFolder = useCallback(async (folderId) => {
    const headers = await getAuthHeaders();
    const res = await fetch(`${API_BASE_URL}/api/bookmarks/folders/${encodeURIComponent(folderId)}`, {
      method: 'DELETE',
      headers,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Failed to delete folder');
    await refreshVault();
    return data;
  }, [refreshVault]);

  const countsByType = useMemo(() => {
    const counts = {};
    for (const b of bookmarks) {
      counts[b.content_type] = (counts[b.content_type] || 0) + 1;
    }
    return counts;
  }, [bookmarks]);

  const countsByFolder = useMemo(() => {
    const counts = {};
    for (const b of bookmarks) {
      if (b.folder_id) counts[b.folder_id] = (counts[b.folder_id] || 0) + 1;
    }
    return counts;
  }, [bookmarks]);

  const value = {
    bookmarks,
    folders,
    loading,
    syncError,
    totalCount: bookmarks.length,
    countsByType,
    countsByFolder,
    isBookmarked,
    getBookmark,
    toggleBookmark,
    updateBookmark,
    deleteBookmark,
    bulkAction,
    createFolder,
    renameFolder,
    deleteFolder,
    refreshVault,
  };

  return (
    <BookmarkContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 84,
            right: 20,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 12,
            background: toast.type === 'error' ? '#FEF2F2' : '#1E293B',
            color: toast.type === 'error' ? '#B91C1C' : '#FFFFFF',
            border: toast.type === 'error' ? '1px solid #FECACA' : '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.22)',
            fontSize: 13,
            fontWeight: 600,
            maxWidth: 340,
          }}
        >
          {toast.type === 'error' ? (
            <AlertCircle size={16} color="#DC2626" style={{ flexShrink: 0 }} />
          ) : (
            <Star
              size={16}
              color="#FBBF24"
              fill={toast.type === 'success' ? '#FBBF24' : 'none'}
              style={{ flexShrink: 0 }}
            />
          )}
          <span style={{ flex: 1 }}>{toast.message}</span>
          {toast.retryItem && (
            <button
              type="button"
              onClick={() => toggleBookmark(toast.retryItem)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                background: '#DC2626',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                padding: '4px 8px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RotateCw size={12} /> Retry
            </button>
          )}
          {toast.actionRoute && (
            <a
              href={`#${toast.actionRoute}`}
              style={{
                color: '#FBBF24',
                textDecoration: 'none',
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: 'nowrap',
              }}
            >
              View Vault
            </a>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Close notification"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              opacity: 0.7,
              cursor: 'pointer',
              padding: 2,
              display: 'inline-flex',
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </BookmarkContext.Provider>
  );
}

export function useBookmarks() {
  const ctx = useContext(BookmarkContext);
  if (!ctx) {
    throw new Error('useBookmarks must be used within a BookmarkProvider');
  }
  return ctx;
}
