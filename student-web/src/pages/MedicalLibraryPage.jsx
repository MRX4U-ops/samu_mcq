import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft, Search, PlayCircle, BookOpen, FileText, Clock,
  Sparkles, Lock, Film, Layers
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

  const [mode, setMode] = useState(searchParams.get('channel') ? 'telegram' : 'library');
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
          <div className={styles.heroTop}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={15} /> Back to Dashboard
            </Link>

            <div className={styles.modeSwitch}>
              <button
                type="button"
                className={`${styles.modeBtn} ${mode === 'library' ? styles.modeBtnActive : ''}`}
                onClick={() => setMode('library')}
              >
                Curated Library
              </button>
              <button
                type="button"
                className={`${styles.modeBtn} ${mode === 'telegram' ? styles.modeBtnActive : ''}`}
                onClick={() => setMode('telegram')}
              >
                Telegram Live Channels
              </button>
            </div>
          </div>

          <div className={styles.heroTitleRow}>
            <div className={styles.heroIcon}>
              <Film size={27} />
            </div>
            <div>
              <h1 className={styles.heroTitle}>Medical Learning Library</h1>
              <p className={styles.heroSub}>Your Complete Medical Learning Hub</p>
            </div>
          </div>

          {mode === 'library' && (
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

        {mode === 'telegram' ? (
          <TelegramMediaSection key={initialChannel} channel={initialChannel} initialLimit={300} />
        ) : (
          <>
            {/* Continue Learning */}
            {continueLearning.length > 0 && (
              <section className={styles.sectionBlock}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    <PlayCircle size={18} color="#2563EB" /> Continue Learning
                  </h2>
                </div>
                <div className={styles.hScroll}>
                  {continueLearning.map((p) => {
                    const pct = p.totalDuration > 0
                      ? Math.min(100, Math.round((p.lastPosition / p.totalDuration) * 100))
                      : 15;
                    return (
                      <div
                        key={p.resourceId}
                        className={styles.continueCard}
                        onClick={() => openResource(p, p.lastPosition)}
                      >
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#1D4ED8' }}>
                          {p.provider || 'Lecture'} {p.subjectName ? `· ${p.subjectName}` : ''}
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginTop: 3 }}>
                          {p.title || 'Resume Lecture'}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                          Resume at {Math.floor((p.lastPosition || 0) / 60)}m {Math.floor((p.lastPosition || 0) % 60)}s
                        </div>
                        <div className={styles.progressTrack}>
                          <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Recently Watched */}
            {recentlyWatched.length > 0 && (
              <section className={styles.sectionBlock}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    <Clock size={17} color="#0D9488" /> Recently Watched &amp; Opened
                  </h2>
                </div>
                <div className={styles.hScroll}>
                  {recentlyWatched.slice(0, 6).map((p) => (
                    <div
                      key={`rw-${p.resourceId}`}
                      className={styles.continueCard}
                      style={{ borderColor: '#E2E8F0' }}
                      onClick={() => openResource(p, p.lastPosition)}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>
                        {String(p.resourceType || 'video').toUpperCase()} · {new Date(p.lastAccessedAt).toLocaleDateString()}
                      </div>
                      <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0F172A', marginTop: 3 }}>
                        {p.title}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Dynamic Admin-Managed Categories */}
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

            {/* Resource Type Filters */}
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

            {/* Year Filters + Searchable Subject */}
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

            {/* Recently Added Strip when unfiltered */}
            {recentlyAdded.length > 0 && !search && selectedCat === 'all' && selectedType === 'all' && (
              <section className={styles.sectionBlock}>
                <div className={styles.sectionHeader}>
                  <h2 className={styles.sectionTitle}>
                    <Sparkles size={17} color="#D97706" /> Recently Added Resources
                  </h2>
                </div>
              </section>
            )}

            {/* Resource Cards Grid */}
            {loading ? (
              <div className={styles.emptyBox}>Loading Medical Learning Library...</div>
            ) : filteredResources.length === 0 ? (
              <div className={styles.emptyBox}>
                <Layers size={34} color="#94A3B8" style={{ marginBottom: 8 }} />
                <div style={{ fontWeight: 700, fontSize: 16, color: '#0F172A', marginBottom: 4 }}>
                  {resources.length === 0 ? 'No Curated Library Resources Yet' : 'No Matching Resources Found'}
                </div>
                <p style={{ margin: '0 auto 14px', maxWidth: 440, fontSize: 13.5 }}>
                  {resources.length === 0
                    ? 'Admins can add Marrow, PrepLadder, Dr. Najeeb, Osmosis lectures, PDFs, and books in Admin Panel → Medical Library, or switch to Telegram Live Channels above.'
                    : 'Try clearing your search or switching category/year filters.'}
                </p>
                <button
                  type="button"
                  className={styles.pill}
                  onClick={() => setMode('telegram')}
                >
                  Open Telegram Live Channels
                </button>
              </div>
            ) : (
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
            )}
          </>
        )}
      </main>
      <Footer />
      <BottomNav />
    </div>
  );
}
