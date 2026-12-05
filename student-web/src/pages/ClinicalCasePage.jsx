import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Stethoscope, Clock, Award, ChevronRight, ChevronLeft,
  Activity, Beaker, CheckCircle2, XCircle, Calendar, BookOpen,
  Sparkles, Lock, Play, Eye, Lightbulb
} from 'lucide-react';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import BookmarkButton from '../components/BookmarkButton';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import styles from './ClinicalCasePage.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

async function authHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function ClinicalCasePage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('today'); // 'today' | 'specialties' | 'calendar'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Featured & Active Case state
  const [todayCase, setTodayCase] = useState(null);
  const [todayAttempt, setTodayAttempt] = useState(null);
  const [streak, setStreak] = useState({ currentStreak: 0, longestStreak: 0 });

  // Player state
  const [activeCase, setActiveCase] = useState(null);
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [currentStageIdx, setCurrentStageIdx] = useState(0);
  const [feedbackMap, setFeedbackMap] = useState({});
  const [submittingQ, setSubmittingQ] = useState(null);
  const [completing, setCompleting] = useState(false);
  const [newlyUnlocked, setNewlyUnlocked] = useState([]);
  const startTsRef = useRef(Date.now());

  // Archive / Specialties / Calendar
  const [specialties, setSpecialties] = useState([]);
  const [selectedSpecialty, setSelectedSpecialty] = useState('all');
  const [archiveCases, setArchiveCases] = useState([]);

  const loadToday = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE_URL}/api/clinical-cases/today`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load Case of the Day');
      setTodayCase(data.case || null);
      setTodayAttempt(data.attempt || null);
      if (data.streak) setStreak(data.streak);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadArchive = useCallback(async (spec = selectedSpecialty) => {
    try {
      const headers = await authHeaders();
      const [specRes, archRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/clinical-cases/specialties`, { headers }),
        fetch(`${API_BASE_URL}/api/clinical-cases/archive?specialty=${encodeURIComponent(spec)}`, { headers }),
      ]);
      if (specRes.ok) {
        const sData = await specRes.json();
        setSpecialties(sData.specialties || []);
      }
      if (archRes.ok) {
        const aData = await archRes.json();
        setArchiveCases(aData.cases || []);
      }
    } catch {}
  }, [selectedSpecialty]);

  useEffect(() => {
    if (user?.id) {
      loadToday();
      loadArchive('all');
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible' && user?.id) {
        loadToday();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user?.id, loadToday, loadArchive]);

  const openCasePlayer = async (caseId) => {
    setError('');
    try {
      const headers = await authHeaders();
      await fetch(`${API_BASE_URL}/api/clinical-cases/${caseId}/open`, { method: 'POST', headers });
      const res = await fetch(`${API_BASE_URL}/api/clinical-cases/${caseId}`, { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not open clinical case');

      setActiveCase(data.case);
      setActiveAttempt(data.attempt || { answers: {}, status: 'in_progress' });
      setFeedbackMap({});
      setNewlyUnlocked([]);
      setCurrentStageIdx(0);
      startTsRef.current = Date.now();
      setPlaying(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSelectOption = async (questionId, optionIndex) => {
    if (!activeCase || submittingQ || activeAttempt?.status === 'completed') return;
    if (activeAttempt?.answers?.[questionId] !== undefined) return;

    setSubmittingQ(questionId);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE_URL}/api/clinical-cases/${activeCase.id}/answer`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ questionId, selectedIndex: optionIndex }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit answer');

      setActiveAttempt((prev) => ({
        ...(prev || {}),
        answers: {
          ...(prev?.answers || {}),
          [questionId]: { selectedIndex: optionIndex, isCorrect: data.isCorrect },
        },
      }));
      setFeedbackMap((prev) => ({ ...prev, [questionId]: data }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingQ(null);
    }
  };

  const handleCompleteCase = async () => {
    if (!activeCase || completing) return;
    setCompleting(true);
    try {
      const headers = await authHeaders();
      const elapsedSec = Math.max(1, Math.round((Date.now() - startTsRef.current) / 1000));
      const res = await fetch(`${API_BASE_URL}/api/clinical-cases/${activeCase.id}/complete`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ timeTakenSec: elapsedSec }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to complete case');

      setActiveAttempt(data.attempt);
      setNewlyUnlocked(data.newlyUnlocked || []);
      if (data.streak) setStreak(data.streak);
      await loadToday();
      await loadArchive(selectedSpecialty);
    } catch (err) {
      setError(err.message);
    } finally {
      setCompleting(false);
    }
  };

  // ── PROGRESSIVE CLINICAL CASE PLAYER ──
  if (playing && activeCase) {
    const stages = activeCase.stages || [];
    const currentStage = stages[currentStageIdx];
    const isCompleted = activeAttempt?.status === 'completed';
    const stageQuestions = currentStage?.questions || [];
    const allStageAnswered = stageQuestions.every((q) => activeAttempt?.answers?.[q.id] !== undefined);
    const isLastStage = currentStageIdx === stages.length - 1;

    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.container}>
          <button type="button" className={styles.playerBackBtn} onClick={() => setPlaying(false)}>
            <ChevronLeft size={18} /> Back to Case of the Day
          </button>

          <div className={styles.playerHeader}>
            <div>
              <span className={styles.clinicalBadge}>CLINICAL</span>
              <span className={styles.specBadge}>{activeCase.specialty}</span>
              <span className={styles.diffBadge}>{activeCase.difficulty}</span>
              <h1 className={styles.playerTitle}>{activeCase.title}</h1>
            </div>
            <div className={styles.stageIndicator} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span>Stage {currentStageIdx + 1} of {stages.length}</span>
              <BookmarkButton
                variant="pill"
                size={14}
                item={{
                  content_type: 'clinical_case',
                  content_id: String(activeCase.id),
                  title: activeCase.title,
                  description: activeCase.clinicalScenario || '',
                  subject: activeCase.specialty || 'Clinical Medicine',
                  topic: `${activeCase.difficulty || 'Clinical'} Case`,
                  folder_name: 'Clinical Cases',
                  target_route: '/clinical-case',
                  metadata: { caseId: activeCase.id, specialty: activeCase.specialty },
                }}
              />
            </div>
          </div>

          {/* Patient Info Card */}
          <div className={styles.patientCard}>
            <div className={styles.sectionHeading}><Stethoscope size={16} /> Patient Information</div>
            <div className={styles.patientGrid}>
              <div><span>Age / Sex</span><strong>{activeCase.patientInfo?.age || '—'} / {activeCase.patientInfo?.sex || '—'}</strong></div>
              <div><span>Chief Complaint</span><strong>{activeCase.patientInfo?.chiefComplaint || '—'}</strong></div>
              <div><span>Duration</span><strong>{activeCase.patientInfo?.duration || '—'}</strong></div>
              <div><span>History</span><strong>{activeCase.patientInfo?.medicalHistory || 'None reported'}</strong></div>
              <div><span>Medications</span><strong>{activeCase.patientInfo?.medications || 'None'}</strong></div>
              <div><span>Family / Social</span><strong>{[activeCase.patientInfo?.familyHistory, activeCase.patientInfo?.socialHistory].filter(Boolean).join(' · ') || '—'}</strong></div>
            </div>
          </div>

          {/* Stage Stepper */}
          <div className={styles.stepper}>
            {stages.map((st, idx) => {
              const unlocked = isCompleted || idx <= currentStageIdx;
              return (
                <button
                  key={st.stageNumber}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => unlocked && setCurrentStageIdx(idx)}
                  className={`${styles.stepPill} ${idx === currentStageIdx ? styles.stepPillActive : ''} ${!unlocked ? styles.stepPillLocked : ''}`}
                >
                  {!unlocked && <Lock size={11} />} Stage {idx + 1}
                </button>
              );
            })}
          </div>

          {/* Active Stage Content */}
          {currentStage && (
            <div className={styles.stageCard}>
              <h2 className={styles.stageTitle}>{currentStage.title}</h2>
              <p className={styles.stageNarrative}>{currentStage.narrative}</p>

              {currentStage.vitals && Object.keys(currentStage.vitals).length > 0 && (
                <div className={styles.subBlock}>
                  <div className={styles.subHeading}><Activity size={15} color="#0F766E" /> Vital Signs</div>
                  <div className={styles.vitalsGrid}>
                    {Object.entries(currentStage.vitals).map(([k, v]) => (
                      <div key={k} className={styles.vitalCell}>
                        <span>{k}</span>
                        <strong>{v}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(currentStage.labs) && currentStage.labs.length > 0 && (
                <div className={styles.subBlock}>
                  <div className={styles.subHeading}><Beaker size={15} color="#0F766E" /> Investigation Results</div>
                  <table className={styles.labTable}>
                    <thead>
                      <tr><th>Investigation</th><th>Finding / Result</th></tr>
                    </thead>
                    <tbody>
                      {currentStage.labs.map((l, i) => (
                        <tr key={i}><td>{l.test}</td><td><strong>{l.result}</strong></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {Array.isArray(currentStage.images) && currentStage.images.length > 0 && (
                <div className={styles.subBlock}>
                  {currentStage.images.map((imgUrl, i) => (
                    <img key={i} src={imgUrl} alt={`Clinical finding ${i + 1}`} className={styles.caseImage} />
                  ))}
                </div>
              )}

              {/* Stage Questions */}
              <div className={styles.questionsStack}>
                {stageQuestions.map((q, qIdx) => {
                  const ans = activeAttempt?.answers?.[q.id];
                  const fb = feedbackMap[q.id] || (ans !== undefined ? q : null);
                  const answered = ans !== undefined;

                  return (
                    <div key={q.id} className={styles.qCard}>
                      <div className={styles.qMetaRow}>
                        <span className={styles.qTypeBadge}>{q.questionType}</span>
                        <span className={styles.skillBadge}>{q.skillCategory}</span>
                      </div>
                      <h3 className={styles.qPrompt}>Q{qIdx + 1}. {q.question}</h3>

                      <div className={styles.optionsCol}>
                        {(q.options || []).map((opt, oIdx) => {
                          const isSelected = ans?.selectedIndex === oIdx;
                          const isCorrectOpt = fb && Number(fb.correctIndex) === oIdx;
                          let cls = styles.optBtn;
                          if (answered || isCompleted) {
                            if (isCorrectOpt) cls += ` ${styles.optCorrect}`;
                            else if (isSelected) cls += ` ${styles.optWrong}`;
                          }
                          return (
                            <button
                              key={oIdx}
                              type="button"
                              className={cls}
                              disabled={answered || isCompleted || submittingQ === q.id}
                              onClick={() => handleSelectOption(q.id, oIdx)}
                            >
                              <span className={styles.optKey}>{String.fromCharCode(65 + oIdx)}</span>
                              <span className={styles.optLabel}>{opt}</span>
                              {(answered || isCompleted) && isCorrectOpt && <CheckCircle2 size={18} color="#10B981" />}
                              {(answered || isCompleted) && isSelected && !isCorrectOpt && <XCircle size={18} color="#EF4444" />}
                            </button>
                          );
                        })}
                      </div>

                      {fb && (answered || isCompleted) && (
                        <div className={styles.reasoningCard}>
                          <div className={styles.reasoningTitle}>
                            <Lightbulb size={16} color="#0F766E" /> Clinical Reasoning Analysis
                          </div>
                          <div><strong>Correct Answer:</strong> {q.options?.[fb.correctIndex]}</div>
                          {fb.clinicalReasoning && <div><strong>Clinical Reasoning:</strong> {fb.clinicalReasoning}</div>}
                          {fb.wrongOptionsAnalysis && <div><strong>Why Other Options Are Incorrect:</strong> {fb.wrongOptionsAnalysis}</div>}
                          {fb.clinicalClues && <div><strong>Important Clinical Clues:</strong> {fb.clinicalClues}</div>}
                          {fb.examPearls && <div><strong>Exam Pearls:</strong> {fb.examPearls}</div>}
                          {fb.learningPoint && (
                            <div className={styles.learningPoint}>
                              <strong>Learning Point:</strong> {fb.learningPoint}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className={styles.stageFooter}>
                {currentStageIdx > 0 && (
                  <button type="button" className={styles.secondaryBtn} onClick={() => setCurrentStageIdx((i) => i - 1)}>
                    ← Previous Stage
                  </button>
                )}
                <div style={{ marginLeft: 'auto' }}>
                  {!isLastStage ? (
                    <button
                      type="button"
                      className={styles.tealBtn}
                      disabled={!allStageAnswered && !isCompleted}
                      onClick={() => setCurrentStageIdx((i) => i + 1)}
                    >
                      Next Stage: {stages[currentStageIdx + 1]?.title} <ChevronRight size={16} />
                    </button>
                  ) : !isCompleted ? (
                    <button
                      type="button"
                      className={styles.tealBtn}
                      disabled={!allStageAnswered || completing}
                      onClick={handleCompleteCase}
                    >
                      {completing ? 'Calculating Score...' : 'Finish & View Performance Report →'}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {/* Final Performance Report when Completed */}
          {isCompleted && activeAttempt && (
            <div className={styles.reportCard}>
              <div className={styles.reportHeader}>
                <Award size={32} color="#0F766E" />
                <div>
                  <h2>Clinical Performance Report</h2>
                  <p>Completed · Score: <strong>{activeAttempt.score} pts</strong> · Accuracy: <strong>{activeAttempt.accuracy}%</strong></p>
                </div>
              </div>

              {newlyUnlocked.length > 0 && (
                <div className={styles.badgeUnlockBanner}>
                  <Sparkles size={16} /> Unlocked: {newlyUnlocked.map((b) => b.badgeTitle).join(', ')}
                </div>
              )}

              <div className={styles.reportStats}>
                <div><span>Score</span><strong>{activeAttempt.score}</strong></div>
                <div><span>Correct</span><strong>{activeAttempt.correctAnswers}/{activeAttempt.totalQuestions}</strong></div>
                <div><span>Accuracy</span><strong>{activeAttempt.accuracy}%</strong></div>
                <div><span>Time Taken</span><strong>{activeAttempt.timeTakenSec}s</strong></div>
              </div>

              {Array.isArray(activeAttempt.skillBreakdown) && activeAttempt.skillBreakdown.length > 0 && (
                <table className={styles.labTable}>
                  <thead>
                    <tr><th>Clinical Skill</th><th>Performance</th></tr>
                  </thead>
                  <tbody>
                    {activeAttempt.skillBreakdown.map((sb) => (
                      <tr key={sb.skill}>
                        <td>{sb.skill}</td>
                        <td><strong>{sb.correct}/{sb.total} ({sb.percentage}%)</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {activeCase.references && (
                <div className={styles.refNote}>
                  <strong>References:</strong> {activeCase.references}
                </div>
              )}
            </div>
          )}
        </div>
        <BottomNav />
      </div>
    );
  }

  const completedHistoryItems = archiveCases
    .filter((c) => c.attempt?.status === 'completed')
    .slice(0, 4);

  const FALLBACK_TIMELINE = [
    {
      id: 'hist-1',
      title: 'Atypical Dyspnea in 42F',
      accuracy: 80,
      timeAgo: '2 Days Ago',
      tone: 'teal',
    },
    {
      id: 'hist-2',
      title: 'Hematuria in 65M',
      accuracy: 100,
      timeAgo: '5 Days Ago',
      tone: 'cyan',
    },
  ];

  const SPECIALTY_HIGHLIGHTS = [
    { name: 'Cardiology', emoji: '🫀', fallbackCount: 12, toneClass: styles.tileCardio },
    { name: 'Neurology', emoji: '🧠', fallbackCount: 8, toneClass: styles.tileNeuro },
    { name: 'Surgery', emoji: '🩹', fallbackCount: 15, toneClass: styles.tileSurgery },
    { name: 'Pediatrics', emoji: '👶', fallbackCount: 6, toneClass: styles.tilePediatrics },
  ];

  // ── MAIN CASE OF THE DAY DASHBOARD ──
  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <section className={styles.hero}>
          <div className={styles.heroGridOverlay} />
          <div className={styles.topRow}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={17} /> Back to Dashboard
            </Link>
            <div className={styles.streakPill}>
              <span>🔥 {streak.currentStreak || 0}-Day Clinical Streak</span>
            </div>
          </div>

          <div className={styles.heroHeader}>
            {/* Glowing 3D Medical Clipboard & Stethoscope Hybrid */}
            <div className={styles.hero3dIconWrap} aria-hidden="true">
              <svg width="78" height="78" viewBox="0 0 96 96" fill="none">
                <defs>
                  <linearGradient id="ccClipGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#0E6BA8" />
                  </linearGradient>
                  <linearGradient id="ccPaperGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="100%" stopColor="#E2E8F0" />
                  </linearGradient>
                  <filter id="ccCyanDrop" x="-25%" y="-25%" width="150%" height="150%">
                    <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#22D3EE" floodOpacity="0.38" />
                  </filter>
                </defs>
                <g filter="url(#ccCyanDrop)">
                  <rect x="22" y="18" width="48" height="62" rx="10" fill="url(#ccClipGrad)" stroke="#BAE6FD" strokeWidth="1.5" />
                  <rect x="28" y="26" width="36" height="47" rx="6" fill="url(#ccPaperGrad)" />
                  <rect x="37" y="12" width="18" height="11" rx="4" fill="#22D3EE" stroke="#FFFFFF" strokeWidth="1.2" />
                  <line x1="34" y1="36" x2="58" y2="36" stroke="#0E6BA8" strokeWidth="3" strokeLinecap="round" />
                  <line x1="34" y1="45" x2="54" y2="45" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
                  {/* Overlapping glowing Stethoscope chestpiece & tubing */}
                  <path d="M52 44 C46 58, 52 72, 66 72 C75 72, 78 62, 74 52" stroke="#14B8A6" strokeWidth="4.2" strokeLinecap="round" fill="none" />
                  <circle cx="72" cy="52" r="9" fill="#0F172A" stroke="#67E8F9" strokeWidth="2" />
                  <circle cx="72" cy="52" r="3.5" fill="#22D3EE" />
                </g>
                {/* Cyber sparkles */}
                <path d="M14 34 L15.5 37 L18.5 38.5 L15.5 40 L14 43 L12.5 40 L9.5 38.5 L12.5 37 Z" fill="#67E8F9" />
                <circle cx="82" cy="24" r="2.5" fill="#FDE68A" />
              </svg>
            </div>
            <div>
              <div className={styles.heroTitleRow}>
                <h1 className={styles.heroTitle}>Case of the Day</h1>
                <span className={styles.clinicalBadge}>CLINICAL</span>
              </div>
              <p className={styles.heroSub}>
                Test Your Clinical Reasoning — progressive diagnostics, investigations &amp; MBBS exam pearls
              </p>
            </div>
          </div>
        </section>

        {error && <div className={styles.errorBox}>{error}</div>}

        <div className={styles.tabs}>
          <button type="button" className={`${styles.tabBtn} ${tab === 'today' ? styles.tabBtnActive : ''}`} onClick={() => setTab('today')}>
            <Stethoscope size={15} /> Today&apos;s Case
          </button>
          <button type="button" className={`${styles.tabBtn} ${tab === 'specialties' ? styles.tabBtnActive : ''}`} onClick={() => setTab('specialties')}>
            <BookOpen size={15} /> Browse by Specialty
          </button>
          <button type="button" className={`${styles.tabBtn} ${tab === 'calendar' ? styles.tabBtnActive : ''}`} onClick={() => setTab('calendar')}>
            <Calendar size={15} /> Schedule &amp; Archive
          </button>
        </div>

        {tab === 'today' && (
          <>
            {loading ? (
              <div className={styles.loadingBox}>Loading Case of the Day...</div>
            ) : !todayCase ? (
              <div className={styles.loadingBox}>No clinical case published for today yet. Check back soon!</div>
            ) : (
              <div className={styles.featuredCard}>
                <div className={styles.featuredSplit}>
                  <div>
                    <div className={styles.featuredTop}>
                      <span className={styles.clinicalBadge}>CASE OF THE DAY</span>
                      <span className={styles.specBadge}>{todayCase.specialty}</span>
                      <span className={styles.diffBadge}>{todayCase.difficulty}</span>
                      {todayAttempt?.status === 'completed' && (
                        <span className={styles.doneBadge}><CheckCircle2 size={13} /> Completed ({todayAttempt.accuracy}%)</span>
                      )}
                      <div style={{ marginLeft: 'auto' }}>
                        <BookmarkButton
                          variant="pill"
                          size={14}
                          item={{
                            content_type: 'clinical_case',
                            content_id: String(todayCase.id),
                            title: todayCase.title,
                            description: todayCase.clinicalScenario || '',
                            subject: todayCase.specialty || 'Clinical Medicine',
                            topic: 'Case of the Day',
                            folder_name: 'Clinical Cases',
                            target_route: '/clinical-case',
                            metadata: { caseId: todayCase.id, specialty: todayCase.specialty },
                          }}
                        />
                      </div>
                    </div>

                    <h2 className={styles.featuredTitle}>{todayCase.title}</h2>
                    <p className={styles.featuredDesc}>{todayCase.clinicalScenario}</p>

                    <div className={styles.metaRow}>
                      <span><BookOpen size={14} /> {todayCase.totalQuestions} Questions</span>
                      <span><Clock size={14} /> ~{todayCase.estimatedMinutes} minutes</span>
                      <span><Calendar size={14} /> {todayCase.publishDate}</span>
                    </div>

                    <button type="button" className={styles.startCaseBtn} onClick={() => openCasePlayer(todayCase.id)}>
                      {todayAttempt?.status === 'completed'
                        ? <><Eye size={16} /> Review Completed Case ({todayAttempt.score} pts)</>
                        : <><Play size={16} fill="currentColor" /> Start Clinical Case</>}
                    </button>
                  </div>

                  {/* Immersive 3D Anatomical Chest & Pulsing ECG Diagnostic Overlay */}
                  <div className={styles.chestMonitor} aria-hidden="true">
                    <div className={styles.chestMonitorHeader}>
                      <span>THORACIC TELEMETRY • {todayCase.specialty || 'CARDIOLOGY'}</span>
                      <span className={styles.liveTelemetryPill}>● ECG LIVE</span>
                    </div>

                    <svg width="100%" height="155" viewBox="0 0 260 155" fill="none">
                      <defs>
                        <radialGradient id="cardiacHighlight" cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.85" />
                          <stop offset="55%" stopColor="#FB7185" stopOpacity="0.35" />
                          <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
                        </radialGradient>
                      </defs>

                      {/* Translucent anatomical ribcage overlay */}
                      <g stroke="#38BDF8" strokeOpacity="0.32" strokeWidth="2.4" strokeLinecap="round" fill="none">
                        <line x1="130" y1="16" x2="130" y2="128" strokeOpacity="0.4" strokeWidth="3.2" />
                        <path d="M128 30 C100 28, 76 38, 70 52" />
                        <path d="M132 30 C160 28, 184 38, 190 52" />
                        <path d="M128 48 C96 46, 68 58, 63 74" />
                        <path d="M132 48 C164 46, 192 58, 197 74" />
                        <path d="M128 68 C94 67, 68 80, 68 96" />
                        <path d="M132 68 C166 67, 192 80, 192 96" />
                        <path d="M128 88 C98 88, 78 100, 82 114" />
                        <path d="M132 88 C162 88, 182 100, 178 114" />
                      </g>

                      {/* Highlighted pulsing cardiac region */}
                      <circle cx="139" cy="70" r="34" fill="url(#cardiacHighlight)" className={styles.cardiacGlowPulse} />
                      <path
                        d="M126 62 C122 50, 136 46, 142 54 C148 46, 162 52, 158 66 C155 78, 144 88, 138 92 C131 86, 127 74, 126 62 Z"
                        fill="#F43F5E"
                        stroke="#FECDD3"
                        strokeWidth="1.5"
                        className={styles.cardiacGlowPulse}
                      />

                      {/* Live ECG waveform trace along lower monitor strip */}
                      <path
                        d="M12 136 L58 136 L65 129 L71 142 L78 112 L84 146 L90 132 L110 132 L116 136 L160 136 L167 129 L173 142 L180 112 L186 146 L192 132 L212 132 L218 136 L248 136"
                        stroke="#2DD4BF"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={styles.ecgTraceLine}
                      />
                    </svg>
                  </div>
                </div>
              </div>
            )}

            {/* Added Interactive Bottom Row: Specialties & Case Timeline */}
            <div className={styles.bottomSplitGrid}>
              <div className={styles.panelCard}>
                <h3 className={styles.sectionEyebrow}>Browse by Specialty</h3>
                <div className={styles.specialtyMiniGrid}>
                  {SPECIALTY_HIGHLIGHTS.map((sp) => {
                    const matched = specialties.find(
                      (s) => (s.name || '').toLowerCase() === sp.name.toLowerCase()
                    );
                    const count = matched?.count > 0 ? matched.count : sp.fallbackCount;
                    return (
                      <button
                        key={sp.name}
                        type="button"
                        className={`${styles.specialtyTile} ${sp.toneClass}`}
                        onClick={() => {
                          setSelectedSpecialty(sp.name);
                          setTab('specialties');
                          loadArchive(sp.name);
                        }}
                      >
                        <span className={styles.tileIconEmoji}>{sp.emoji}</span>
                        <div>
                          <div className={styles.tileName}>{sp.name} ({count})</div>
                          <div className={styles.tileCount}>Explore Cases →</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className={styles.panelCard}>
                <h3 className={styles.sectionEyebrow}>Recent Case History</h3>
                <div className={styles.timelineStack}>
                  {completedHistoryItems.length > 0
                    ? completedHistoryItems.map((c, idx) => (
                        <div
                          key={c.id}
                          className={`${styles.timelineCard} ${idx % 2 === 0 ? styles.timelineTeal : styles.timelineCyan}`}
                        >
                          <div className={styles.timelineLeft}>
                            <span className={styles.timelineCheck}>✓</span>
                            <div>
                              <div className={styles.timelineTitle}>{c.title}</div>
                              <div className={styles.timelineMeta}>
                                Score: {c.attempt?.accuracy ?? 100}% • {c.publishDate || 'Completed'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className={styles.timelineAction}
                            onClick={() => openCasePlayer(c.id)}
                          >
                            Review
                          </button>
                        </div>
                      ))
                    : FALLBACK_TIMELINE.map((item) => (
                        <div
                          key={item.id}
                          className={`${styles.timelineCard} ${
                            item.tone === 'teal' ? styles.timelineTeal : styles.timelineCyan
                          }`}
                        >
                          <div className={styles.timelineLeft}>
                            <span className={styles.timelineCheck}>✓</span>
                            <div>
                              <div className={styles.timelineTitle}>{item.title}</div>
                              <div className={styles.timelineMeta}>
                                (Score: {item.accuracy}%) • {item.timeAgo}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            className={styles.timelineAction}
                            onClick={() => setTab('calendar')}
                          >
                            Archive →
                          </button>
                        </div>
                      ))}
                </div>
              </div>
            </div>
          </>
        )}

        {tab === 'specialties' && (
          <div className={styles.card}>
            <div className={styles.specPills}>
              <button
                type="button"
                className={`${styles.specFilter} ${selectedSpecialty === 'all' ? styles.specFilterActive : ''}`}
                onClick={() => { setSelectedSpecialty('all'); loadArchive('all'); }}
              >
                All Specialties
              </button>
              {specialties.filter((s) => s.count > 0).map((s) => (
                <button
                  key={s.name}
                  type="button"
                  className={`${styles.specFilter} ${selectedSpecialty === s.name ? styles.specFilterActive : ''}`}
                  onClick={() => { setSelectedSpecialty(s.name); loadArchive(s.name); }}
                >
                  {s.name} ({s.count})
                </button>
              ))}
            </div>

            <div className={styles.archiveList}>
              {archiveCases.filter((c) => c.status !== 'scheduled').map((c) => (
                <div key={c.id} className={styles.archiveItem}>
                  <div>
                    <div className={styles.archiveTitle}>{c.title}</div>
                    <div className={styles.archiveMeta}>
                      {c.specialty} · {c.difficulty} · {c.totalQuestions} Qs · {c.publishDate}
                    </div>
                  </div>
                  <button type="button" className={styles.tealBtnSm} onClick={() => openCasePlayer(c.id)}>
                    {c.attempt?.status === 'completed' ? `Review (${c.attempt.accuracy}%)` : 'Solve Case'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'calendar' && (
          <div className={styles.card}>
            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 900 }}>Daily Clinical Case Schedule & History</h3>
            <div className={styles.archiveList}>
              {archiveCases.map((c) => (
                <div key={c.id} className={styles.archiveItem}>
                  <div>
                    <div className={styles.archiveTitle}>
                      <span className={styles.dateChip}>{c.publishDate || 'Scheduled'}</span> {c.title}
                    </div>
                    <div className={styles.archiveMeta}>{c.specialty} · {c.difficulty}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className={`${styles.calBadge} ${styles['cal_' + c.calendarStatus]}`}>
                      {c.calendarStatus.toUpperCase()}
                    </span>
                    {c.status !== 'scheduled' && (
                      <button type="button" className={styles.tealBtnSm} onClick={() => openCasePlayer(c.id)}>
                        {c.attempt?.status === 'completed' ? 'Review' : 'Open'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <BottomNav />
    </div>
  );
}
