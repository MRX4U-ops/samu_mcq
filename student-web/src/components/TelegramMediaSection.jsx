import { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Play, FileText, Download, Search, RefreshCw, X,
  Film, BookOpen, Clock, HardDrive, ExternalLink, AlertCircle,
  ChevronRight, ArrowLeft, GraduationCap, FolderOpen, Layers, CheckCircle2
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import BookmarkButton from './BookmarkButton';
import { cacheGet, cacheSet } from '../utils/lectureCache';
import { buildLectureSearchIndex, searchLectureIndex, getHighlightParts } from '../utils/lectureSearchEngine';
import styles from './TelegramMediaSection.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

const YEAR_FILTERS = [
  {
    id: 'all',
    label: 'All Years',
    subtitle: 'All 43 Telegram subject folders',
    keywords: null,
  },
  {
    id: 'year1',
    label: '1st Year',
    phase: 'Phase I · Pre-clinical (12 Months)',
    subjectsText: '1. Anatomy · 2. Physiology · 3. Biochemistry (+ Histology)',
    keywords: ['anatomy', 'histology', 'physiology', 'physio', 'biochemistry'],
  },
  {
    id: 'year2',
    label: '2nd Year',
    phase: 'Phase II · Para-clinical (12 Months)',
    subjectsText: '4. Pathology · 5. Pharmacology · 6. Microbiology · 7. Forensic Medicine (FMT) · Community Medicine (PSM)',
    keywords: ['pathology', 'pharmacology', 'microbiology', 'forensic', 'fmt', 'community medicine', 'psm'],
  },
  {
    id: 'year3',
    label: '3rd Year',
    phase: 'Phase III Part I · Early Clinical (12 Months)',
    subjectsText: '8. Community Medicine (PSM) · 9. FMT · 10. Ophthalmology · 11. ENT · 12. General Medicine · 13. General Surgery · 14. Pediatrics · 15. OBG',
    keywords: ['community medicine', 'psm', 'forensic', 'fmt', 'ophthalmology', 'ent', 'ear, nose', 'medicine', 'surgery', 'pediatrics', 'gynaecology', 'obs'],
  },
  {
    id: 'year4',
    label: '4th Year',
    phase: 'Phase III Part II · Final Clinical (18 Months)',
    subjectsText: '16. General Medicine · 17. Dermatology (DVL) · 18. Psychiatry · 19. Pediatrics · 20. General Surgery · 21. Orthopedics · 22. Radiology · 23. Anaesthesiology · 24. OBG',
    keywords: ['medicine', 'dermatology', 'psychiatry', 'pediatrics', 'surgery', 'orthopedics', 'radiology', 'anesthesia', 'gynaecology', 'obs'],
  },
  {
    id: 'year5',
    label: '5th Year (CRMI)',
    phase: 'Compulsory Rotating Medical Internship (12 Months)',
    subjectsText: 'Medicine · Surgery · OBG · Pediatrics · Community Medicine · Orthopedics · Psychiatry · Ophthalmology · ENT · Anaesthesiology · Emergency · Dermatology · FMT · Lab Services',
    keywords: ['medicine', 'surgery', 'gynaecology', 'obs', 'pediatrics', 'community medicine', 'psm', 'orthopedics', 'psychiatry', 'ophthalmology', 'ent', 'anesthesia', 'dermatology', 'forensic', 'fmt', 'pathology', 'microbiology', 'biochemistry'],
  },
  {
    id: 'extra',
    label: 'Notes & Revision',
    phase: 'Bonus Resources, Qbank & Rapid Revision',
    subjectsText: 'Dr Najeeb Notes & Videos · LRR Revision · Notes & Qbank · Osmosis · Prepladder',
    keywords: ['najeeb', 'najëeb', 'qbank', 'lrr', 'osmosis', 'prepladder', 'general'],
  },
];

function formatBytes(bytes) {
  if (!bytes) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}

function formatDuration(seconds) {
  if (!seconds) return '';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins % 60).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function parseTopicTitle(rawTitle, fallbackIdx = 0) {
  const base = String(rawTitle || '').trim();
  const withoutExt = base.replace(/\.(mp4|mkv|avi|mov|webm|pdf|pptx?|docx?)$/i, '').trim();
  const numbered =
    withoutExt.match(/^(\d+)\s*[.\-)\]:]+\s*(.+)$/) ||
    withoutExt.match(/^(?:topic|lecture|lec|chapter|ch)\s*#?\s*(\d+)\s*[-:.)\s]+(.+)$/i);
  if (numbered) {
    return {
      topicNo: Number(numbered[1]),
      topicName: numbered[2].trim(),
      hasExplicitNo: true,
    };
  }
  return {
    topicNo: fallbackIdx + 1,
    topicName: withoutExt || base || `Topic ${fallbackIdx + 1}`,
    hasExplicitNo: false,
  };
}

function getSubjectsForCourse(courseObj, allTopics) {
  if (!courseObj?.keywords) return allTopics;
  return allTopics.filter((t) => {
    const lower = (t.title || '').toLowerCase();
    return courseObj.keywords.some((kw) => lower.includes(kw));
  });
}

const MODULE_MATCHERS = [
  { name: 'Cerebellum', patterns: ['cerebellum'] },
  { name: 'BTR (Bhatia)', patterns: ['btr'] },
  { name: 'Rapid Revision', patterns: ['rapid revision', 'lrr', 'revision'] },
  { name: 'Marrow', patterns: ['marrow'] },
  { name: 'PrepLadder', patterns: ['prepladder', 'prep ladder'] },
  { name: 'Dr. Najeeb', patterns: ['najeeb', 'najëeb'] },
  { name: 'Osmosis', patterns: ['osmosis'] },
  { name: 'DAMS', patterns: ['dams'] },
];

function detectCourseModule(item) {
  const hay = `${item.title || ''} ${item.caption || ''} ${item.fileName || ''}`.toLowerCase();
  for (const mod of MODULE_MATCHERS) {
    if (mod.patterns.some((p) => hay.includes(p))) return mod.name;
  }
  if (item.type === 'pdf' || item.type === 'document' || item.type === 'note' || item.type === 'image') {
    return 'Notes, PDFs & Slides';
  }
  return 'Core Subject Lectures';
}

function getLocalWatchStatus(itemId) {
  if (!itemId || typeof localStorage === 'undefined') return 'unwatched';
  try {
    const suffix = `/api/telegram/stream/${itemId}`;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('samu_video_progress_') && k.includes(suffix)) {
        const parsed = JSON.parse(localStorage.getItem(k) || '{}');
        if (parsed.completed) return 'completed';
        if (parsed.lastPosition > 5) return 'in_progress';
      }
    }
  } catch {
    // ignore
  }
  return 'unwatched';
}

const HighlightedTitle = memo(function HighlightedTitle({ text, query }) {
  const parts = useMemo(() => getHighlightParts(text, query), [text, query]);
  return (
    <>
      {parts.map((p, idx) =>
        p.match ? (
          <mark key={idx} className={styles.searchHighlight}>
            {p.text}
          </mark>
        ) : (
          <span key={idx}>{p.text}</span>
        )
      )}
    </>
  );
});

export default function TelegramMediaSection({ compact = false, initialLimit = 300, channel = 'default' }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [topics, setTopics] = useState([]);
  const [topicsLoaded, setTopicsLoaded] = useState(false);
  const [selectedYear, setSelectedYear] = useState(() => (!compact ? searchParams.get('course') || 'all' : 'all'));
  const [selectedTopicId, setSelectedTopicId] = useState(() => (!compact ? Number(searchParams.get('subject') || 0) : 0));
  const [selectedCourseModule, setSelectedCourseModule] = useState(() => (!compact ? searchParams.get('module') || '' : ''));
  const [groupTitle, setGroupTitle] = useState(channel === 'notes' ? 'Study Notes Channel' : 'SAMU TIGERS');
  const [filter, setFilter] = useState(() => (!compact ? searchParams.get('type') || 'all' : 'all'));
  const [watchStatus, setWatchStatus] = useState(() => (!compact ? searchParams.get('status') || 'all' : 'all'));
  const [search, setSearch] = useState(() => (!compact ? searchParams.get('q') || '' : ''));
  const [debouncedSearch, setDebouncedSearch] = useState(() => (!compact ? searchParams.get('q') || '' : ''));
  const [visibleCount, setVisibleCount] = useState(40);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState('');
  const [nextOffsetId, setNextOffsetId] = useState(null);
  const [hasMore, setHasMore] = useState(false);

  const [activeMedia, setActiveMedia] = useState(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [videoQuality, setVideoQuality] = useState(() => {
    try {
      return localStorage.getItem('samu_video_quality') || 'original';
    } catch {
      return 'original';
    }
  });
  const [streamStart, setStreamStart] = useState(0);
  const [accessToken, setAccessToken] = useState('');
  const videoRef = useRef(null);
  const pendingSeekRef = useRef(null);
  const sentinelRef = useRef(null);

  // 250ms debounced search for zero-lag typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setVisibleCount(40);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Sync filters with URL query params (when not compact) — preserve channel=notes!
  useEffect(() => {
    if (compact) return;
    const next = new URLSearchParams();
    if (channel && channel !== 'default') next.set('channel', channel);
    if (selectedYear !== 'all') next.set('course', selectedYear);
    if (selectedTopicId > 0) next.set('subject', String(selectedTopicId));
    if (selectedCourseModule) next.set('module', selectedCourseModule);
    if (filter !== 'all') next.set('type', filter);
    if (watchStatus !== 'all') next.set('status', watchStatus);
    if (debouncedSearch.trim()) next.set('q', debouncedSearch.trim());
    setSearchParams(next, { replace: true });
  }, [compact, channel, selectedYear, selectedTopicId, selectedCourseModule, filter, watchStatus, debouncedSearch, setSearchParams]);

  const getToken = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const tok = session?.access_token || '';
    if (tok && tok !== accessToken) setAccessToken(tok);
    return tok;
  };

  const fetchTopics = async (forceRefresh = false) => {
    const cacheKey = `tg_topics_${channel}`;
    if (!forceRefresh) {
      const cached = await cacheGet(cacheKey, 15 * 60 * 1000);
      if (cached?.data) {
        if (cached.data.groupTitle) setGroupTitle(cached.data.groupTitle);
        if (Array.isArray(cached.data.topics)) setTopics(cached.data.topics);
        if (!cached.isStale) return;
      }
    }
    try {
      const tok = await getToken();
      const params = new URLSearchParams();
      if (channel !== 'default') params.set('channel', channel);
      if (forceRefresh) params.set('refresh', '1');
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetch(`${API_BASE_URL}/api/telegram/topics${qs}`, {
        headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.groupTitle) setGroupTitle(data.groupTitle);
      if (Array.isArray(data.topics)) setTopics(data.topics);
      cacheSet(cacheKey, data);
    } catch {
      // handled by feed call
    }
  };

  const fetchFeed = async (reset = true, offset = 0, selectedType = filter, topicId = selectedTopicId, forceRefresh = false) => {
    const cacheKey = `tg_feed_${channel}_${selectedType}_${topicId}`;
    let servedFromCache = false;
    if (reset && !forceRefresh) {
      const cached = await cacheGet(cacheKey, 10 * 60 * 1000);
      if (cached?.data && Array.isArray(cached.data.items)) {
        servedFromCache = true;
        setConfigured(true);
        if (cached.data.groupTitle) setGroupTitle(cached.data.groupTitle);
        setItems(cached.data.items);
        setNextOffsetId(cached.data.nextOffsetId || null);
        setHasMore(Boolean(cached.data.hasMore));
        setLoading(false);
        if (!cached.isStale) return;
      }
    }

    try {
      if (reset && !servedFromCache) {
        setLoading(true);
        setError('');
      } else if (!reset) {
        setLoadingMore(true);
      }

      const limitToFetch = topicId > 0 ? Math.max(initialLimit, 300) : 40;
      const params = new URLSearchParams({
        limit: String(limitToFetch),
        type: selectedType,
      });
      if (channel !== 'default') params.set('channel', channel);
      if (offset) params.set('offsetId', String(offset));
      if (topicId) params.set('topicId', String(topicId));
      if (forceRefresh) params.set('refresh', '1');

      const tok = await getToken();
      const res = await fetch(`${API_BASE_URL}/api/telegram/feed?${params.toString()}`, {
        headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      });
      const data = await res.json();

      if (res.status === 503 || data.configured === false) {
        setConfigured(false);
        setError(data.error || '');
        setItems([]);
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || 'Failed to load Telegram group media');
      }

      setConfigured(true);
      if (data.groupTitle) setGroupTitle(data.groupTitle);
      setItems((prev) => (reset ? data.items || [] : [...prev, ...(data.items || [])]));
      setNextOffsetId(data.nextOffsetId || null);
      setHasMore(Boolean(data.hasMore));
      if (reset) cacheSet(cacheKey, data);
    } catch (err) {
      if (!servedFromCache) {
        setError(err.message || 'Unable to connect to Telegram library');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    Promise.resolve(fetchTopics()).finally(() => setTopicsLoaded(true));
  }, [channel]);

  // ZERO upfront video/feed fetch on Step 1: only fetch when a Subject is selected, user searches, or channel has no topic folders (e.g. SamDTU Notes WB)
  useEffect(() => {
    const isFlatNotesChannel = topicsLoaded && topics.length === 0;
    if (selectedTopicId === 0 && !debouncedSearch.trim() && !isFlatNotesChannel) {
      setLoading(false);
      return;
    }
    fetchFeed(true, 0, filter, selectedTopicId);
  }, [filter, selectedTopicId, debouncedSearch, channel, topicsLoaded, topics.length]);

  useEffect(() => {
    setStreamStart(0);
    pendingSeekRef.current = null;
  }, [activeMedia?.id]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, activeMedia, videoQuality]);

  const activeYearObj = useMemo(
    () => YEAR_FILTERS.find((y) => y.id === selectedYear) || YEAR_FILTERS[0],
    [selectedYear]
  );
  const visibleTopics = useMemo(
    () => getSubjectsForCourse(activeYearObj, topics),
    [activeYearObj, topics]
  );
  const activeSubject = useMemo(
    () => topics.find((t) => t.id === selectedTopicId) || null,
    [topics, selectedTopicId]
  );
  const hasSearch = debouncedSearch.trim().length > 0 || search.trim().length > 0;
  const isFlatNotesChannel = topicsLoaded && topics.length === 0;
  const viewStep =
    (selectedTopicId > 0 && selectedCourseModule) || hasSearch || isFlatNotesChannel
      ? 'lectures'
      : selectedTopicId > 0
        ? 'modules'
        : 'subjects';

  const parsedEntries = useMemo(
    () =>
      items.map((item, idx) => ({
        item,
        parsed: parseTopicTitle(item.title || item.fileName, idx),
        moduleName: detectCourseModule(item),
        origIdx: idx,
        status: item.type === 'video' ? getLocalWatchStatus(item.id) : 'unwatched',
      })),
    [items]
  );

  // Linked PDFs / Notes in the active subject for Step 4 Study Workspace
  const subjectAttachedNotes = useMemo(
    () =>
      items
        .filter((it) => it.type === 'pdf' || it.type === 'document' || it.type === 'note')
        .slice(0, 12)
        .map((it) => ({
          id: `tg-${it.id}`,
          title: it.title || it.fileName || 'Attached Note',
          provider: detectCourseModule(it),
          resourceType: it.type,
          fileSize: it.size ? formatBytes(it.size) : '',
          rawItem: it,
        })),
    [items]
  );

  // Step 2: Group subject items into Courses / Faculty Modules (zero videos rendered)
  const courseModules = useMemo(() => {
    const map = new Map();
    for (const entry of parsedEntries) {
      const name = entry.moduleName;
      if (!map.has(name)) {
        map.set(name, { name, total: 0, videos: 0, notes: 0 });
      }
      const m = map.get(name);
      m.total++;
      if (entry.item.type === 'video') m.videos++;
      else m.notes++;
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [parsedEntries]);

  const searchIndex = useMemo(() => buildLectureSearchIndex(parsedEntries), [parsedEntries]);

  const displayItems = useMemo(() => {
    let results = debouncedSearch.trim()
      ? searchLectureIndex(searchIndex, debouncedSearch)
      : [...parsedEntries];

    if (selectedCourseModule && selectedCourseModule !== '__ALL__' && !debouncedSearch.trim()) {
      results = results.filter((entry) => entry.moduleName === selectedCourseModule);
    }

    if (watchStatus !== 'all') {
      results = results.filter((entry) => entry.status === watchStatus);
    }

    if (selectedTopicId > 0 && !debouncedSearch.trim()) {
      results.sort((a, b) => {
        if (a.parsed.topicNo !== b.parsed.topicNo) return a.parsed.topicNo - b.parsed.topicNo;
        return a.origIdx - b.origIdx;
      });
    }
    return results;
  }, [debouncedSearch, searchIndex, parsedEntries, selectedCourseModule, watchStatus, selectedTopicId]);

  const visibleDisplayItems = useMemo(
    () => displayItems.slice(0, visibleCount),
    [displayItems, visibleCount]
  );

  // IntersectionObserver for progressive rendering (keeps DOM lightweight for 1,000+ lectures)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || visibleCount >= displayItems.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((c) => Math.min(displayItems.length, c + 24));
        }
      },
      { rootMargin: '260px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visibleCount, displayItems.length]);

  const QUALITY_PRESETS = [
    { id: '144', label: '144p', rate: '~1.2 MB/min' },
    { id: '240', label: '240p', rate: '~2.3 MB/min' },
    { id: '360', label: '360p', rate: '~4.0 MB/min' },
    { id: '480', label: '480p', rate: '~6.7 MB/min' },
    { id: '720', label: '720p', rate: '~12 MB/min' },
    { id: '1024', label: '1024p', rate: '~20 MB/min' },
    { id: 'original', label: 'Original', rate: 'Full data' },
  ];

  const handleQualitySwitch = (qId) => {
    if (qId === videoQuality) return;
    const v = videoRef.current;
    const curPos = v ? (videoQuality !== 'original' ? streamStart : 0) + (v.currentTime || 0) : 0;
    try {
      localStorage.setItem('samu_video_quality', qId);
    } catch {}
    if (qId === 'original') {
      pendingSeekRef.current = curPos;
      setStreamStart(0);
    } else {
      pendingSeekRef.current = null;
      setStreamStart(Math.floor(curPos));
    }
    setVideoQuality(qId);
  };

  const streamUrl = (id, download = false, quality = 'original', startSec = 0) => {
    const p = new URLSearchParams();
    if (download) p.set('download', '1');
    if (channel !== 'default') p.set('channel', channel);
    if (accessToken) p.set('token', accessToken);
    if (!download && quality && quality !== 'original') {
      p.set('quality', quality);
      if (startSec > 0) p.set('start', String(Math.floor(startSec)));
    }
    const qs = p.toString() ? `?${p.toString()}` : '';
    return `${API_BASE_URL}/api/telegram/stream/${id}${qs}`;
  };

  const thumbUrl = (id) => {
    const p = new URLSearchParams();
    if (channel !== 'default') p.set('channel', channel);
    if (accessToken) p.set('token', accessToken);
    const qs = p.toString() ? `?${p.toString()}` : '';
    return `${API_BASE_URL}/api/telegram/thumb/${id}${qs}`;
  };

  return (
    <section className={styles.wrapper}>
      <div className={styles.wrapperPlayDecor} aria-hidden="true">
        <svg width="160" height="160" viewBox="0 0 120 120" fill="none">
          <circle cx="60" cy="60" r="48" stroke="#0D9488" strokeOpacity="0.08" strokeWidth="10" />
          <path d="M50 42 L80 60 L50 78 Z" fill="#0284C7" fillOpacity="0.07" />
        </svg>
      </div>

      {/* Section Header */}
      <div className={styles.headerRow}>
        <div className={styles.headerLeft}>
          <div className={styles.headerBadge}>
            <Film size={16} color="#0D9488" />
            <span>{groupTitle} • LIVE LECTURES &amp; PDFs</span>
          </div>
          <p className={styles.headerSub}>
            Select a subject folder to watch lecture videos &amp; open PDFs directly here
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.refreshBtn}
            onClick={() => {
              fetchTopics(true);
              fetchFeed(true, 0, filter, selectedTopicId, true);
            }}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? styles.spin : ''} />
            <span>Refresh</span>
          </button>
          {compact && (
            <Link to="/telegram-media" className={styles.fullViewBtn}>
              <span>Full Library</span>
              <ExternalLink size={13} />
            </Link>
          )}
        </div>
      </div>

      {/* Year-Wise Filter Tabs (Row 1) */}
      <div className={styles.yearTabsWrap}>
        <div className={styles.yearTabsRow}>
          {YEAR_FILTERS.map((y) => (
            <button
              type="button"
              key={y.id}
              className={`${styles.yearTab} ${selectedYear === y.id ? styles.yearTabActive : ''}`}
              onClick={() => {
                setSelectedYear(y.id);
                setSelectedTopicId(0);
                setSelectedCourseModule('');
                setSearch('');
              }}
            >
              {y.label}
            </button>
          ))}
        </div>
        {activeYearObj.phase && (
          <div className={styles.yearInfoBanner}>
            <div className={styles.yearPhaseTitle}>
              {activeYearObj.label} — {activeYearObj.phase}
            </div>
            <div className={styles.yearSubjectsList}>{activeYearObj.subjectsText}</div>
          </div>
        )}
      </div>

      {/* Step Breadcrumb & Back Navigation */}
      <div className={styles.breadcrumbBar}>
        <div className={styles.breadcrumbTrail}>
          <button
            type="button"
            className={`${styles.breadcrumbNode} ${viewStep === 'subjects' ? styles.breadcrumbNodeActive : ''}`}
            onClick={() => {
              setSelectedTopicId(0);
              setSelectedCourseModule('');
              setSearch('');
            }}
          >
            <GraduationCap size={14} />
            <span>Library</span>
          </button>

          {selectedYear !== 'all' && (
            <>
              <ChevronRight size={14} className={styles.breadcrumbSep} />
              <button
                type="button"
                className={styles.breadcrumbNode}
                onClick={() => {
                  setSelectedTopicId(0);
                  setSelectedCourseModule('');
                  setSearch('');
                }}
              >
                <span>{activeYearObj.label}</span>
              </button>
            </>
          )}

          {activeSubject && (
            <>
              <ChevronRight size={14} className={styles.breadcrumbSep} />
              <button
                type="button"
                className={`${styles.breadcrumbNode} ${viewStep === 'modules' ? styles.breadcrumbNodeActive : ''}`}
                onClick={() => {
                  setSelectedCourseModule('');
                  setSearch('');
                }}
              >
                <FolderOpen size={14} />
                <span>{activeSubject.title}</span>
              </button>
            </>
          )}

          {selectedCourseModule && viewStep === 'lectures' && (
            <>
              <ChevronRight size={14} className={styles.breadcrumbSep} />
              <span className={`${styles.breadcrumbNode} ${styles.breadcrumbNodeActive}`}>
                <Layers size={14} />
                <span>{selectedCourseModule === '__ALL__' ? 'All Lectures' : selectedCourseModule}</span>
              </span>
            </>
          )}
        </div>

        <div className={styles.breadcrumbActions}>
          {viewStep === 'lectures' && selectedTopicId > 0 && (
            <button
              type="button"
              className={styles.breadcrumbBackBtn}
              onClick={() => {
                setSelectedCourseModule('');
                setSearch('');
              }}
            >
              <ArrowLeft size={14} />
              <span>Back to Courses</span>
            </button>
          )}
          {(viewStep === 'modules' || (viewStep === 'lectures' && hasSearch)) && (
            <button
              type="button"
              className={styles.breadcrumbBackBtn}
              onClick={() => {
                setSelectedTopicId(0);
                setSelectedCourseModule('');
                setSearch('');
              }}
            >
              <ArrowLeft size={14} />
              <span>Back to Subjects</span>
            </button>
          )}
        </div>
      </div>

      {/* STEP 1: Academic Years & Subjects Grid (ZERO videos or thumbnails loaded) */}
      {viewStep === 'subjects' && (
        <div className={styles.stepSection}>
          <div className={styles.stepToolbar}>
            <div>
              <h3 className={styles.stepHeading}>
                Step 1 · {selectedYear === 'all' ? 'All Subjects' : `${activeYearObj.label} Subjects`} ({visibleTopics.length})
              </h3>
              <p className={styles.stepSub}>
                Select a subject to view its courses &amp; faculty modules — zero videos loaded until you open a lecture
              </p>
            </div>
            <div className={styles.searchBox}>
              <input
                type="text"
                placeholder="Search any lecture or topic..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={styles.searchInput}
              />
              {search ? (
                <button type="button" className={styles.clearSearch} onClick={() => setSearch('')}>
                  <X size={13} />
                </button>
              ) : (
                <Search size={15} className={styles.searchIcon} />
              )}
            </div>
          </div>

          {visibleTopics.length === 0 ? (
            <div className={styles.emptyState}>
              <FolderOpen size={32} />
              <p>No subjects found for this academic year yet.</p>
            </div>
          ) : (
            <div className={styles.subjectsGrid}>
              {visibleTopics.map((subj, idx) => (
                <button
                  type="button"
                  key={subj.id}
                  className={styles.subjectCard}
                  onClick={() => {
                    setSelectedTopicId(subj.id);
                    setSelectedCourseModule('');
                  }}
                >
                  <div className={styles.subjectCardHeader}>
                    <span className={styles.subjectIndexBadge}>#{idx + 1}</span>
                    {subj.count > 0 && (
                      <span className={styles.subjectCountPill}>{subj.count} Items</span>
                    )}
                  </div>
                  <div className={styles.subjectCardTitle}>{subj.title}</div>
                  <div className={styles.subjectCardFooter}>
                    <span>View Courses &amp; Modules</span>
                    <ChevronRight size={15} />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* STEP 2: Related Courses / Faculty Modules Only (ZERO videos or thumbnails loaded) */}
      {viewStep === 'modules' && (
        <div className={styles.stepSection}>
          <div className={styles.stepToolbar}>
            <div>
              <h3 className={styles.stepHeading}>
                Step 2 · {activeSubject?.title || 'Subject'} — Courses &amp; Modules
              </h3>
              <p className={styles.stepSub}>
                Choose a course or faculty module to view its topic-wise lecture list
              </p>
            </div>
            <div className={styles.searchBox}>
              <input
                type="text"
                placeholder={`Search in ${activeSubject?.title || 'subject'}...`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={styles.searchInput}
              />
              {search ? (
                <button type="button" className={styles.clearSearch} onClick={() => setSearch('')}>
                  <X size={13} />
                </button>
              ) : (
                <Search size={15} className={styles.searchIcon} />
              )}
            </div>
          </div>

          {loading ? (
            <div className={styles.courseCardsGrid}>
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className={styles.skeletonCard} />
              ))}
            </div>
          ) : courseModules.length === 0 ? (
            <div className={styles.emptyState}>
              <Layers size={32} />
              <p>No courses or lectures found in this subject yet.</p>
            </div>
          ) : (
            <div className={styles.courseCardsGrid}>
              {courseModules.map((mod) => (
                <button
                  type="button"
                  key={mod.name}
                  className={styles.courseCard}
                  onClick={() => setSelectedCourseModule(mod.name)}
                >
                  <div className={styles.courseCardTop}>
                    <span className={styles.courseIconBox}>
                      <Layers size={18} />
                    </span>
                    <span className={styles.courseCountBadge}>
                      {mod.total} {mod.total === 1 ? 'Item' : 'Items'}
                    </span>
                  </div>
                  <div className={styles.courseCardTitle}>{mod.name}</div>
                  <div className={styles.courseCardPhase}>
                    {mod.videos > 0 ? `${mod.videos} Video Lectures` : ''}{mod.videos > 0 && mod.notes > 0 ? ' · ' : ''}{mod.notes > 0 ? `${mod.notes} Notes / PDFs` : ''}
                  </div>
                  <div className={styles.courseCardFooter}>
                    <span>Open Topic List</span>
                    <ChevronRight size={15} />
                  </div>
                </button>
              ))}

              {courseModules.length > 1 && (
                <button
                  type="button"
                  className={`${styles.courseCard} ${styles.courseCardAll}`}
                  onClick={() => setSelectedCourseModule('__ALL__')}
                >
                  <div className={styles.courseCardTop}>
                    <span className={styles.courseIconBox}>
                      <FolderOpen size={18} />
                    </span>
                    <span className={styles.courseCountBadge}>{parsedEntries.length} Total</span>
                  </div>
                  <div className={styles.courseCardTitle}>All {activeSubject?.title} Lectures</div>
                  <div className={styles.courseCardPhase}>View complete topic-wise list across all modules</div>
                  <div className={styles.courseCardFooter}>
                    <span>View All Topics</span>
                    <ChevronRight size={15} />
                  </div>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Lightweight Text-Only Topic-Wise Lecture List (NO videos, thumbnails, or iframes) */}
      {viewStep === 'lectures' && (
      <div className={styles.workspaceLayout}>
        {topics.length > 0 && (
          <aside className={styles.topicsSidebar}>
            <div className={styles.topicsHeaderRow}>
              <span className={styles.topicsCount}>
                {selectedYear === 'all' ? `ALL SUBJECTS (${visibleTopics.length})` : `${activeYearObj.label} (${visibleTopics.length})`}
              </span>
            </div>
            <div className={styles.topicsSidebarList}>
              <button
                type="button"
                className={`${styles.topicRowBtn} ${selectedTopicId === 0 ? styles.topicRowBtnActive : ''}`}
                onClick={() => {
                  setSelectedTopicId(0);
                  setSelectedCourseModule('');
                }}
              >
                <span className={styles.topicRowLabel}>All Subjects</span>
                <span className={styles.topicRowBadge}>{visibleTopics.length}</span>
              </button>
              {visibleTopics.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  className={`${styles.topicRowBtn} ${selectedTopicId === t.id ? styles.topicRowBtnActive : ''}`}
                  onClick={() => {
                    setSelectedTopicId(t.id);
                    setSelectedCourseModule('');
                  }}
                >
                  <span className={styles.topicRowLabel}>{t.title}</span>
                  {t.count > 0 && <span className={styles.topicRowBadge}>{t.count}</span>}
                </button>
              ))}
            </div>
          </aside>
        )}

        <div className={styles.mediaMain}>
          {/* Media Type Filter Row (Row 2) + Inline Search Bar (magnifying glass on right) */}
          <div className={styles.controls}>
            <div className={styles.filterTabs}>
              <button
                type="button"
                className={`${styles.filterTab} ${filter === 'all' ? styles.filterTabActive : ''}`}
                onClick={() => setFilter('all')}
              >
                All
              </button>
              <button
                type="button"
                className={`${styles.filterTab} ${filter === 'video' ? styles.filterTabActive : ''}`}
                onClick={() => setFilter('video')}
              >
                <Play size={13} />
                <span>Videos</span>
              </button>
              <button
                type="button"
                className={`${styles.filterTab} ${filter === 'pdf' ? styles.filterTabActive : ''}`}
                onClick={() => setFilter('pdf')}
              >
                <FileText size={13} />
                <span>PDFs</span>
              </button>
              <button
                type="button"
                className={`${styles.filterTab} ${filter === 'document' ? styles.filterTabActive : ''}`}
                onClick={() => setFilter('document')}
              >
                <FileText size={13} />
                <span>PPT / Docs</span>
              </button>
              <button
                type="button"
                className={`${styles.filterTab} ${filter === 'note' ? styles.filterTabActive : ''}`}
                onClick={() => setFilter('note')}
              >
                <BookOpen size={13} />
                <span>Notes &amp; Images</span>
              </button>
            </div>

          <div className={styles.searchBox}>
            <input
              type="text"
              placeholder="Instant search lectures, topics, PDFs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
            {search ? (
              <button type="button" className={styles.clearSearch} onClick={() => setSearch('')}>
                <X size={13} />
              </button>
            ) : (
              <Search size={15} className={styles.searchIcon} />
            )}
          </div>
      </div>

      {/* Watch Status Multi-Faceted Filter Row */}
      <div className={styles.statusFilterRow}>
        {[
          { id: 'all', label: 'All Status' },
          { id: 'unwatched', label: 'Unwatched' },
          { id: 'in_progress', label: 'In Progress' },
          { id: 'completed', label: 'Completed' },
        ].map((st) => (
          <button
            type="button"
            key={st.id}
            className={`${styles.statusChip} ${watchStatus === st.id ? styles.statusChipActive : ''}`}
            onClick={() => setWatchStatus(st.id)}
          >
            {st.label}
          </button>
        ))}
        <span className={styles.resultCountText}>
          {displayItems.length} {displayItems.length === 1 ? 'lecture' : 'lectures'}
        </span>
      </div>

      {/* Not configured */}
      {!configured && !loading && (
        <div className={styles.infoBox}>
          <AlertCircle size={18} />
          <span>
            {error ||
              (channel === 'notes'
                ? 'Study Notes channel is not configured yet. Set Telegram Notes Group ID in Admin Panel → App Settings (or TELEGRAM_NOTES_GROUP_ID on Render).'
                : 'Telegram group sync is waiting for backend environment variables.')}
          </span>
        </div>
      )}

      {/* Error */}
      {error && configured && (
        <div className={styles.errorBox}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className={styles.grid}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={styles.skeletonCard} />
          ))}
        </div>
      )}

      {/* Empty */}
      {!loading && configured && !error && displayItems.length === 0 && (
        <div className={styles.emptyState}>
          <BookOpen size={32} />
          <p>
            {search
              ? `No videos or PDFs matched "${search}".`
              : 'No videos or PDFs found in this subject topic.'}
          </p>
        </div>
      )}

      {/* Lightweight Text-Only Lecture List (ZERO video thumbnails, iframes, or <video> tags) */}
      {!loading && displayItems.length > 0 && (
        <>
          <div className={styles.lectureList}>
            {visibleDisplayItems.map(({ item, parsed, moduleName, status }) => {
              const subjectLabel = activeSubject?.title || item.topicTitle || '';
              const openStudyWorkspace = () => {
                const params = new URLSearchParams();
                if (parsed.topicName) params.set('title', parsed.topicName);
                if (subjectLabel) params.set('subject', subjectLabel);
                if (moduleName) params.set('module', moduleName);
                if (channel && channel !== 'default') params.set('channel', channel);
                navigate(`/library/watch/tg-${encodeURIComponent(item.id)}?${params.toString()}`, {
                  state: {
                    resource: {
                      id: `tg-${item.id}`,
                      title: parsed.topicName || item.title || 'Lecture Video',
                      description: item.caption || '',
                      resourceType: 'video',
                      provider: moduleName || groupTitle || 'Medical Learning Library',
                      subjectName: subjectLabel,
                      duration: item.duration ? formatDuration(item.duration) : '',
                      fileSize: item.size ? formatBytes(item.size) : '',
                      sourceUrl: `telegram://${channel}/${item.id}`,
                    },
                    attachedNotes: subjectAttachedNotes,
                  },
                });
              };
              const isVideo = item.type === 'video';
              const hasNotesBadge = item.type === 'pdf' || item.type === 'note' || item.type === 'document' || subjectAttachedNotes.length > 0;
              return (
                <div
                  key={item.id}
                  className={styles.lectureRow}
                  onClick={() => {
                    if (isVideo) {
                      openStudyWorkspace();
                    } else {
                      setPlaybackRate(1);
                      setActiveMedia(item);
                    }
                  }}
                >
                  <div className={styles.lectureRowLeft}>
                    <span className={styles.lectureNumBadge}>#{parsed.topicNo}</span>
                    <div className={styles.lectureRowInfo}>
                      <div className={styles.lectureRowTitle}>
                        <HighlightedTitle text={parsed.topicName} query={debouncedSearch} />
                      </div>
                      <div className={styles.lectureRowMeta}>
                        {subjectLabel && <span>{subjectLabel}</span>}
                        {moduleName && <span>· {moduleName}</span>}
                        {item.duration > 0 && (
                          <span>
                            <Clock size={12} /> {formatDuration(item.duration)}
                          </span>
                        )}
                        {item.size > 0 && (
                          <span>
                            <HardDrive size={12} /> {formatBytes(item.size)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className={styles.lectureRowRight}>
                    <div className={styles.lectureBadges}>
                      {isVideo && <span className={styles.badgeMcq}>MCQs</span>}
                      {hasNotesBadge && <span className={styles.badgeNotes}>Notes/PDF</span>}
                      {status === 'completed' && (
                        <span className={styles.statusDoneBadge}>
                          <CheckCircle2 size={11} /> Done
                        </span>
                      )}
                      {status === 'in_progress' && (
                        <span className={styles.statusProgressBadge}>In Progress</span>
                      )}
                    </div>

                    <div className={styles.lectureRowActions} onClick={(e) => e.stopPropagation()}>
                      <BookmarkButton
                        item={{
                          content_type: isVideo ? 'video' : 'study_note',
                          content_id: String(item.id || item.messageId || item.title),
                          title: parsed.topicName || item.title || 'Study Resource',
                          description: item.caption || item.fullText || '',
                          subject: subjectLabel || groupTitle || 'Videos & Notes',
                          topic: moduleName || (isVideo ? 'Lecture Video' : 'Study Note'),
                          target_route: '/telegram-media',
                          metadata: { mediaId: item.id, type: item.type },
                        }}
                      />
                      <button
                        type="button"
                        className={styles.lectureOpenBtn}
                        onClick={() => {
                          if (isVideo) {
                            openStudyWorkspace();
                          } else {
                            setPlaybackRate(1);
                            setActiveMedia(item);
                          }
                        }}
                      >
                        {isVideo ? <Play size={13} /> : <FileText size={13} />}
                        <span>{isVideo ? 'Study Lecture' : item.type === 'note' ? 'Read Note' : 'Open PDF'}</span>
                      </button>
                      {!isVideo && item.type !== 'note' && (
                        <a
                          href={streamUrl(item.id, true)}
                          download={item.fileName || undefined}
                          className={styles.downloadIconBtn}
                          title={`Download ${item.ext || 'File'}`}
                        >
                          <Download size={14} />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleCount < displayItems.length && (
            <div ref={sentinelRef} className={styles.sentinelLoader}>
              Loading more lectures ({visibleCount} / {displayItems.length})...
            </div>
          )}

          {hasMore && nextOffsetId && (
            <div className={styles.loadMoreWrap}>
              <button
                type="button"
                className={styles.loadMoreBtn}
                onClick={() => fetchFeed(false, nextOffsetId, filter, selectedTopicId)}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading...' : 'Load More Lectures'}
              </button>
            </div>
          )}
        </>
      )}
        </div>
      </div>
      )}

      {/* Built-in Player Modal (Video + PDF) */}
      {activeMedia && (
        <div className={styles.modalBackdrop} onClick={() => setActiveMedia(null)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleWrap}>
                <span className={styles.modalTypePill}>
                  {activeMedia.type === 'video'
                    ? 'VIDEO PLAYER'
                    : activeMedia.type === 'note'
                      ? 'STUDY NOTE'
                      : activeMedia.type === 'image'
                        ? 'IMAGE VIEWER'
                        : `${activeMedia.ext || 'FILE'} VIEWER`}
                </span>
                <h2 className={styles.modalTitle}>{activeMedia.title}</h2>
              </div>

              <div className={styles.modalHeaderBtns}>
                {activeMedia.type !== 'video' && activeMedia.type !== 'note' && (
                  <>
                    <a
                      href={streamUrl(activeMedia.id, true)}
                      download={activeMedia.fileName || undefined}
                      className={styles.modalDownloadBtn}
                    >
                      <Download size={14} />
                      <span>Download</span>
                    </a>
                    <a
                      href={streamUrl(activeMedia.id, false)}
                      target="_blank"
                      rel="noreferrer"
                      className={styles.modalDownloadBtn}
                    >
                      <ExternalLink size={14} />
                      <span>New Tab</span>
                    </a>
                  </>
                )}
                <button
                  type="button"
                  className={styles.modalCloseBtn}
                  onClick={() => setActiveMedia(null)}
                  aria-label="Close player"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className={styles.playerStage} onContextMenu={(e) => e.preventDefault()}>
              {activeMedia.type === 'video' ? (
                <>
                  <video
                    ref={videoRef}
                    key={`${activeMedia.id}-${videoQuality}-${streamStart}`}
                    src={streamUrl(activeMedia.id, false, videoQuality, streamStart)}
                    controls
                    controlsList="nodownload"
                    disablePictureInPicture
                    onContextMenu={(e) => e.preventDefault()}
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      v.playbackRate = playbackRate;
                      if (pendingSeekRef.current !== null && pendingSeekRef.current > 0) {
                        const target = pendingSeekRef.current;
                        pendingSeekRef.current = null;
                        if (target < (v.duration || Infinity) - 1) {
                          v.currentTime = target;
                        }
                      }
                    }}
                    autoPlay
                    playsInline
                    className={styles.videoPlayer}
                  />
                  <div className={styles.speedBar}>
                    <span>Speed:</span>
                    {[1, 1.25, 1.5, 1.75, 2].map((rate) => (
                      <button
                        type="button"
                        key={rate}
                        className={`${styles.speedBtn} ${playbackRate === rate ? styles.speedBtnActive : ''}`}
                        onClick={() => setPlaybackRate(rate)}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                  <div className={styles.qualityBar}>
                    <span className={styles.qualityLabel}>Quality:</span>
                    <div className={styles.qualityPills}>
                      {QUALITY_PRESETS.map((q) => (
                        <button
                          type="button"
                          key={q.id}
                          className={`${styles.speedBtn} ${videoQuality === q.id ? styles.qualityBtnActive : ''}`}
                          onClick={() => handleQualitySwitch(q.id)}
                          title={`Stream at ${q.label} (${q.rate})`}
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                    <span className={styles.qualityDataHint}>
                      Data: {QUALITY_PRESETS.find((q) => q.id === videoQuality)?.rate || 'Full data'}
                    </span>
                  </div>
                </>
              ) : activeMedia.type === 'note' ? (
                <div className={styles.noteModalBody}>
                  <pre className={styles.noteModalText}>{activeMedia.fullText || activeMedia.title}</pre>
                </div>
              ) : activeMedia.type === 'image' ? (
                <img
                  src={streamUrl(activeMedia.id)}
                  alt={activeMedia.title}
                  className={styles.imageModalPreview}
                />
              ) : /\.(pptx?|docx?|xlsx?)$/i.test(activeMedia.fileName || '') ? (
                <iframe
                  src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(streamUrl(activeMedia.id))}`}
                  title={activeMedia.title}
                  className={styles.pdfFrame}
                />
              ) : (
                <iframe
                  src={streamUrl(activeMedia.id)}
                  title={activeMedia.title}
                  className={styles.pdfFrame}
                />
              )}
            </div>

            {activeMedia.caption && (
              <div className={styles.modalCaption}>
                <p>{activeMedia.caption}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
