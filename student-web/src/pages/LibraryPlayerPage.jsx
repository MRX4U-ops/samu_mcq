import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useLocation, useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, BookOpen, FileText, PlayCircle, Stethoscope,
  Sparkles, Lock, ExternalLink, CheckCircle2
} from 'lucide-react';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import MedicalVideoPlayer from '../components/MedicalVideoPlayer';
import LectureMcqPanel from '../components/LectureMcqPanel';
import BookmarkButton from '../components/BookmarkButton';
import { supabase } from '../lib/supabase';
import styles from './LibraryPlayerPage.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

async function getToken() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token || '';
}

function resolveStreamUrl(rawUrl, token) {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('telegram://')) {
    if (!token) return '';
    const rest = rawUrl.replace('telegram://', '');
    const [ch, msgId] = rest.split('/');
    const channel = ch === 'notes' ? 'notes' : 'default';
    return `${API_BASE_URL}/api/telegram/stream/${encodeURIComponent(msgId)}?channel=${channel}&token=${encodeURIComponent(token)}`;
  }
  return rawUrl;
}

export default function LibraryPlayerPage() {
  const { resourceId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requiresUpgrade, setRequiresUpgrade] = useState(false);
  const [resource, setResource] = useState(location.state?.resource || null);
  const [related, setRelated] = useState(null);
  const [token, setToken] = useState('');
  const [initialPosition, setInitialPosition] = useState(location.state?.lastPosition || 0);

  const [activeTab, setActiveTab] = useState('overview');
  const [inlineMcqIdx, setInlineMcqIdx] = useState(0);
  const [inlineAnswers, setInlineAnswers] = useState({});

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      setRequiresUpgrade(false);
      try {
        const tok = await getToken();
        if (cancelled) return;
        setToken(tok);

        // If opened from live Telegram item without a library DB id (supports browser refresh via query params)
        if (resourceId?.startsWith('tg-')) {
          const tgMsgId = resourceId.slice(3);
          const fallbackChannel = searchParams.get('channel') === 'notes' ? 'notes' : 'default';
          const fallbackResource = location.state?.resource || {
            id: resourceId,
            title: searchParams.get('title') || 'Lecture Video',
            description: '',
            resourceType: 'video',
            provider: 'Medical Learning Library',
            subjectName: searchParams.get('subject') || '',
            sourceUrl: `telegram://${fallbackChannel}/${tgMsgId}`,
          };
          setResource(fallbackResource);
          setRelated({
            relatedMcqTopics: [],
            relatedMcqItems: [],
            relatedBooksAndPdfs: Array.isArray(location.state?.attachedNotes) ? location.state.attachedNotes : [],
            relatedNotes: [],
            relatedVideos: [],
            relatedClinicalCases: [],
          });
          // Fetch saved progress if any
          const pRes = await fetch(`${API_BASE_URL}/api/library/progress`, {
            headers: { Authorization: `Bearer ${tok}` },
          });
          if (pRes.ok) {
            const pData = await pRes.json();
            const match = (pData.items || []).find((p) => p.resourceId === resourceId);
            if (match && !cancelled) setInitialPosition(match.lastPosition || 0);
          }
          setLoading(false);
          return;
        }

        const [res, pRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/library/resources/${encodeURIComponent(resourceId)}`, {
            headers: { Authorization: `Bearer ${tok}` },
          }),
          fetch(`${API_BASE_URL}/api/library/progress`, {
            headers: { Authorization: `Bearer ${tok}` },
          }),
        ]);

        const data = await res.json();
        if (res.status === 403 && data.requiresUpgrade) {
          if (!cancelled) {
            setRequiresUpgrade(true);
            setResource(data.resource || null);
          }
          return;
        }
        if (!res.ok) throw new Error(data.message || 'Resource not found');

        if (!cancelled) {
          setResource(data.resource);
          setRelated(data.related);
        }

        if (pRes.ok) {
          const pData = await pRes.json();
          const match = (pData.items || []).find((p) => p.resourceId === resourceId);
          if (match && !cancelled) setInitialPosition(match.lastPosition || 0);
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load resource');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [resourceId]);

  const handleProgress = useCallback(async ({ lastPosition, totalDuration, watchedDelta }) => {
    if (!resource || !token) return;
    try {
      await fetch(`${API_BASE_URL}/api/library/progress`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          resourceId: resource.id,
          title: resource.title,
          resourceType: resource.resourceType,
          provider: resource.provider,
          subjectName: resource.subjectName,
          thumbnail: resource.thumbnail,
          sourceUrl: resource.sourceUrl,
          lastPosition,
          totalDuration,
          watchedDelta,
          lastTopicId: resource.topicIds?.[0] || '',
        }),
      });
    } catch {}
  }, [resource, token]);

  const streamUrl = useMemo(
    () => resolveStreamUrl(resource?.sourceUrl, token),
    [resource?.sourceUrl, token]
  );

  // Build only non-empty tabs (never show empty sections!)
  const availableTabs = useMemo(() => {
    const tabs = [{ id: 'overview', label: 'Overview' }];
    if (!related) return tabs;
    if ((related.relatedMcqTopics?.length || 0) > 0 || (related.relatedMcqItems?.length || 0) > 0) {
      tabs.push({ id: 'mcqs', label: 'Related MCQs' });
    }
    if ((related.relatedBooksAndPdfs?.length || 0) > 0 || (related.relatedNotes?.length || 0) > 0) {
      tabs.push({ id: 'books', label: 'Books & Notes' });
    }
    if ((related.relatedVideos?.length || 0) > 0) {
      tabs.push({ id: 'videos', label: 'Related Videos' });
    }
    if ((related.relatedClinicalCases?.length || 0) > 0) {
      tabs.push({ id: 'cases', label: 'Clinical Cases' });
    }
    return tabs;
  }, [related]);

  const hasAnyRelated = availableTabs.length > 1;

  if (requiresUpgrade) {
    return (
      <div className={styles.page}>
        <Navbar />
        <main className={styles.container}>
          <div className={styles.upgradeCard}>
            <Lock size={38} color="#D97706" />
            <h2 style={{ margin: '12px 0 6px' }}>{resource?.title || 'Premium Medical Lecture'}</h2>
            <p style={{ color: '#64748B', marginBottom: 20 }}>
              This resource requires an active Pro subscription. Upgrade to unlock all lectures, PDFs, and integrated MCQs.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/subscribe" className={styles.relActionBtn} style={{ padding: '10px 18px', fontSize: 14 }}>
                Upgrade to Pro
              </Link>
              <Link to="/telegram-media" className={styles.backBtn}>Back to Library</Link>
            </div>
          </div>
        </main>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.container}>
        <div className={styles.topBar}>
          <Link to="/telegram-media" className={styles.backBtn}>
            <ChevronLeft size={16} /> Back to Medical Learning Library
          </Link>
          {resource && (
            <BookmarkButton
              variant="pill"
              item={{
                content_type: resource.resourceType === 'video' ? 'video' : 'study_note',
                content_id: String(resource.id),
                title: resource.title,
                description: resource.description || '',
                subject: resource.subjectName || resource.provider || 'Medical Learning Library',
                topic: resource.topicNames?.[0] || resource.provider || '',
                target_route: `/library/watch/${encodeURIComponent(resource.id)}`,
                metadata: { resourceId: resource.id },
              }}
            />
          )}
        </div>

        {loading && !resource ? (
          <div className={styles.infoCard}>Loading Medical Learning Resource...</div>
        ) : error ? (
          <div className={styles.infoCard}>
            <p style={{ color: '#DC2626', fontWeight: 700, margin: 0 }}>{error}</p>
          </div>
        ) : resource && (
          <div className={styles.layout} style={!hasAnyRelated ? { gridTemplateColumns: '1fr' } : undefined}>
            {/* Left / Top: Video Player or Document Viewer + Details */}
            <div className={styles.mainCol}>
              {resource.resourceType === 'video' ? (
                streamUrl ? (
                  <MedicalVideoPlayer
                    src={streamUrl}
                    poster={resource.thumbnail}
                    subtitleUrl={resource.subtitleUrl}
                    initialPosition={initialPosition}
                    onProgress={handleProgress}
                    title={resource.title}
                  />
                ) : (
                  <div className={styles.infoCard}>Preparing video stream...</div>
                )
              ) : resource.resourceType === 'image' ? (
                <div className={styles.docViewer} style={{ padding: 16, textAlign: 'center' }}>
                  <img src={streamUrl} alt={resource.title} style={{ maxWidth: '100%', maxHeight: 560, borderRadius: 12 }} />
                </div>
              ) : resource.resourceType === 'note' && !streamUrl.startsWith('http') && !streamUrl.startsWith('/') ? (
                <div className={styles.infoCard}>
                  <h3 style={{ marginTop: 0 }}>Study Note</h3>
                  <p className={styles.desc}>{resource.description || resource.title}</p>
                </div>
              ) : (
                <div className={styles.docViewer}>
                  <iframe title={resource.title} src={streamUrl} className={styles.docFrame} />
                  <div style={{ padding: '10px 14px', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end' }}>
                    <a href={streamUrl} target="_blank" rel="noreferrer" className={styles.relActionBtn}>
                      Open in New Tab <ExternalLink size={13} />
                    </a>
                  </div>
                </div>
              )}

              <div className={styles.infoCard}>
                <div className={styles.infoTop}>
                  <div>
                    <div className={styles.badges}>
                      <span className={styles.badgeBlue}>{resource.provider || 'Library'}</span>
                      <span className={styles.badgeSoft}>{String(resource.resourceType || 'video').toUpperCase()}</span>
                      {resource.year && resource.year !== 'All Years' && (
                        <span className={styles.badgeSoft}>{resource.year}</span>
                      )}
                      {resource.subjectName && <span className={styles.badgeSoft}>{resource.subjectName}</span>}
                      {resource.duration && <span className={styles.badgeSoft}>{resource.duration}</span>}
                      {resource.fileSize && <span className={styles.badgeSoft}>{resource.fileSize}</span>}
                      {resource.resourceType === 'video' && (
                        <button
                          type="button"
                          onClick={() => document.getElementById('lecture-mcqs-section')?.scrollIntoView({ behavior: 'smooth' })}
                          style={{
                            marginLeft: 'auto',
                            padding: '5px 12px',
                            borderRadius: 999,
                            border: 'none',
                            background: 'linear-gradient(135deg, #4F46E5, #0D9488)',
                            color: '#FFFFFF',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          Practice Related MCQs ↓
                        </button>
                      )}
                    </div>
                    <h1 className={styles.title}>{resource.title}</h1>
                    {resource.faculty && (
                      <div style={{ fontSize: 13, color: '#64748B', fontWeight: 600 }}>
                        Faculty: {resource.faculty}
                      </div>
                    )}
                  </div>
                </div>
                {resource.description && <p className={styles.desc}>{resource.description}</p>}
              </div>

              {resource.resourceType === 'video' && token && (
                <div id="lecture-mcqs-section">
                  <LectureMcqPanel
                    videoId={resource.id}
                    title={resource.title}
                    subjectName={resource.subjectName || resource.provider || ''}
                    token={token}
                  />
                </div>
              )}
            </div>

            {/* Right / Bottom: Integrated Related Learning Material (Only shown if relationships exist) */}
            {hasAnyRelated && (
              <aside className={styles.relatedPanel}>
                <h2 className={styles.relatedHeading}>Related Learning Material</h2>

                <div className={styles.tabsRow}>
                  {availableTabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`${styles.tabBtn} ${activeTab === t.id ? styles.tabBtnActive : ''}`}
                      onClick={() => setActiveTab(t.id)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* A. Related MCQs */}
                {(activeTab === 'overview' || activeTab === 'mcqs') &&
                  ((related?.relatedMcqTopics?.length || 0) > 0 || (related?.relatedMcqItems?.length || 0) > 0) && (
                  <div className={styles.relSection}>
                    <h3 className={styles.relSectionTitle}>
                      <Sparkles size={15} color="#4F46E5" /> Related MCQs
                    </h3>
                    {(related.relatedMcqTopics || []).map((t) => (
                      <div key={t.topicId} className={styles.relCard}>
                        <div>
                          <div className={styles.relCardTitle}>{t.topicTitle}</div>
                          <div className={styles.relCardSub}>{t.count} MCQs available</div>
                        </div>
                        <button
                          type="button"
                          className={styles.relActionBtn}
                          onClick={() => navigate(`/quiz?topicId=${encodeURIComponent(t.topicId)}&taskType=test`)}
                        >
                          Practice MCQs
                        </button>
                      </div>
                    ))}

                    {activeTab === 'mcqs' && (related.relatedMcqItems || []).length > 0 && (() => {
                      const q = related.relatedMcqItems[inlineMcqIdx];
                      const chosen = inlineAnswers[q.id];
                      return (
                        <div className={styles.inlineMcqCard}>
                          <div style={{ fontSize: 11.5, fontWeight: 700, color: '#4338CA', marginBottom: 4 }}>
                            Quick Practice ({inlineMcqIdx + 1} / {related.relatedMcqItems.length}) — Video progress preserved
                          </div>
                          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#0F172A' }}>{q.question}</div>
                          {(q.options || []).map((opt, oi) => (
                            <button
                              key={oi}
                              type="button"
                              className={`${styles.inlineOpt} ${chosen === oi ? styles.inlineOptSelected : ''}`}
                              onClick={() => setInlineAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                            >
                              {String.fromCharCode(65 + oi)}. {opt}
                              {chosen === oi && <CheckCircle2 size={13} style={{ marginLeft: 6, verticalAlign: 'middle' }} />}
                            </button>
                          ))}
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
                            <button
                              type="button"
                              className={styles.tabBtn}
                              disabled={inlineMcqIdx === 0}
                              onClick={() => setInlineMcqIdx((i) => Math.max(0, i - 1))}
                            >
                              Prev
                            </button>
                            <button
                              type="button"
                              className={styles.tabBtn}
                              disabled={inlineMcqIdx >= related.relatedMcqItems.length - 1}
                              onClick={() => setInlineMcqIdx((i) => i + 1)}
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* B. Related Books, PDFs & Notes */}
                {(activeTab === 'overview' || activeTab === 'books') &&
                  ((related?.relatedBooksAndPdfs?.length || 0) > 0 || (related?.relatedNotes?.length || 0) > 0) && (
                  <div className={styles.relSection}>
                    <h3 className={styles.relSectionTitle}>
                      <BookOpen size={15} color="#0D9488" /> Related Books, PDFs &amp; Notes
                    </h3>
                    {[...(related.relatedBooksAndPdfs || []), ...(related.relatedNotes || [])].map((b) => (
                      <div key={b.id} className={styles.relCard}>
                        <div>
                          <div className={styles.relCardTitle}>{b.title}</div>
                          <div className={styles.relCardSub}>
                            {b.provider} · {String(b.resourceType).toUpperCase()} {b.fileSize ? `· ${b.fileSize}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          className={styles.relActionBtn}
                          onClick={() => navigate(`/library/watch/${encodeURIComponent(b.id)}`)}
                        >
                          <FileText size={12} /> Open
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* C. Related Lectures */}
                {(activeTab === 'overview' || activeTab === 'videos') && (related?.relatedVideos?.length || 0) > 0 && (
                  <div className={styles.relSection}>
                    <h3 className={styles.relSectionTitle}>
                      <PlayCircle size={15} color="#2563EB" /> Related Lectures
                    </h3>
                    {related.relatedVideos.map((v) => (
                      <div key={v.id} className={styles.relCard}>
                        <div>
                          <div className={styles.relCardTitle}>{v.title}</div>
                          <div className={styles.relCardSub}>
                            {v.provider} {v.duration ? `· ${v.duration}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          className={styles.relActionBtn}
                          onClick={() => navigate(`/library/watch/${encodeURIComponent(v.id)}`)}
                        >
                          Watch Next
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* D. Related Clinical Cases */}
                {(activeTab === 'overview' || activeTab === 'cases') && (related?.relatedClinicalCases?.length || 0) > 0 && (
                  <div className={styles.relSection}>
                    <h3 className={styles.relSectionTitle}>
                      <Stethoscope size={15} color="#D97706" /> Related Clinical Cases
                    </h3>
                    {related.relatedClinicalCases.map((c) => (
                      <div key={c.id} className={styles.relCard}>
                        <div>
                          <div className={styles.relCardTitle}>{c.title}</div>
                          <div className={styles.relCardSub}>
                            {c.specialty} · {c.difficulty} · {c.totalQuestions} Qs
                          </div>
                        </div>
                        <Link to="/clinical-case" state={{ caseId: c.id }} className={styles.relActionBtn}>
                          Practice Case
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </aside>
            )}
          </div>
        )}
      </main>
      <BottomNav />
    </div>
  );
}
