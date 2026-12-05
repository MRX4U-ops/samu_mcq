import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, BrainCircuit, Calendar, Bell, Sparkles,
  CheckCircle2, Circle, Trash2, Plus, ArrowRight, Clock, Target,
  Play, AlertTriangle, RotateCcw, X, Cpu
} from 'lucide-react';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import MedicalBot3D from '../components/MedicalBot3D';
import { supabase } from '../lib/supabase';
import styles from './LearningHubPage.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';
const HUB_STORAGE_KEY = 'samu_learning_hub_state_v2';

const DEFAULT_SEQUENCE = [
  {
    id: 'topic-8',
    subjectName: 'General',
    diagSubject: 'Anatomy',
    topicTitle: 'Topic 8',
    attempts: 27,
    correct: 0,
    repeatMistakeSessions: 0,
    urgencyLabel: 'Urgent Reset Needed',
    urgencyTone: 'red',
    status: 'pending',
    postponedUntil: null,
    completedSteps: [],
    steps: [
      { id: 't8-s1', label: 'Solve 20 MCQs on Topic 8', mode: 'mcq', route: '/ask-ai' },
      { id: 't8-s2', label: 'Complete spaced revision test for Topic 8', mode: 'revision', route: '/revision' },
    ],
  },
  {
    id: 'topic-6',
    subjectName: 'General',
    diagSubject: 'Pharmacology',
    topicTitle: 'Topic 6',
    attempts: 22,
    correct: 0,
    repeatMistakeSessions: 0,
    urgencyLabel: 'Critical Focus',
    urgencyTone: 'orange',
    status: 'pending',
    postponedUntil: null,
    completedSteps: [],
    steps: [
      { id: 't6-s1', label: 'Solve 20 MCQs on Topic 6', mode: 'mcq', route: '/ask-ai' },
      { id: 't6-s2', label: 'Complete spaced revision test for Topic 6', mode: 'revision', route: '/revision' },
    ],
  },
  {
    id: 'topic-9-2',
    subjectName: 'General',
    diagSubject: 'Microbiology',
    topicTitle: 'Topic 9.2',
    attempts: 5,
    correct: 0,
    repeatMistakeSessions: 1,
    urgencyLabel: 'Repeat Mistakes Found',
    urgencyTone: 'rose',
    status: 'pending',
    postponedUntil: null,
    completedSteps: [],
    steps: [
      { id: 't92-s1', label: 'Solve 20 MCQs on Topic 9.2', mode: 'mcq', route: '/ask-ai' },
      { id: 't92-s2', label: 'Complete spaced revision test for Topic 9.2', mode: 'revision', route: '/revision' },
    ],
  },
];

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function loadSavedHubState() {
  try {
    const raw = localStorage.getItem(HUB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sequence)) return parsed;
    }
  } catch {}
  return null;
}

export default function LearningHubPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('path'); // 'path' | 'planner' | 'reminders'
  const [loading, setLoading] = useState(true);
  const [pathData, setPathData] = useState(null);
  const [plannerData, setPlannerData] = useState(null);

  // Stateful Progressive Sequence + Persistence
  const [sequence, setSequence] = useState(() => {
    const saved = loadSavedHubState();
    return saved?.sequence || DEFAULT_SEQUENCE;
  });
  const [historyTrend, setHistoryTrend] = useState(() => {
    const saved = loadSavedHubState();
    return Array.isArray(saved?.historyTrend) ? saved.historyTrend : [12, 8, 5, 0, 0];
  });
  const [dismissingIds, setDismissingIds] = useState([]);
  const [inProgressStepKey, setInProgressStepKey] = useState(null);
  const [activeSessionModal, setActiveSessionModal] = useState(null); // { rec, stepIdx }
  const [sessionCorrectInput, setSessionCorrectInput] = useState(16);
  const [sessionTotalInput, setSessionTotalInput] = useState(20);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [autoScheduleBanner, setAutoScheduleBanner] = useState('');

  // New Task Form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskType, setTaskType] = useState('mcq');
  const [taskSubject, setTaskSubject] = useState('');
  const [taskDuration, setTaskDuration] = useState(30);
  const [taskDate, setTaskDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Goals Form
  const [dailyTarget, setDailyTarget] = useState(120);
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState('');

  // Reminders Form
  const [rem, setRem] = useState({
    enabled: true,
    dailyTime: '19:00',
    frequency: 'daily',
    quietHoursStart: '23:00',
    quietHoursEnd: '06:30',
    remindRevision: true,
    remindMissed: true,
    remindExams: true,
  });
  const [notifPermission, setNotifPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  // Persist sequence + accuracy history to localStorage continuously
  useEffect(() => {
    try {
      localStorage.setItem(
        HUB_STORAGE_KEY,
        JSON.stringify({ sequence, historyTrend, updatedAt: Date.now() })
      );
    } catch {}
  }, [sequence, historyTrend]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const [pRes, plRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/learning/path`, { headers }),
        fetch(`${API_BASE_URL}/api/learning/planner`, { headers }),
      ]);
      if (pRes.ok) {
        const pd = await pRes.json();
        setPathData(pd);
        // Merge live backend recommendations only if not saved locally or backend has real records
        const saved = loadSavedHubState();
        if (!saved && Array.isArray(pd?.recommendations) && pd.recommendations.length > 0) {
          setSequence(
            pd.recommendations.map((r, i) => ({
              id: r.id || `rec-${i}`,
              subjectName: r.subjectName || 'General',
              diagSubject: r.subjectName || 'General',
              topicTitle: r.topicTitle || `Topic ${i + 1}`,
              attempts: r.attempts ?? 20,
              correct: r.correct ?? 0,
              repeatMistakeSessions: r.repeatMistakeSessions ?? 0,
              urgencyLabel: r.accuracy < 40 ? 'Urgent Reset Needed' : 'Critical Focus',
              urgencyTone: r.accuracy < 40 ? 'red' : 'orange',
              status: r.status || 'pending',
              postponedUntil: null,
              completedSteps: [],
              reasonOverride: r.reason,
              steps: (r.steps || []).map((st, sIdx) => ({
                id: `${r.id}-s-${sIdx}`,
                label: st.label,
                mode: sIdx === 0 ? 'mcq' : 'revision',
                route: st.route || '/home',
              })),
            }))
          );
        }
      }
      if (plRes.ok) {
        const pl = await plRes.json();
        setPlannerData(pl);
        if (pl.goals) {
          setDailyTarget(pl.goals.dailyTargetMinutes || 120);
          setExamName(pl.goals.examName || '');
          setExamDate(pl.goals.examDate || '');
        }
        if (pl.reminders) setRem((prev) => ({ ...prev, ...pl.reminders }));
      }
    } catch {}
    finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Progressive Metrics Engine: Weak (< 60%), Mastered (>= 80% AND >= 3 repeat mistake sessions)
  const metrics = useMemo(() => {
    const tracked = sequence.length;
    let mastered = 0;
    let weak = 0;
    let revisionDue = 0;
    let totalAttempts = 0;
    let totalCorrect = 0;

    sequence.forEach((item) => {
      const acc = item.attempts > 0 ? Math.round((item.correct / item.attempts) * 100) : 0;
      totalAttempts += item.attempts;
      totalCorrect += item.correct;
      if (acc >= 80 && item.repeatMistakeSessions >= 3) {
        mastered += 1;
      } else if (acc < 60) {
        weak += 1;
      }
      if (item.status === 'postponed' || (acc >= 60 && acc < 80)) {
        revisionDue += 1;
      }
    });

    const overallAcc = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;
    return {
      tracked,
      mastered,
      weak,
      revisionDue,
      totalAttempts,
      totalCorrect,
      overallAcc,
    };
  }, [sequence]);

  // Sequence state machine actions
  const syncRecBackend = async (recId, status) => {
    try {
      const headers = await getAuthHeaders();
      await fetch(`${API_BASE_URL}/api/learning/recommendations/${encodeURIComponent(recId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      });
    } catch {}
  };

  const handleAccept = (recId) => {
    setSequence((prev) =>
      prev.map((item) =>
        item.id === recId
          ? { ...item, status: 'accepted', postponedUntil: null }
          : item
      )
    );
    syncRecBackend(recId, 'accepted');
  };

  const handlePostpone = (recId) => {
    setSequence((prev) => {
      const target = prev.find((item) => item.id === recId);
      if (!target) return prev;
      const others = prev.filter((item) => item.id !== recId);
      return [
        ...others,
        {
          ...target,
          status: 'postponed',
          postponedUntil: 'Reminded in 24 hours',
        },
      ];
    });
    syncRecBackend(recId, 'postponed');
  };

  const handleDismiss = (recId) => {
    setDismissingIds((prev) => [...prev, recId]);
    setTimeout(() => {
      setSequence((prev) => prev.filter((item) => item.id !== recId));
      setDismissingIds((prev) => prev.filter((id) => id !== recId));
    }, 280);
    syncRecBackend(recId, 'dismissed');
  };

  const handleResetSequence = () => {
    setSequence(DEFAULT_SEQUENCE);
    setHistoryTrend([12, 8, 5, 0, 0]);
  };

  const handleLaunchStep = (rec, step, stepIdx) => {
    const key = `${rec.id}-${step.id}`;
    setInProgressStepKey(key);
    setSessionTotalInput(step.mode === 'revision' ? 10 : 20);
    setSessionCorrectInput(step.mode === 'revision' ? 9 : 17);
    setActiveSessionModal({ rec, step, stepIdx });
  };

  const handleCompletePracticeSession = (e) => {
    e.preventDefault();
    if (!activeSessionModal) return;
    const { rec, step } = activeSessionModal;
    const addedAttempts = Math.max(1, Number(sessionTotalInput) || 20);
    const addedCorrect = Math.max(0, Math.min(addedAttempts, Number(sessionCorrectInput) || 0));

    setSequence((prev) =>
      prev.map((item) => {
        if (item.id !== rec.id) return item;
        const nextAttempts = item.attempts + addedAttempts;
        const nextCorrect = item.correct + addedCorrect;
        const nextRepeats = item.repeatMistakeSessions + 1;
        const completedSteps = item.completedSteps?.includes(step.id)
          ? item.completedSteps
          : [...(item.completedSteps || []), step.id];
        return {
          ...item,
          status: 'accepted',
          attempts: nextAttempts,
          correct: nextCorrect,
          repeatMistakeSessions: nextRepeats,
          completedSteps,
        };
      })
    );

    const newScorePct = Math.round((addedCorrect / addedAttempts) * 100);
    setHistoryTrend((prev) => [...prev.slice(-6), newScorePct]);
    setInProgressStepKey(null);
    setActiveSessionModal(null);
  };

  const handleAutoScheduleSpacedReviews = async () => {
    const dueTopics = sequence.filter((s) => {
      const acc = s.attempts > 0 ? Math.round((s.correct / s.attempts) * 100) : 0;
      return acc < 80 || s.status === 'postponed';
    });

    const newLocalTasks = dueTopics.map((t, idx) => ({
      id: `auto-sr-${t.id}-${Date.now()}-${idx}`,
      title: `Spaced Review: ${t.diagSubject || t.subjectName} — ${t.topicTitle}`,
      taskType: 'revision',
      durationMinutes: 25,
      scheduledDate: new Date(Date.now() + (idx + 1) * 86400000).toISOString().slice(0, 10),
      completed: false,
      source: 'ai_recommended',
    }));

    setPlannerData((prev) => ({
      ...(prev || {}),
      tasks: [...newLocalTasks, ...(prev?.tasks || [])],
    }));

    setRem((prev) => ({ ...prev, enabled: true, remindRevision: true }));
    setAutoScheduleBanner(
      `Scheduled ${dueTopics.length} automated spaced repetition review reminder(s) based on your weak topics!`
    );
    setTab('reminders');

    try {
      const headers = await getAuthHeaders();
      await fetch(`${API_BASE_URL}/api/learning/planner/auto-generate`, {
        method: 'POST',
        headers,
      });
    } catch {}
  };

  const handleAutoGenerate = async () => {
    const headers = await getAuthHeaders();
    await fetch(`${API_BASE_URL}/api/learning/planner/auto-generate`, {
      method: 'POST',
      headers,
    });
    loadAll();
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const headers = await getAuthHeaders();
    await fetch(`${API_BASE_URL}/api/learning/planner/tasks`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: taskTitle.trim(),
        taskType,
        subjectName: taskSubject.trim(),
        durationMinutes: Number(taskDuration) || 30,
        scheduledDate: taskDate,
      }),
    });
    setTaskTitle('');
    loadAll();
  };

  const handleToggleTask = async (task) => {
    const headers = await getAuthHeaders();
    await fetch(`${API_BASE_URL}/api/learning/planner/tasks/${encodeURIComponent(task.id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ completed: !task.completed }),
    });
    loadAll();
  };

  const handleDeleteTask = async (id) => {
    const headers = await getAuthHeaders();
    await fetch(`${API_BASE_URL}/api/learning/planner/tasks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
    });
    loadAll();
  };

  const handleSaveGoals = async (e) => {
    e.preventDefault();
    const headers = await getAuthHeaders();
    await fetch(`${API_BASE_URL}/api/learning/planner/goals`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        dailyTargetMinutes: Number(dailyTarget) || 120,
        examName,
        examDate,
      }),
    });
    alert('Study goals saved!');
    loadAll();
  };

  const handleSaveReminders = async (e) => {
    e.preventDefault();
    const headers = await getAuthHeaders();
    await fetch(`${API_BASE_URL}/api/learning/reminders`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        ...rem,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata',
      }),
    });
    alert('Reminder preferences saved!');
  };

  const requestNotifPermission = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      new Notification('SAMU MCQs Study Reminder Enabled', {
        body: `You will receive study reminders around ${rem.dailyTime}.`,
      });
    }
  };

  const streakDays = plannerData?.stats?.streakDays || pathData?.streakDays || 1;

  // Donut Chart geometry
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const donutDashOffset = circumference - (metrics.overallAcc / 100) * circumference;
  const donutStroke =
    metrics.overallAcc >= 80
      ? '#10B981'
      : metrics.overallAcc >= 60
        ? '#F59E0B'
        : '#F43F5E';

  // Sparkline points
  const sparkPoints = historyTrend
    .map((val, idx) => {
      const x = historyTrend.length > 1 ? (idx / (historyTrend.length - 1)) * 220 + 10 : 120;
      const y = 46 - (Math.max(0, Math.min(100, val)) / 100) * 36;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.container}>
        {/* ═══ HERO BANNER ════════════════════════════════════════ */}
        <section className={styles.hero}>
          <div className={styles.heroGridOverlay} />
          <div className={styles.heroTop}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={15} /> Back to Dashboard
            </Link>
            <div className={styles.streakPill}>
              <span>🔥 {streakDays}-Day Study Streak</span>
            </div>
          </div>

          <div className={styles.heroBodyRow}>
            <div className={styles.heroBotSlot}>
              <MedicalBot3D
                size={102}
                expression={metrics.weak > 0 ? 'clinical' : 'excited'}
                interactive
                showShadow
                showSparkles
                title="SAMU 3D AI Study Planner"
              />
            </div>
            <div>
              <h1 className={styles.heroTitle}>SAMU AI Learning Assistant</h1>
              <p className={styles.heroSub}>
                Personalised Learning Path, Smart Study Planner &amp; Automated Revision Reminders
              </p>
            </div>
          </div>
        </section>

        {/* ═══ TAB CONTROLS ═══════════════════════════════════════ */}
        <div className={styles.tabs}>
          <button
            type="button"
            className={`${styles.tabBtn} ${tab === 'path' ? styles.tabBtnActive : ''}`}
            onClick={() => setTab('path')}
          >
            <BrainCircuit size={16} /> AI Learning Path
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${tab === 'planner' ? styles.tabBtnActive : ''}`}
            onClick={() => setTab('planner')}
          >
            <Calendar size={16} /> Smart Study Planner
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${tab === 'reminders' ? styles.tabBtnActive : ''}`}
            onClick={() => setTab('reminders')}
          >
            <Bell size={16} /> Reminders &amp; Goals
          </button>
        </div>

        {tab === 'path' ? (
          <>
            {/* ═══ 4 GLASSMORPHIC METRICS CARDS ═══════════════════════ */}
            <div className={styles.statsGrid}>
              <div className={`${styles.metricCard} ${styles.metricCardTracked}`}>
                <div className={styles.metricNeuralDecor} />
                <div className={styles.metricLeft}>
                  <div className={styles.metricVal}>{metrics.tracked}</div>
                  <div className={styles.metricLabel}>Topics Tracked</div>
                </div>
                <div className={styles.metricGlassIcon}>
                  <Cpu size={23} color="#67E8F9" />
                </div>
              </div>

              <div className={`${styles.metricCard} ${styles.metricCardMastered}`}>
                <div className={styles.metricNeuralDecor} />
                <div className={styles.metricLeft}>
                  <div className={styles.metricVal}>{metrics.mastered}</div>
                  <div className={styles.metricLabel}>Mastered Topics</div>
                </div>
                <div className={styles.metricGlassIcon}>
                  <CheckCircle2 size={24} color="#FFFFFF" />
                </div>
              </div>

              <div className={`${styles.metricCard} ${styles.metricCardWeak}`}>
                <div className={styles.metricNeuralDecor} />
                <div className={styles.metricLeft}>
                  <div className={styles.metricVal}>{metrics.weak}</div>
                  <div className={styles.metricLabel}>Weak Topics</div>
                </div>
                <div className={styles.metricGlassIcon}>
                  <AlertTriangle size={24} color="#FFFFFF" />
                </div>
              </div>

              <div className={`${styles.metricCard} ${styles.metricCardRevision}`}>
                <div className={styles.metricNeuralDecor} />
                <div className={styles.metricLeft}>
                  <div className={styles.metricVal}>{metrics.revisionDue}</div>
                  <div className={styles.metricLabel}>Revision Due</div>
                </div>
                <div className={styles.metricGlassIcon}>
                  <Calendar size={23} color="#FFFFFF" />
                </div>
              </div>
            </div>

            {/* ═══ ACTIVE DOUBLE-COLUMN CONTENT GRID ═════════════════ */}
            <div className={styles.mainGrid}>
              {/* Left Column (Span 2): AI Recommended Learning Sequence */}
              <div className={styles.card}>
                <div className={styles.cardHeaderRow}>
                  <h2 className={styles.cardTitle}>
                    <Sparkles size={18} color="#0D9488" /> AI Recommended Learning Sequence
                  </h2>
                  {sequence.length === 0 && (
                    <button
                      type="button"
                      className={styles.ghostBtn}
                      onClick={handleResetSequence}
                    >
                      <RotateCcw size={13} /> Restore Sequence
                    </button>
                  )}
                </div>

                {loading && sequence.length === 0 ? (
                  <p style={{ color: '#64748B', fontSize: 13.5 }}>Loading personalised sequence...</p>
                ) : sequence.length === 0 ? (
                  <p style={{ color: '#64748B', fontSize: 13.5, margin: 0 }}>
                    All learning recommendations cleared. Click &quot;Restore Sequence&quot; or complete new MCQ blocks to diagnose fresh topics.
                  </p>
                ) : (
                  sequence.map((rec) => {
                    const acc = rec.attempts > 0 ? Math.round((rec.correct / rec.attempts) * 100) : 0;
                    const isMastered = acc >= 80 && rec.repeatMistakeSessions >= 3;
                    const isDismissing = dismissingIds.includes(rec.id);

                    return (
                      <div
                        key={rec.id}
                        className={`${styles.recCard} ${
                          rec.status === 'accepted' ? styles.recCardAccepted : ''
                        } ${rec.status === 'postponed' ? styles.recCardPostponed : ''} ${
                          isDismissing ? styles.recCardDismissing : ''
                        }`}
                      >
                        <div className={styles.recTopRow}>
                          <div>
                            <div className={styles.recTagRow}>
                              <span className={styles.subjectPill}>
                                {rec.subjectName} • {rec.topicTitle}
                              </span>
                              {rec.status === 'accepted' && (
                                <span className={styles.statusPillLive}>● In-Progress</span>
                              )}
                              {rec.status === 'postponed' && (
                                <span className={styles.statusPillDeferred}>
                                  ⏰ {rec.postponedUntil || 'Reminded in 24 hours'}
                                </span>
                              )}
                            </div>

                            <h3 className={styles.recTopicTitle}>{rec.topicTitle}</h3>

                            {isMastered ? (
                              <p className={styles.recSuccessNote}>
                                ✓ Mastered ({acc}% accuracy across {rec.attempts} attempts • {rec.repeatMistakeSessions} repeat mistake sessions)
                              </p>
                            ) : (
                              <p className={styles.recWarning}>
                                {rec.reasonOverride ||
                                  `Accuracy is ${acc}% across ${rec.attempts} attempts (${rec.repeatMistakeSessions} repeated mistake session${
                                    rec.repeatMistakeSessions === 1 ? '' : 's'
                                  })`}
                              </p>
                            )}
                          </div>

                          <div className={styles.recActionsGroup}>
                            <button
                              type="button"
                              className={styles.btnAccept}
                              onClick={() => handleAccept(rec.id)}
                            >
                              {rec.status === 'accepted' ? 'Accepted ✓' : 'Accept'}
                            </button>
                            <button
                              type="button"
                              className={styles.btnPostpone}
                              onClick={() => handlePostpone(rec.id)}
                            >
                              Postpone
                            </button>
                            <button
                              type="button"
                              className={styles.btnDismiss}
                              onClick={() => handleDismiss(rec.id)}
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>

                        <div className={styles.stepsList}>
                          {(rec.steps || []).map((st, idx) => {
                            const key = `${rec.id}-${st.id}`;
                            const isRunning = inProgressStepKey === key;
                            const isDone = rec.completedSteps?.includes(st.id);

                            return (
                              <div key={st.id} className={styles.stepRow}>
                                <span>
                                  {idx + 1}. {st.label}
                                </span>
                                <button
                                  type="button"
                                  className={`${styles.stepStartBtn} ${isDone ? styles.stepDoneBtn : ''}`}
                                  onClick={() => handleLaunchStep(rec, st, idx)}
                                >
                                  <Play size={11} fill="currentColor" />
                                  <span>
                                    {isRunning ? 'In Progress...' : isDone ? 'Practice Again' : 'Start'}
                                  </span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Right Column (Span 1): Performance Insights & Diagnostics */}
              <div className={styles.card}>
                <div className={styles.cardHeaderRow}>
                  <h2 className={styles.cardTitle}>
                    <Target size={18} color="#F43F5E" /> Performance Insights
                  </h2>
                </div>

                {/* Reactive Accuracy Donut Chart */}
                <div className={styles.donutBox}>
                  <div className={styles.donutSvgWrap}>
                    <svg width="146" height="146" viewBox="0 0 146 146">
                      <circle
                        cx="73"
                        cy="73"
                        r={radius}
                        fill="none"
                        stroke="#E2E8F0"
                        strokeWidth="14"
                      />
                      <circle
                        cx="73"
                        cy="73"
                        r={radius}
                        fill="none"
                        stroke={donutStroke}
                        strokeWidth="14"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={donutDashOffset}
                        transform="rotate(-90 73 73)"
                        style={{ transition: 'stroke-dashoffset 0.6s ease, stroke 0.3s ease' }}
                      />
                    </svg>
                    <div className={styles.donutCenter}>
                      <span className={styles.donutPct} style={{ color: donutStroke }}>
                        {metrics.overallAcc}%
                      </span>
                      <span className={styles.donutSub}>
                        ({metrics.totalCorrect}/{metrics.totalAttempts})
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#64748B' }}>
                    Overall Sequence Accuracy Rate
                  </div>
                </div>

                {/* Action Required Urgency Indicators */}
                <div className={styles.actionRequiredTitle}>Action Required</div>
                <div className={styles.urgencyList}>
                  {sequence.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: '#64748B' }}>
                      No pending weak flags.
                    </div>
                  ) : (
                    sequence.map((item) => {
                      const acc = item.attempts > 0 ? Math.round((item.correct / item.attempts) * 100) : 0;
                      const pillTone =
                        item.urgencyTone === 'orange'
                          ? styles.urgencyOrange
                          : item.urgencyTone === 'rose'
                            ? styles.urgencyRose
                            : styles.urgencyRed;
                      return (
                        <div key={item.id} className={`${styles.urgencyPill} ${pillTone}`}>
                          <span>
                            {item.diagSubject || item.subjectName} • {item.topicTitle}
                          </span>
                          <span style={{ fontSize: 11, opacity: 0.92 }}>
                            {acc >= 80 ? 'On Track' : item.urgencyLabel}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Inline Performance History Sparkline */}
                <div className={styles.sparklineCard}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0369A1', marginBottom: 6 }}>
                    📊 Custom Performance History
                  </div>
                  <svg width="100%" height="52" viewBox="0 0 240 52" preserveAspectRatio="none">
                    <polyline
                      fill="none"
                      stroke="#0D9488"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={sparkPoints}
                    />
                  </svg>
                </div>

                {/* Quick Diagnostics & Auto-Schedule Buttons */}
                <div className={styles.diagActions}>
                  <button
                    type="button"
                    className={styles.diagBtnPrimary}
                    onClick={() => setShowAuditModal(true)}
                  >
                    🚀 Diagnose Knowledge Gaps
                  </button>
                  <button
                    type="button"
                    className={styles.diagBtnOutline}
                    onClick={handleAutoScheduleSpacedReviews}
                  >
                    📅 Auto-Schedule Spaced Reviews
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : tab === 'planner' ? (
          <>
            <div className={styles.statsGrid}>
              <div className={`${styles.metricCard} ${styles.metricCardTracked}`}>
                <div className={styles.metricLeft}>
                  <div className={styles.metricVal}>{plannerData?.stats?.dailyCompletionPct || 0}%</div>
                  <div className={styles.metricLabel}>Daily Completion</div>
                </div>
              </div>
              <div className={`${styles.metricCard} ${styles.metricCardMastered}`}>
                <div className={styles.metricLeft}>
                  <div className={styles.metricVal}>{plannerData?.stats?.weeklyStudyHours || 0} hrs</div>
                  <div className={styles.metricLabel}>Weekly Study Hours</div>
                </div>
              </div>
              <div className={`${styles.metricCard} ${styles.metricCardWeak}`}>
                <div className={styles.metricLeft}>
                  <div className={styles.metricVal}>{plannerData?.stats?.completedTasksCount || 0}</div>
                  <div className={styles.metricLabel}>Completed Tasks</div>
                </div>
              </div>
              <div className={`${styles.metricCard} ${styles.metricCardRevision}`}>
                <div className={styles.metricLeft}>
                  <div className={styles.metricVal}>
                    {plannerData?.stats?.pendingTasksCount ?? (plannerData?.tasks?.length || 0)}
                  </div>
                  <div className={styles.metricLabel}>Pending Tasks</div>
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHeaderRow}>
                <h2 className={styles.cardTitle}>
                  <Calendar size={18} color="#0D9488" /> Today&apos;s &amp; Upcoming Study Tasks
                </h2>
                <button type="button" className={styles.primaryBtn} onClick={handleAutoGenerate}>
                  <Sparkles size={14} /> Auto-Generate AI Study Plan
                </button>
              </div>

              <form onSubmit={handleAddTask} className={styles.formGrid}>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Task title (e.g., Pathology — 30 MCQs)"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  required
                />
                <select className={styles.input} value={taskType} onChange={(e) => setTaskType(e.target.value)}>
                  <option value="mcq">MCQ Practice</option>
                  <option value="lecture">Watch Lecture</option>
                  <option value="notes">Read Notes / Book</option>
                  <option value="revision">Revision Session</option>
                </select>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Subject (e.g., Pharmacology)"
                  value={taskSubject}
                  onChange={(e) => setTaskSubject(e.target.value)}
                />
                <input
                  type="number"
                  className={styles.input}
                  min={5}
                  max={360}
                  value={taskDuration}
                  onChange={(e) => setTaskDuration(e.target.value)}
                />
                <input
                  type="date"
                  className={styles.input}
                  value={taskDate}
                  onChange={(e) => setTaskDate(e.target.value)}
                />
                <button type="submit" className={styles.primaryBtn}>
                  <Plus size={15} /> Add Task
                </button>
              </form>

              {(plannerData?.tasks || []).length === 0 ? (
                <p style={{ color: '#64748B', fontSize: 13.5 }}>
                  No study tasks yet. Click &quot;Auto-Generate AI Study Plan&quot; or add your own task above.
                </p>
              ) : (
                plannerData.tasks.map((t) => (
                  <div key={t.id} className={styles.taskRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <button
                        type="button"
                        onClick={() => handleToggleTask(t)}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                      >
                        {t.completed ? <CheckCircle2 size={20} color="#10B981" /> : <Circle size={20} color="#94A3B8" />}
                      </button>
                      <div>
                        <div style={{ fontWeight: 700, textDecoration: t.completed ? 'line-through' : 'none', color: t.completed ? '#94A3B8' : 'inherit' }}>
                          {t.title}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748B' }}>
                          {t.taskType.toUpperCase()} · {t.durationMinutes} min · {t.scheduledDate}
                          {t.source === 'ai_recommended' && ' · AI Recommended'}
                        </div>
                      </div>
                    </div>
                    <button type="button" className={styles.ghostBtn} onClick={() => handleDeleteTask(t.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <div className={styles.card}>
            {autoScheduleBanner && (
              <div
                style={{
                  background: '#F0FDFA',
                  border: '1px solid #99F6E4',
                  color: '#0F766E',
                  padding: '10px 14px',
                  borderRadius: 12,
                  fontSize: 13,
                  fontWeight: 700,
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span>✅ {autoScheduleBanner}</span>
                <button
                  type="button"
                  onClick={() => setAutoScheduleBanner('')}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#0F766E' }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <h2 className={styles.cardTitle} style={{ marginBottom: 14 }}>
              <Clock size={18} color="#0D9488" /> Daily Study Goals &amp; Examination Date
            </h2>
            <form onSubmit={handleSaveGoals} className={styles.formGrid} style={{ marginBottom: 22 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Daily Target (minutes)</label>
                <input type="number" className={styles.input} value={dailyTarget} onChange={(e) => setDailyTarget(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Target Exam Name</label>
                <input type="text" className={styles.input} placeholder="e.g., FMGE / USMLE / University Final" value={examName} onChange={(e) => setExamName(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Exam Date</label>
                <input type="date" className={styles.input} value={examDate} onChange={(e) => setExamDate(e.target.value)} />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button type="submit" className={styles.primaryBtn}>Save Goals</button>
              </div>
            </form>

            <h2 className={styles.cardTitle} style={{ marginBottom: 12 }}>
              <Bell size={18} color="#D97706" /> Study Reminders &amp; Quiet Hours
            </h2>
            <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>
                Browser Notifications: <strong>{notifPermission}</strong>
              </span>
              {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                <button type="button" className={styles.ghostBtn} onClick={requestNotifPermission}>
                  Enable Browser Notifications
                </button>
              )}
            </div>

            <form onSubmit={handleSaveReminders} className={styles.formGrid}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Daily Reminder Time</label>
                <input type="time" className={styles.input} value={rem.dailyTime} onChange={(e) => setRem({ ...rem, dailyTime: e.target.value })} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Quiet Hours Start</label>
                <input type="time" className={styles.input} value={rem.quietHoursStart} onChange={(e) => setRem({ ...rem, quietHoursStart: e.target.value })} />
              </div>
              <div>
                <label style={{ fontSize: 12, fontWeight: 700 }}>Quiet Hours End</label>
                <input type="time" className={styles.input} value={rem.quietHoursEnd} onChange={(e) => setRem({ ...rem, quietHoursEnd: e.target.value })} />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <button type="submit" className={styles.primaryBtn}>Save Reminders</button>
              </div>
            </form>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, fontWeight: 600 }}>
              <label><input type="checkbox" checked={rem.enabled} onChange={(e) => setRem({ ...rem, enabled: e.target.checked })} /> Enable Reminders</label>
              <label><input type="checkbox" checked={rem.remindRevision} onChange={(e) => setRem({ ...rem, remindRevision: e.target.checked })} /> Upcoming Revisions</label>
              <label><input type="checkbox" checked={rem.remindMissed} onChange={(e) => setRem({ ...rem, remindMissed: e.target.checked })} /> Missed Sessions</label>
              <label><input type="checkbox" checked={rem.remindExams} onChange={(e) => setRem({ ...rem, remindExams: e.target.checked })} /> Exam Countdown</label>
            </div>
          </div>
        )}
      </main>

      {/* ═══ STUDY SESSION OVERLAY MODAL ═════════════════════════════ */}
      {activeSessionModal && (
        <div className={styles.modalOverlay} onClick={() => setActiveSessionModal(null)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                {activeSessionModal.step.mode === 'revision' ? '🔁 Spaced Repetition Session' : '⚡ MCQ Practice Session'}
              </h3>
              <button
                type="button"
                className={styles.ghostBtn}
                onClick={() => {
                  setInProgressStepKey(null);
                  setActiveSessionModal(null);
                }}
              >
                <X size={14} />
              </button>
            </div>

            <p style={{ fontSize: 13.5, color: '#64748B', marginBottom: 16 }}>
              Active Task: <strong>{activeSessionModal.step.label}</strong> ({activeSessionModal.rec.diagSubject || activeSessionModal.rec.subjectName} • {activeSessionModal.rec.topicTitle})
            </p>

            <form onSubmit={handleCompletePracticeSession} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Questions Solved</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    className={styles.input}
                    value={sessionTotalInput}
                    onChange={(e) => setSessionTotalInput(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, display: 'block', marginBottom: 4 }}>Correct Answers</label>
                  <input
                    type="number"
                    min={0}
                    max={sessionTotalInput}
                    className={styles.input}
                    value={sessionCorrectInput}
                    onChange={(e) => setSessionCorrectInput(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                <button type="submit" className={styles.primaryBtn}>
                  Complete &amp; Update Accuracy
                </button>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  onClick={() => navigate(activeSessionModal.step.route || '/ask-ai', {
                    state: { prefill: `Give me 5 high-yield MCQs on ${activeSessionModal.rec.diagSubject || activeSessionModal.rec.subjectName} ${activeSessionModal.rec.topicTitle}` }
                  })}
                >
                  Open Live Quiz / AI Tutor <ArrowRight size={13} />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══ KNOWLEDGE GAP DIAGNOSTIC AUDIT OVERLAY ═════════════════ */}
      {showAuditModal && (
        <div className={styles.modalOverlay} onClick={() => setShowAuditModal(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 900 }}>
                🚀 SAMU AI Knowledge Gap Audit
              </h3>
              <button type="button" className={styles.ghostBtn} onClick={() => setShowAuditModal(false)}>
                <X size={14} />
              </button>
            </div>

            <p style={{ fontSize: 13.5, color: '#64748B', marginBottom: 14 }}>
              Diagnosed across <strong>{metrics.tracked}</strong> active topic(s) and <strong>{metrics.totalAttempts}</strong> total attempt(s):
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {sequence.map((item) => {
                const acc = item.attempts > 0 ? Math.round((item.correct / item.attempts) * 100) : 0;
                return (
                  <div key={item.id} className={styles.taskRow} style={{ marginBottom: 0 }}>
                    <div>
                      <strong>{item.diagSubject || item.subjectName} • {item.topicTitle}</strong>
                      <div style={{ fontSize: 12, color: '#64748B' }}>
                        {acc}% accuracy ({item.correct}/{item.attempts}) · {item.repeatMistakeSessions}/3 repeat mistake sessions
                      </div>
                    </div>
                    <span className={styles.statusPillDeferred}>
                      {acc < 60 ? 'Reset Priority' : acc < 80 ? 'Needs Review' : 'Mastered'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className={styles.ghostBtn} onClick={() => setShowAuditModal(false)}>
                Close
              </button>
              <button
                type="button"
                className={styles.primaryBtn}
                onClick={() => {
                  setShowAuditModal(false);
                  handleAutoScheduleSpacedReviews();
                }}
              >
                Auto-Schedule All Fixes
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
