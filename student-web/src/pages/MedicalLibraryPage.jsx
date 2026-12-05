import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft, Search, PlayCircle, BookOpen, FileText, Clock,
  Sparkles, Lock, ChevronRight
} from 'lucide-react';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import Footer from '../components/Footer';
import BookmarkButton from '../components/BookmarkButton';
import TelegramMediaSection from '../components/TelegramMediaSection';
import { supabase } from '../lib/supabase';
import styles from './MedicalLibraryPage.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

const TYPE_FILTERS = [
  { key: 'all', label: 'All Resources' },
  { key: 'video', label: 'Lectures' },
  { key: 'pdf', label: 'PDFs' },
  { key: 'book', label: 'Books' },
  { key: 'ppt,document', label: 'PPT / Documents' },
  { key: 'note,image', label: 'Notes & Images' },
];

const YEAR_FILTERS = [
  'All Years',
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '5th Year',
  '6th Year / CRMI',
];

async function getToken() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || '';
}

export default function MedicalLibraryPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialChannel = searchParams.get('channel') === 'notes' ? 'notes' : 'default';

  const [categories, setCategories] = useState([]);
  const [resources, setResources] = useState([]);
  const [continueLearning, setContinueLearning] = useState([]);
  const [recentlyWatched, setRecentlyWatched] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [selectedYear, setSelectedYear] = useState('All Years');
  const [subjectQuery, setSubjectQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      setLoading(true);
      try {
        const token = await getToken();
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const [catRes, resRes, progRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/library/categories`, { headers }),
          fetch(`${API_BASE_URL}/api/library/resources?limit=60`, { headers }),
          fetch(`${API_BASE_URL}/api/library/progress`, { headers }),
        ]);
        if (catRes.ok && !cancelled) {
          const cData = await catRes.json();
          setCategories(cData.categories || []);
        }
        if (resRes.ok && !cancelled) {
          const rData = await resRes.json();
          setResources(rData.items || []);
        }
        if (progRes.ok && !cancelled) {
          const pData = await progRes.json();
          setContinueLearning(pData.continueLearning || []);
          setRecentlyWatched(pData.recentlyWatched || []);
        }
      } catch {}
      finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadInitial();
    return () => { cancelled = true; };
  }, []);

  const filteredResources = useMemo(() => {
    let list = [...resources];
    if (selectedCat !== 'all') {
      list = list.filter((r) => r.categoryId === selectedCat || r.provider === selectedCat);
    }
    if (selectedType !== 'all') {
      const types = selectedType.split(',');
      list = list.filter((r) => types.includes(r.resourceType));
    }
    if (selectedYear !== 'All Years') {
      list = list.filter((r) => (r.year || '').toLowerCase().includes(selectedYear.toLowerCase()));
    }
    if (subjectQuery.trim()) {
      const sq = subjectQuery.trim().toLowerCase();
      list = list.filter((r) => (r.subjectName || '').toLowerCase().includes(sq));
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (r) =>
          (r.title && r.title.toLowerCase().includes(q)) ||
          (r.faculty && r.faculty.toLowerCase().includes(q)) ||
          (r.provider && r.provider.toLowerCase().includes(q)) ||
          (r.subjectName && r.subjectName.toLowerCase().includes(q)) ||
          (Array.isArray(r.topicNames) && r.topicNames.some((t) => t.toLowerCase().includes(q)))
      );
    }
    return list;
  }, [resources, selectedCat, selectedType, selectedYear, subjectQuery, search]);

  const recentlyAdded = useMemo(() => resources.slice(0, 8), [resources]);

  const openResource = (r, lastPosition = 0) => {
    navigate(`/library/watch/${encodeURIComponent(r.id || r.resourceId)}`, {
      state: { resource: r.id ? r : undefined, lastPosition },
    });
  };

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.container}>
        <section className={styles.hero}>
          <div className={styles.heroGridOverlay} />
          <div className={styles.heroTop}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={15} /> Back to Dashboard
            </Link>
          </div>

          <div className={styles.heroTitleRow}>
            {/* Glowing 3D Open-Book & Media Player/Folders Hybrid SVG */}
            <div className={styles.hero3dIcon} aria-hidden="true">
              <svg width="78" height="78" viewBox="0 0 96 96" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="libFolderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#0284C7" />
                  </linearGradient>
                  <linearGradient id="libBookLeft" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="100%" stopColor="#CBD5E1" />
                  </linearGradient>
                  <linearGradient id="libBookRight" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#F8FAFC" />
                    <stop offset="100%" stopColor="#94A3B8" />
                  </linearGradient>
                  <linearGradient id="libPlayGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#22D3EE" />
                    <stop offset="100%" stopColor="#0D9488" />
                  </linearGradient>
                  <filter id="libCyanShadow" x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#22D3EE" floodOpacity="0.4" />
                  </filter>
                </defs>
                <g filter="url(#libCyanShadow)">
                  {/* Back 3D Folder */}
                  <path d="M18 24 C18 20, 21 17, 25 17 H40 L46 23 H72 C76 23, 79 26, 79 30 V58 C79 62, 76 65, 72 65 H25 C21 65, 18 62, 18 58 Z" fill="url(#libFolderGrad)" opacity="0.9" />
                  {/* Open Book Pages */}
                  <path d="M16 36 C26 32, 39 34, 48 40 V74 C39 68, 26 67, 16 70 Z" fill="url(#libBookLeft)" stroke="#BAE6FD" strokeWidth="1.2" />
                  <path d="M80 36 C70 32, 57 34, 48 40 V74 C57 68, 70 67, 80 70 Z" fill="url(#libBookRight)" stroke="#BAE6FD" strokeWidth="1.2" />
                  {/* Book Spine */}
                  <path d="M46 39 H50 V75 H46 Z" fill="#0E6BA8" />
                  {/* Glossy Floating Media Player Badge */}
                  <rect x="44" y="42" width="38" height="28" rx="9" fill="#0A3154" stroke="#67E8F9" strokeWidth="1.8" />
                  <circle cx="63" cy="56" r="9.5" fill="url(#libPlayGrad)" />
                  <path d="M60.5 51.5 L68 56 L60.5 60.5 Z" fill="#FFFFFF" />
                </g>
              </svg>
            </div>
            <div>
              <h1 className={styles.heroTitle}>Medical Learning Library</h1>
              <p className={styles.heroSub}>Your Complete Medical Learning Hub</p>
            </div>
          </div>

          {resources.length > 0 && (
            <div className={styles.searchBarWrap}>
              <Search size={18} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search Marrow, PrepLadder, Dr. Najeeb, Osmosis, books, topics, faculty, or subjects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
        </section>

        {/* Continue Learning & Recently Watched */}
        {(continueLearning.length > 0 || recentlyWatched.length > 0) && (
          <section className={styles.resumeGrid}>
            {continueLearning.length > 0 && (
              <div className={styles.resumePanel}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    <PlayCircle size={18} color="#0D9488" /> Continue Learning
                  </h2>
                </div>
                <div className={styles.hScroll}>
                  {continueLearning.map((p) => {
                    const pct = p.totalDuration > 0
                      ? Math.min(100, Math.round((p.lastPosition / p.totalDuration) * 100))
                      : 40;
                    const mins = Math.floor((p.lastPosition || 0) / 60);
                    const secs = Math.floor((p.lastPosition || 0) % 60);
                    return (
                      <div
                        key={p.resourceId}
                        className={styles.continueCard}
                        onClick={() => openResource(p, p.lastPosition)}
                      >
                        <div className={styles.continueTopRow}>
                          <span className={styles.continueProvider}>
                            {p.provider || 'Lecture'} {p.subjectName ? `· ${p.subjectName}` : ''}
                          </span>
                          <span className={styles.resumeTimeBadge}>
                            Resume at {mins}m {secs}s
                          </span>
                        </div>
                        <div className={styles.continueTitle}>
                          {p.title || 'Resume Lecture'}
                        </div>
                        <div className={styles.progressTrack}>
                          <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {recentlyWatched.length > 0 && (
              <div className={styles.resumePanel}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    <Clock size={17} color="#0284C7" /> Recently Watched &amp; Opened
                  </h2>
                </div>
                <div className={styles.recentList}>
                  {recentlyWatched.slice(0, 4).map((p) => {
                    const isPdf = String(p.resourceType || '').toLowerCase() === 'pdf' || String(p.title || '').toLowerCase().endsWith('.pdf');
                    return (
                      <div
                        key={`rw-${p.resourceId}`}
                        className={styles.recentItemCard}
                        onClick={() => openResource(p, p.lastPosition)}
                      >
                        <span className={isPdf ? styles.recentTypePdf : styles.recentTypeVideo}>
                          {isPdf ? 'PDF' : 'VIDEO'}
                        </span>
                        <div className={styles.recentInfo}>
                          <div className={styles.recentTitle}>{p.title}</div>
                          <div className={styles.recentDate}>
                            {new Date(p.lastAccessedAt).toLocaleDateString()}
                          </div>
                        </div>
                        <span className={styles.recentArrowBtn}>
                          <ChevronRight size={15} />
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Curated Library Section (shown when curated resources exist) */}
        {!loading && resources.length > 0 && (
          <section className={styles.sectionBlock}>
            <div className={styles.filterRow}>
              <button
                type="button"
                className={`${styles.pill} ${selectedCat === 'all' ? styles.pillActive : ''}`}
                onClick={() => setSelectedCat('all')}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`${styles.pill} ${selectedCat === cat.id ? styles.pillActive : ''}`}
                  onClick={() => setSelectedCat(cat.id)}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className={styles.filterRow}>
              {TYPE_FILTERS.map((tf) => (
                <button
                  key={tf.key}
                  type="button"
                  className={`${styles.pill} ${selectedType === tf.key ? styles.pillActive : ''}`}
                  onClick={() => setSelectedType(tf.key)}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            <div className={styles.controlsRow}>
              <div className={styles.filterRow} style={{ marginBottom: 0, flex: 1 }}>
                {YEAR_FILTERS.map((y) => (
                  <button
                    key={y}
                    type="button"
                    className={`${styles.pill} ${selectedYear === y ? styles.pillActive : ''}`}
                    onClick={() => setSelectedYear(y)}
                  >
                    {y}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className={styles.subjectInput}
                placeholder="Filter by subject (e.g., Pathology)..."
                value={subjectQuery}
                onChange={(e) => setSubjectQuery(e.target.value)}
              />
            </div>

            {recentlyAdded.length > 0 && !search && selectedCat === 'all' && selectedType === 'all' && (
              <div className={styles.sectionHeader}>
                <h2 className={styles.sectionTitle}>
                  <Sparkles size={17} color="#D97706" /> Curated Lectures &amp; Books
                </h2>
              </div>
            )}

            <div className={styles.grid}>
              {filteredResources.map((r) => {
                const isVideo = r.resourceType === 'video';
                return (
                  <article key={r.id} className={styles.card}>
                    <div className={styles.thumbWrap}>
                      {r.thumbnail ? (
                        <img src={r.thumbnail} alt={r.title} className={styles.thumbImg} loading="lazy" />
                      ) : isVideo ? (
                        <PlayCircle size={42} color="#1D4ED8" />
                      ) : (
                        <BookOpen size={42} color="#0D9488" />
                      )}
                      <span className={styles.typeTag}>
                        {r.provider || String(r.resourceType).toUpperCase()}
                      </span>
                      {(r.duration || r.fileSize) && (
                        <span className={styles.metaTag}>{r.duration || r.fileSize}</span>
                      )}
                    </div>

                    <div className={styles.cardBody}>
                      <h3 className={styles.cardTitle}>
                        {r.isPremium && <Lock size={13} color="#D97706" style={{ marginRight: 5 }} />}
                        {r.title}
                      </h3>
                      <div className={styles.cardSub}>
                        {[r.faculty, r.subjectName, r.topicNames?.[0]].filter(Boolean).join(' · ') || 'Medical Resource'}
                      </div>

                      <div className={styles.tagRow}>
                        <span className={styles.softTag}>{String(r.resourceType).toUpperCase()}</span>
                        {r.year && r.year !== 'All Years' && <span className={styles.softTag}>{r.year}</span>}
                        <span className={styles.softTag}>
                          {new Date(r.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <div className={styles.cardFooter}>
                        <button
                          type="button"
                          className={styles.openBtn}
                          onClick={() => openResource(r)}
                        >
                          {isVideo ? <><PlayCircle size={15} /> Watch Now</> : <><FileText size={15} /> Read Now</>}
                        </button>
                        <BookmarkButton
                          item={{
                            content_type: isVideo ? 'video' : 'study_note',
                            content_id: String(r.id),
                            title: r.title,
                            description: r.description || '',
                            subject: r.subjectName || r.provider || 'Medical Learning Library',
                            topic: r.topicNames?.[0] || r.provider || '',
                            target_route: `/library/watch/${encodeURIComponent(r.id)}`,
                            metadata: { resourceId: r.id },
                          }}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* All Lecture Videos, PDFs & Notes — shown immediately without needing any click */}
        <TelegramMediaSection key={initialChannel} channel={initialChannel} initialLimit={300} />
      </main>
      <Footer />
      <BottomNav />
    </div>
  );
}
