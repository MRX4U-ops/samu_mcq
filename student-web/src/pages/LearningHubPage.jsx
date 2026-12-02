import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronLeft, BrainCircuit, Calendar, Bell, Flame, Sparkles,
  CheckCircle2, Circle, Trash2, Plus, ArrowRight, Clock, Target
} from 'lucide-react';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import { supabase } from '../lib/supabase';
import styles from './LearningHubPage.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function LearningHubPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('path'); // 'path' | 'planner' | 'reminders'
  const [loading, setLoading] = useState(true);
  const [pathData, setPathData] = useState(null);
  const [plannerData, setPlannerData] = useState(null);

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

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const headers = await getAuthHeaders();
      const [pRes, plRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/learning/path`, { headers }),
        fetch(`${API_BASE_URL}/api/learning/planner`, { headers }),
      ]);
      if (pRes.ok) setPathData(await pRes.json());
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

  const handleRecAction = async (recId, status) => {
    const headers = await getAuthHeaders();
    await fetch(`${API_BASE_URL}/api/learning/recommendations/${encodeURIComponent(recId)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ status }),
    });
    loadAll();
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

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.container}>
        <section className={styles.hero}>
          <div className={styles.heroTop}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={15} /> Back to Dashboard
            </Link>
            <div className={styles.streakPill}>
              <Flame size={15} color="#FBBF24" />
              <span>{plannerData?.stats?.streakDays || pathData?.streakDays || 0}-Day Study Streak</span>
            </div>
          </div>
          <h1 className={styles.heroTitle}>SAMU AI Learning Assistant</h1>
          <p className={styles.heroSub}>
            Personalised Learning Path, Smart Study Planner &amp; Automated Revision Reminders
          </p>
        </section>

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

        {loading ? (
          <div className={styles.card}>Loading your personalised learning analytics...</div>
        ) : tab === 'path' ? (
          <>
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <div className={styles.statVal}>{pathData?.overallProgress?.totalTopicsTracked || 0}</div>
                <div className={styles.statLabel}>Topics Tracked</div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statVal} style={{ color: '#059669' }}>{pathData?.overallProgress?.masteredCount || 0}</div>
                <div className={styles.statLabel}>Mastered Topics</div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statVal} style={{ color: '#DC2626' }}>{pathData?.overallProgress?.weakCount || 0}</div>
                <div className={styles.statLabel}>Weak Topics</div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statVal} style={{ color: '#D97706' }}>{pathData?.overallProgress?.revisionDueCount || 0}</div>
                <div className={styles.statLabel}>Revision Due</div>
              </div>
            </div>

            {/* AI Recommendations */}
            <div className={styles.card}>
              <h2 className={styles.cardTitle}>
                <Sparkles size={18} color="#4F46E5" /> AI Recommended Learning Sequence
              </h2>
              {(!pathData?.recommendations || pathData.recommendations.length === 0) ? (
                <p style={{ color: '#64748B', fontSize: 13.5, margin: 0 }}>
                  Attempt at least 5 MCQs in a topic so SAMU AI has sufficient data to diagnose weak areas and build your personalised sequence.
                </p>
              ) : (
                pathData.recommendations.map((rec) => (
                  <div key={rec.id} className={styles.recCard}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <span className={styles.badge}>{rec.subjectName}</span>
                        <h3 style={{ margin: '5px 0 3px', fontSize: 16, fontWeight: 800 }}>{rec.topicTitle}</h3>
                        <p style={{ margin: 0, fontSize: 13, color: '#475569' }}>{rec.reason}</p>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {rec.status !== 'accepted' && (
                          <button type="button" className={styles.primaryBtn} onClick={() => handleRecAction(rec.id, 'accepted')}>
                            Accept
                          </button>
                        )}
                        <button type="button" className={styles.ghostBtn} onClick={() => handleRecAction(rec.id, 'postponed')}>
                          Postpone
                        </button>
                        <button type="button" className={styles.ghostBtn} onClick={() => handleRecAction(rec.id, 'dismissed')}>
                          Dismiss
                        </button>
                      </div>
                    </div>

                    <div style={{ marginTop: 10 }}>
                      {(rec.steps || []).map((st, idx) => (
                        <div key={idx} className={styles.stepRow}>
                          <span>{idx + 1}. {st.label}</span>
                          <button
                            type="button"
                            className={styles.ghostBtn}
                            onClick={() => navigate(st.route)}
                          >
                            Start <ArrowRight size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Weakest Subjects & Insufficient Data */}
            {(pathData?.weakestSubjects?.length > 0 || pathData?.insufficientTopics?.length > 0) && (
              <div className={styles.card}>
                <h2 className={styles.cardTitle}>
                  <Target size={18} color="#DC2626" /> Performance Insights
                </h2>
                {pathData.weakestSubjects?.map((s) => (
                  <div key={s.subjectName} className={styles.taskRow}>
                    <strong>{s.subjectName}</strong>
                    <span className={styles.badge}>{s.accuracy}% ({s.correct}/{s.attempts})</span>
                  </div>
                ))}
                {pathData.insufficientTopics?.length > 0 && (
                  <p style={{ fontSize: 12.5, color: '#64748B', marginTop: 10 }}>
                    {pathData.insufficientTopics.length} topic(s) have fewer than 5 attempts (insufficient data to classify as weak or mastered).
                  </p>
                )}
              </div>
            )}
          </>
        ) : tab === 'planner' ? (
          <>
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <div className={styles.statVal}>{plannerData?.stats?.dailyCompletionPct || 0}%</div>
                <div className={styles.statLabel}>Daily Completion</div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statVal}>{plannerData?.stats?.weeklyStudyHours || 0} hrs</div>
                <div className={styles.statLabel}>Weekly Study Hours</div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statVal}>{plannerData?.stats?.completedTasksCount || 0}</div>
                <div className={styles.statLabel}>Completed Tasks</div>
              </div>
              <div className={styles.statCard}>
                <div className={styles.statVal}>{plannerData?.stats?.pendingTasksCount || 0}</div>
                <div className={styles.statLabel}>Pending Tasks</div>
              </div>
            </div>

            <div className={styles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
                <h2 className={styles.cardTitle} style={{ margin: 0 }}>
                  <Calendar size={18} color="#4F46E5" /> Today&apos;s &amp; Upcoming Study Tasks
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
                        <div style={{ fontWeight: 700, textDecoration: t.completed ? 'line-through' : 'none', color: t.completed ? '#94A3B8' : '#0F172A' }}>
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
            <h2 className={styles.cardTitle}>
              <Clock size={18} color="#4F46E5" /> Daily Study Goals &amp; Examination Date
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

            <h2 className={styles.cardTitle}>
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
      <BottomNav />
    </div>
  );
}
