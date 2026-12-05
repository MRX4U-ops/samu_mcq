import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { MCQ_REPOSITORY } from '../data/index.js';
import { findDrugMentionInText } from '../data/drugDatabase.js';
import { recordAttempt } from '../lib/revisionEngine';
import Navbar from '../components/Navbar';
import BookmarkButton from '../components/BookmarkButton';
import McqAIExplanationPanel from '../components/McqAIExplanationPanel';
import { ArrowLeft, ArrowRight, Clock, CheckCircle2, XCircle, Trophy, RotateCcw, Home, Sparkles, Copy, Check, Zap, Flag } from 'lucide-react';
import styles from './QuizPage.module.css';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const cleanOption = (opt) => {
  if (typeof opt !== 'string') return opt;
  let cleaned = opt.replace(/^[\*\s\\"'`\/]+/, '');
  cleaned = cleaned.replace(/^[a-zA-Z][\.\)\-]\s*/, '');
  cleaned = cleaned.replace(/^[\*\s\\"'`\/]+/, '');
  cleaned = cleaned.replace(/[\*\s\\"'`\/]+$/, '');
  return cleaned || opt;
};

export default function QuizPage() {
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isSubscribed } = useAuth();
  const queryTopicId = searchParams.get('topicId');
  const queryTaskType = searchParams.get('taskType');
  const topicId = state?.topicId || queryTopicId || '';
  const topicDbId = state?.topicDbId || '';
  const subjectId = state?.subjectId || '';
  const title = state?.title || searchParams.get('title') || 'Practice Quiz';
  const mode = state?.mode || (queryTaskType === 'situational_task' || queryTaskType === 'situational' ? 'situational' : 'test');

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [userAnswers, setUserAnswers] = useState([]);
  const [quizDone, setQuizDone] = useState(false);
  const [reviewFilter, setReviewFilter] = useState('all'); // 'all' | 'wrong' | 'correct' | 'skipped'
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [flaggedMap, setFlaggedMap] = useState({});
  const [timeLeft, setTimeLeft] = useState(30 * 60);
  const timerRef = useRef(null);
  const quizFinishedRef = useRef(false);

  // Load questions (supports direct URL / bookmark / page refresh via query params)
  useEffect(() => {
    if (!topicId && !topicDbId) { navigate('/home'); return; }
    if (!isSubscribed) { navigate('/subscribe'); return; }
    loadQuestions();
  }, [isSubscribed, topicId, topicDbId]);

  // Timer
  useEffect(() => {
    if (loading || quizDone) return;
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { clearInterval(timerRef.current); finishQuiz(); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [loading, quizDone]);

  function loadQuestions() {
    setLoading(true);

    // 1. Try local MCQ_REPOSITORY
    let localData = null;

    // CHECK IF MASTER TOPIC
    const isMaster = topicId && typeof topicId === 'string' && topicId.startsWith('master-');
    if (isMaster) {
      const sId = topicId.replace('master-', '');
      let pool = [];
      if (MCQ_REPOSITORY[sId]) {
        Object.keys(MCQ_REPOSITORY[sId]).forEach(tKey => {
          const tData = MCQ_REPOSITORY[sId][tKey];
          if (Array.isArray(tData)) {
            pool = [...pool, ...tData];
          } else if (tData && typeof tData === 'object') {
            const reqMode = mode === 'situational' ? 'situational' : 'test';
            if (Array.isArray(tData[reqMode])) pool = [...pool, ...tData[reqMode]];
          }
        });
      }

      if (pool.length > 0) {
        // Shuffle and limit to 50
        const shuffledPool = shuffle(pool).slice(0, 50);
        const mapped = shuffledPool.map((q, idx) => {
          const rawOpts = q.options || [];
          const cleanedOpts = rawOpts.map(cleanOption);
          const correctValue = cleanedOpts[q.correctIndex !== undefined ? q.correctIndex : 0];
          const shuffledOpts = shuffle([...cleanedOpts]);
          return {
            _id: `master-${idx}`,
            question: q.question || '',
            options: shuffledOpts,
            correctIndex: shuffledOpts.indexOf(correctValue),
          };
        });
        setQuestions(mapped);
        setLoading(false);
        return;
      }
    }

    let effectiveTopicKey = topicId;
    if (typeof topicId === 'string' && /^[0-9a-fA-F-]{36}$/.test(topicId) && state?.title) {
      const match = state.title.match(/\d+/);
      if (match && subjectId) {
        effectiveTopicKey = `t-${subjectId}-${parseInt(match[0]) - 1}`;
      }
    }

    if (subjectId && MCQ_REPOSITORY[subjectId]) {
      localData = MCQ_REPOSITORY[subjectId][effectiveTopicKey] || MCQ_REPOSITORY[subjectId][topicId];
    }
    if (!localData) {
      for (const sKey of Object.keys(MCQ_REPOSITORY)) {
        if (MCQ_REPOSITORY[sKey][effectiveTopicKey] || MCQ_REPOSITORY[sKey][topicId]) {
          localData = MCQ_REPOSITORY[sKey][effectiveTopicKey] || MCQ_REPOSITORY[sKey][topicId];
          break;
        }
      }
    }

    if (localData) {
      let rawQuestions = [];
      if (Array.isArray(localData)) {
        rawQuestions = localData;
      } else {
        const reqMode = mode === 'situational' ? 'situational' : 'test';
        rawQuestions = localData[reqMode] || localData.test || [];
      }

      if (rawQuestions.length > 0) {
        const mapped = rawQuestions.map((q, idx) => {
          const rawOpts = q.options || [];
          const cleanedOpts = rawOpts.map(cleanOption);
          const correctValue = cleanedOpts[q.correctIndex !== undefined ? q.correctIndex : 0];
          const shuffled = shuffle([...cleanedOpts]);
          return {
            _id: `${effectiveTopicKey || topicId}-${mode}-${idx}`,
            question: q.question || '',
            options: shuffled,
            correctIndex: shuffled.indexOf(correctValue),
            explanation: q.explanation || '',
            taskType: mode === 'situational' ? 'situational' : 'test'
          };
        });
        setQuestions(mapped);
        setLoading(false);
        return;
      }
    }

    // 2. Fallback to Supabase
    loadFromSupabase();
  }

  async function fetchMcqsWithRetry(url, headers, retries = 2, timeoutMs = 15000) {
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(url, { headers, signal: controller.signal });
        clearTimeout(timer);
        if (res.status >= 500 && attempt < retries) {
          await new Promise(r => setTimeout(r, 1200));
          continue;
        }
        return { res, error: null };
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        if (attempt < retries) {
          await new Promise(r => setTimeout(r, 1200));
        }
      }
    }
    return { res: null, error: lastErr };
  }

  async function loadFromSupabase() {
    setError('');
    try {
      const taskType = mode === 'situational' ? 'situational_task' : 'test_question';
      const targetTopicId = state?.topicDbId || topicId;
      let backendFailed = false;

      // 1. Try Backend API first (uses service role key, bypasses RLS, returns all live questions!)
      // NOTE: Backend already shuffles options and returns the correct correctIndex.
      // We must NOT re-shuffle here — just clean option text and use correctIndex as-is.
      try {
        let { data: { session } } = await supabase.auth.getSession();
        const expiresSoon = session?.expires_at && (session.expires_at * 1000 - Date.now() < 30000);
        if (!session?.access_token || expiresSoon) {
          const { data: refreshed } = await supabase.auth.refreshSession().catch(() => ({ data: null }));
          if (refreshed?.session?.access_token) session = refreshed.session;
        }
        let token = session?.access_token;
        const mcqUrl = `https://samu-mcqs.onrender.com/api/mcqs?topicId=${encodeURIComponent(targetTopicId)}&taskType=${encodeURIComponent(taskType)}`;
        let { res } = await fetchMcqsWithRetry(
          mcqUrl,
          token ? { Authorization: `Bearer ${token}` } : {}
        );
        if (res && res.status === 401) {
          const { data: refreshed } = await supabase.auth.refreshSession().catch(() => ({ data: null }));
          if (refreshed?.session?.access_token) {
            token = refreshed.session.access_token;
            ({ res } = await fetchMcqsWithRetry(mcqUrl, { Authorization: `Bearer ${token}` }));
          }
        }
        if (res && res.status === 401) {
          setError('Your session expired. Please refresh or sign in again.');
          setLoading(false);
          return;
        }
        if (res && res.status === 403) {
          const errBody = await res.json().catch(() => ({}));
          setError(errBody.error || 'Active subscription required to access MCQs.');
          setLoading(false);
          return;
        }
        if (res && res.ok) {
          const apiData = await res.json();
          if (Array.isArray(apiData) && apiData.length > 0) {
            const isMasterTopic = typeof targetTopicId === 'string' && targetTopicId.startsWith('master-');
            const finalData = isMasterTopic ? shuffle(apiData).slice(0, 50) : apiData;
            const mapped = finalData.map((q, idx) => {
              const rawOpts = q.options || [];
              const cleanedOpts = rawOpts.map(cleanOption);
              // Backend already shuffled; use correctIndex directly
              const correctIdx = typeof q.correctIndex === 'number' ? q.correctIndex
                : typeof q.correct_index === 'number' ? q.correct_index : 0;
              return {
                _id: q._id || q.id || `api-${idx}`,
                question: q.question,
                options: cleanedOpts,
                correctIndex: correctIdx,
              };
            });
            setQuestions(mapped);
            setLoading(false);
            return;
          }
        } else {
          backendFailed = true;
          if (fetchErr) console.warn("Backend /api/mcqs fetch failed, falling back to direct Supabase...");
        }
      } catch (apiErr) {
        backendFailed = true;
        console.warn("Backend /api/mcqs fetch failed, falling back to direct Supabase...");
      }

      // 2. Direct Supabase Query (supports both UUID topics and master-* topics)
      let data = null;
      let err = null;

      if (typeof targetTopicId === 'string' && targetTopicId.startsWith('master-')) {
        let subUUID = targetTopicId.replace('master-', '');
        const isUuid = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(subUUID);
        if (!isUuid && typeof subjectId === 'string' && /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(subjectId)) {
          subUUID = subjectId;
        }
        if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(subUUID)) {
          const { data: tRows, error: tErr } = await supabase
            .from('topics')
            .select('id')
            .eq('subject_id', subUUID);
          if (tErr) {
            err = tErr;
          } else if (tRows && tRows.length > 0) {
            const topicIds = tRows.map(t => t.id);
            const res = await supabase
              .from('mcqs')
              .select('id, question, options, correct_index')
              .in('topic_id', topicIds)
              .eq('task_type', taskType);
            err = res.error;
            if (Array.isArray(res.data)) {
              data = shuffle(res.data).slice(0, 50);
            }
          }
        }
      } else {
        const res = await supabase
          .from('mcqs')
          .select('id, question, options, correct_index')
          .eq('topic_id', targetTopicId)
          .eq('task_type', taskType);
        data = res.data;
        err = res.error;
      }

      if (data && data.length > 0) {
        const mapped = data.map(q => {
          const rawOpts = q.options || [];
          const cleanedOpts = rawOpts.map(cleanOption);
          const correctValue = cleanedOpts[q.correct_index || 0];
          const shuffled = shuffle(cleanedOpts);
          return {
            _id: q.id,
            question: q.question,
            options: shuffled,
            correctIndex: shuffled.indexOf(correctValue),
          };
        });
        setQuestions(mapped);
        setLoading(false);
        return;
      }

      if (backendFailed || err) {
        setError('Server is waking up or connection was interrupted. Please tap Retry.');
      } else {
        setError('No questions found for this topic.');
      }
    } catch (e) {
      setError('Failed to load questions. Please try again.');
    }
    setLoading(false);
  }

  function handleSelect(optionIdx) {
    if (submitted) return;
    setSelected(optionIdx);
    
    const isCorrect = optionIdx === questions[currentIdx]?.correctIndex;
    const newAnswers = [...userAnswers];
    newAnswers[currentIdx] = { selected: optionIdx, isCorrect };
    setUserAnswers(newAnswers);
    setSubmitted(true);

    // Record in Revision Engine
    recordAttempt({
      questionId: questions[currentIdx]?._id,
      isCorrect,
      subjectId: subjectId,
      topicId: topicId,
      subjectName: title,
      questionText: questions[currentIdx]?.question
    });
  }

  function handleSkip() {
    const newAnswers = [...userAnswers];
    newAnswers[currentIdx] = { selected: null, isCorrect: false, skipped: true };
    setUserAnswers(newAnswers);
    
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(i => i + 1);
      const nextAns = newAnswers[currentIdx + 1];
      setSelected(nextAns?.selected ?? null);
      setSubmitted(nextAns !== undefined && !nextAns.skipped);
    } else {
      finishQuiz(newAnswers);
    }
  }

  function handleNext() {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(i => i + 1);
      const existingAns = userAnswers[currentIdx + 1];
      setSelected(existingAns?.selected ?? null);
      setSubmitted(existingAns !== undefined && !existingAns.skipped);
    } else {
      finishQuiz(userAnswers);
    }
  }

  function handlePrev() {
    if (currentIdx > 0) {
      setCurrentIdx(i => i - 1);
      const existingAns = userAnswers[currentIdx - 1];
      setSelected(existingAns?.selected ?? null);
      setSubmitted(existingAns !== undefined && !existingAns.skipped);
    }
  }

  function jumpToQuestion(idx) {
    if (idx < 0 || idx >= questions.length) return;
    setCurrentIdx(idx);
    const existingAns = userAnswers[idx];
    setSelected(existingAns?.selected ?? null);
    setSubmitted(existingAns !== undefined && !existingAns.skipped);
  }

  function finishQuiz(answersOverride = null) {
    clearInterval(timerRef.current);
    setQuizDone(true);
    setReviewFilter('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (quizFinishedRef.current || questions.length === 0) return;
    quizFinishedRef.current = true;

    const finalAnswers = Array.isArray(answersOverride) ? answersOverride : userAnswers;
    const correctCount = finalAnswers.filter(a => a?.isCorrect).length;
    const skippedCount = questions.filter((_, i) => !finalAnswers[i] || finalAnswers[i]?.skipped || finalAnswers[i]?.selected === null || finalAnswers[i]?.selected === undefined).length;
    const wrongCount = Math.max(0, questions.length - correctCount - skippedCount);
    const totalCount = questions.length;
    const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
    const elapsedSec = Math.max(0, 30 * 60 - timeLeft);
    const timeFormatted = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;
    const modeKey = mode === 'situational' ? 'situational' : 'test';

    const attemptRecord = {
      id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      topicId: topicId || '',
      topicDbId: topicDbId || '',
      subjectId: subjectId || '',
      topicTitle: title,
      mode: modeKey,
      correct: correctCount,
      wrong: wrongCount,
      skipped: skippedCount,
      total: totalCount,
      accuracy,
      timeTaken: timeFormatted,
      elapsedSec,
      date: Date.now(),
      questions: questions.map((qItem, i) => ({
        question: qItem.question || '',
        options: Array.isArray(qItem.options) ? qItem.options : [],
        correctIndex: typeof qItem.correctIndex === 'number' ? qItem.correctIndex : 0,
        explanation: qItem.explanation || '',
        userIndex: finalAnswers[i]?.selected ?? null,
        isCorrect: Boolean(finalAnswers[i]?.isCorrect),
        skipped: !finalAnswers[i] || Boolean(finalAnswers[i]?.skipped) || finalAnswers[i]?.selected === null || finalAnswers[i]?.selected === undefined,
      })),
    };

    // Save locally (past 3 per topic + mode)
    try {
      const storageKey = `samu_mcq_attempts_history_${user?.id || 'guest'}`;
      const existingMap = JSON.parse(localStorage.getItem(storageKey) || '{}');
      const keyList = Array.from(new Set([topicId, topicDbId].filter(Boolean).map(id => `${id}_${modeKey}`)));
      for (const k of keyList) {
        const list = Array.isArray(existingMap[k]) ? existingMap[k] : [];
        existingMap[k] = [attemptRecord, ...list].slice(0, 3);
      }
      localStorage.setItem(storageKey, JSON.stringify(existingMap));
    } catch {}

    // Sync topic performance with AI Personal Learning Path
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const tok = session?.access_token;
        if (!tok || !(topicDbId || topicId)) return;
        const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';
        await fetch(`${apiBase}/api/learning/attempt`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
          body: JSON.stringify({
            topicId: topicDbId || topicId,
            topicTitle: title || 'Topic',
            subjectName: state?.subjectTitle || '',
            total: totalCount,
            correct: correctCount,
            wrong: wrongCount,
            timeSec: elapsedSec,
          }),
        });
      } catch {}
    })();

    // Persist to backend in background (cross-device sync + profile progress)
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (!token) return;
        const apiBase = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';
        await fetch(`${apiBase}/api/users/topic-attempts`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(attemptRecord),
        });
      } catch {}
    })();
  }

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  }

  const score = userAnswers.filter(a => a?.isCorrect).length;
  const pct = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
  const modeLabel = mode === 'situational' ? 'Situational Task' : 'Test Questions';

  // ─── LOADING ──────────────────────────────────
  if (loading) return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.loadingCenter}>
        <div className="spinner" />
        <p>Loading questions...</p>
      </div>
    </div>
  );

  // ─── ERROR ────────────────────────────────────
  if (error) return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.loadingCenter}>
        <XCircle size={40} color="var(--accent-red)" />
        <p style={{ color: 'var(--text-secondary)' }}>{error}</p>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={() => { setError(''); loadQuestions(); }}>
            <RotateCcw size={16} /> Retry
          </button>
          <button className="btn btn-ghost" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} /> Go Back
          </button>
        </div>
      </div>
    </div>
  );

  // ─── RESULTS ──────────────────────────────────
  if (quizDone) {
    const skippedCount = questions.filter((_, i) => !userAnswers[i] || userAnswers[i]?.skipped || userAnswers[i]?.selected === null || userAnswers[i]?.selected === undefined).length;
    const wrongCount = Math.max(0, questions.length - score - skippedCount);
    const attemptedCount = questions.length - skippedCount;
    const elapsedSec = Math.max(0, 30 * 60 - timeLeft);
    const timeFormatted = `${Math.floor(elapsedSec / 60)}:${String(elapsedSec % 60).padStart(2, '0')}`;
    const avgSecPerQ = attemptedCount > 0 ? Math.max(1, Math.round(elapsedSec / attemptedCount)) : 0;
    const grade = pct >= 85 ? 'Mastery Achieved!' : pct >= 70 ? 'Strong Pass!' : pct >= 50 ? 'Keep Practicing' : 'Needs Review';
    const gradeColor = pct >= 70 ? '#10B981' : pct >= 50 ? '#F59E0B' : '#EF4444';

    const reviewEntries = questions.map((q, qi) => {
      const ans = userAnswers[qi];
      const isSkipped = !ans || ans.skipped || ans.selected === null || ans.selected === undefined;
      const isCorrect = Boolean(ans?.isCorrect);
      return { q, qi, ans, isSkipped, isCorrect };
    });

    const missedQuestions = reviewEntries.filter((e) => !e.isCorrect).map((e) => e.q);

    const filteredReview = reviewEntries.filter((entry) => {
      if (reviewFilter === 'correct') return entry.isCorrect;
      if (reviewFilter === 'wrong') return !entry.isCorrect && !entry.isSkipped;
      if (reviewFilter === 'skipped') return entry.isSkipped;
      return true;
    });

    const handlePracticeMissed = () => {
      if (missedQuestions.length === 0) return;
      quizFinishedRef.current = false;
      setQuestions(missedQuestions);
      setQuizDone(false);
      setCurrentIdx(0);
      setSelected(null);
      setSubmitted(false);
      setUserAnswers([]);
      setTimeLeft(30 * 60);
    };

    const handleCopySummary = () => {
      const text = `SSMU MCQs · ${title} (${modeLabel})\nScore: ${score}/${questions.length} (${pct}%) — ${grade}\nCorrect: ${score} | Wrong: ${wrongCount} | Skipped: ${skippedCount} | Time: ${timeFormatted}`;
      navigator.clipboard?.writeText(text).then(() => {
        setCopiedSummary(true);
        setTimeout(() => setCopiedSummary(false), 2500);
      }).catch(() => {});
    };

    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.resultsContainer}>
          <div className={styles.resultsCard}>
            <div className={styles.trophyWrap}><Trophy size={40} color="var(--color-warning)" /></div>
            <h1 className={styles.resultsTitle}>Quiz Complete!</h1>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 14, fontSize: 14, fontWeight: 600 }}>
              {title} · {modeLabel}
            </p>

            <div className={styles.scoreCircle} style={{ borderColor: gradeColor, background: `${gradeColor}10` }}>
              <span className={styles.scoreNum} style={{ color: gradeColor }}>{pct}%</span>
              <span className={styles.scoreLabel} style={{ color: gradeColor }}>{grade}</span>
            </div>

            <div className={styles.pointsRow}>
              <span className={styles.pointsPill}>
                <Zap size={13} /> +{score * 10} Leaderboard Points
              </span>
              <span className={styles.speedPill}>
                <Clock size={13} /> {avgSecPerQ}s / question
              </span>
            </div>

            {/* Visual Accuracy Breakdown Bar */}
            <div className={styles.breakdownBarWrap}>
              <div className={styles.breakdownBar}>
                {score > 0 && <div style={{ width: `${(score / questions.length) * 100}%`, background: '#10B981' }} title={`Correct: ${score}`} />}
                {wrongCount > 0 && <div style={{ width: `${(wrongCount / questions.length) * 100}%`, background: '#EF4444' }} title={`Wrong: ${wrongCount}`} />}
                {skippedCount > 0 && <div style={{ width: `${(skippedCount / questions.length) * 100}%`, background: '#F59E0B' }} title={`Skipped: ${skippedCount}`} />}
              </div>
              <div className={styles.breakdownLegend}>
                <span><i style={{ background: '#10B981' }} /> Correct ({score})</span>
                <span><i style={{ background: '#EF4444' }} /> Wrong ({wrongCount})</span>
                <span><i style={{ background: '#F59E0B' }} /> Skipped ({skippedCount})</span>
              </div>
            </div>

            <div className={styles.statsRow}>
              <div className={styles.statBox}>
                <span style={{ color: '#10B981', fontSize: 22, fontWeight: 900 }}>{score}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 800 }}>CORRECT</span>
              </div>
              <div className={styles.statBox}>
                <span style={{ color: '#EF4444', fontSize: 22, fontWeight: 900 }}>{wrongCount}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 800 }}>WRONG</span>
              </div>
              <div className={styles.statBox}>
                <span style={{ color: '#F59E0B', fontSize: 22, fontWeight: 900 }}>{skippedCount}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 800 }}>SKIPPED</span>
              </div>
              <div className={styles.statBox}>
                <span style={{ fontSize: 22, fontWeight: 900, color: 'var(--text-primary)' }}>{timeFormatted}</span>
                <span style={{ color: 'var(--text-muted)', fontSize: 11, fontWeight: 800 }}>TIME</span>
              </div>
            </div>

            <div className={styles.resultActions} style={{ marginBottom: 22 }}>
              <button className="btn btn-ghost" onClick={() => navigate(-1)}>
                <ArrowLeft size={16} /> Back to Topics
              </button>
              {missedQuestions.length > 0 && (
                <button className={styles.missedBtn} onClick={handlePracticeMissed}>
                  <Zap size={16} /> Practice Missed ({missedQuestions.length})
                </button>
              )}
              <button className="btn btn-ghost" onClick={() => { quizFinishedRef.current = false; setQuizDone(false); setCurrentIdx(0); setSelected(null); setSubmitted(false); setUserAnswers([]); setTimeLeft(30*60); }}>
                <RotateCcw size={16} /> Retry All
              </button>
              <button className="btn btn-ghost" onClick={handleCopySummary}>
                {copiedSummary ? <Check size={16} color="#10B981" /> : <Copy size={16} />}
                {copiedSummary ? 'Copied!' : 'Share'}
              </button>
              <button className="btn btn-primary" onClick={() => navigate('/home')}>
                <Home size={16} /> Home
              </button>
            </div>

            {/* Answer Review */}
            <div className={styles.reviewSection}>
              <div className={styles.reviewHeaderRow}>
                <h3 className={styles.reviewTitle}>Review Answers</h3>
                <div className={styles.reviewFilterTabs}>
                  {[
                    { id: 'all', label: `All (${questions.length})` },
                    { id: 'wrong', label: `Wrong (${wrongCount})` },
                    { id: 'correct', label: `Correct (${score})` },
                    { id: 'skipped', label: `Skipped (${skippedCount})` },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`${styles.reviewFilterTab} ${reviewFilter === tab.id ? styles.reviewFilterTabActive : ''}`}
                      onClick={() => setReviewFilter(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredReview.length === 0 ? (
                <div className={styles.reviewEmpty}>No questions in this filter.</div>
              ) : (
                filteredReview.map(({ q, qi, ans, isSkipped, isCorrect }) => {
                  const correct = q.correctIndex;
                  const userSel = ans?.selected;
                  return (
                    <div key={q._id} className={styles.reviewItem}>
                      <div className={styles.reviewQ}>
                        <span className={styles.reviewNum}>Q{qi + 1}</span>
                        <p className={styles.reviewQText}>{q.question}</p>
                        {isCorrect ? (
                          <span className={styles.badgeCorrect}>Correct</span>
                        ) : isSkipped ? (
                          <span className={styles.badgeSkipped}>Skipped</span>
                        ) : (
                          <span className={styles.badgeWrong}>Wrong</span>
                        )}
                      </div>
                      <div className={styles.reviewOptions}>
                        {q.options.map((opt, oi) => {
                          const isCorrectOpt = oi === correct;
                          const isUserOpt = oi === userSel && !isSkipped;
                          let optClass = styles.reviewOpt;
                          if (isCorrectOpt) optClass += ' ' + styles.correctOpt;
                          else if (isUserOpt && !isCorrect) optClass += ' ' + styles.wrongOpt;
                          return (
                            <div key={oi} className={optClass}>
                              <span className={styles.optLetter}>{String.fromCharCode(65 + oi)}</span>
                              <span style={{ flex: 1 }}>{opt}</span>
                              {isCorrectOpt && <span className={styles.optTagCorrect}>✓ Correct</span>}
                              {isUserOpt && !isCorrectOpt && <span className={styles.optTagWrong}>✗ Your Choice</span>}
                            </div>
                          );
                        })}
                      </div>
                      <div className={styles.reviewItemFooter}>
                        <BookmarkButton
                          variant="pill"
                          size={14}
                          item={{
                            content_type: mode === 'situational' ? 'situational_task' : (String(topicId || '').startsWith('master-') ? 'master_topic' : 'mcq'),
                            content_id: String(q._id || q.id || `${topicId}_${qi}`),
                            title: q.question,
                            description: q.options?.[correct] ? `Correct Answer: ${q.options[correct]}` : '',
                            subject: state?.subjectTitle || '',
                            topic: title || '',
                            folder_name: 'Important MCQs',
                            target_route: `/quiz?topicId=${encodeURIComponent(topicId || '')}&taskType=${encodeURIComponent(mode || 'test')}`,
                            metadata: { topicId, mode, questionId: q._id || q.id, subjectTitle: state?.subjectTitle || '', topicTitle: title || '' },
                          }}
                        />
                        <button
                          type="button"
                          className={styles.askAiMiniBtn}
                          onClick={() =>
                            navigate('/ask-ai', {
                              state: {
                                prefill: `Explain this medical MCQ clearly:\nQuestion: ${q.question}\nCorrect Answer: ${q.options[correct]}`,
                              },
                            })
                          }
                        >
                          <Sparkles size={13} /> Ask AI Explanation
                        </button>
                        {(() => {
                          const matchedDrug = findDrugMentionInText(`${q.question} ${q.options[correct] || ''}`);
                          if (!matchedDrug) return null;
                          return (
                            <button
                              type="button"
                              className={styles.askAiMiniBtn}
                              onClick={() => navigate(`/drugs?q=${encodeURIComponent(matchedDrug.genericName.split('(')[0].trim())}`)}
                            >
                              💊 View {matchedDrug.genericName.split('(')[0].trim()} in Drug DB
                            </button>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── QUIZ (Moodle / SAMMU Exam Layout) ──────────────────────
  const q = questions[currentIdx];
  const curAns = userAnswers[currentIdx];
  const isCurAnswered = Boolean(curAns && !curAns.skipped && curAns.selected !== null && curAns.selected !== undefined);
  const isCurFlagged = Boolean(flaggedMap[currentIdx]);

  const toggleFlagCurrent = () => {
    setFlaggedMap((prev) => ({ ...prev, [currentIdx]: !prev[currentIdx] }));
  };

  return (
    <div className={styles.moodlePage}>
      <Navbar />

      {/* Top Royal-Blue Subject Banner */}
      <div className={styles.moodleBanner}>
        <div className={styles.moodleBannerInner}>
          <div className={styles.moodleBannerLeft}>
            <button type="button" className={styles.moodleBackBtn} onClick={() => navigate(-1)} title="Go Back">
              <ArrowLeft size={17} />
            </button>
            <div>
              <h1 className={styles.moodleBannerTitle}>{state?.subjectTitle || title}</h1>
              <div className={styles.moodleBannerSub}>{title} · {modeLabel}</div>
            </div>
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#FFFFFF' }}>
            Question {currentIdx + 1} of {questions.length}
          </div>
        </div>
      </div>

      {/* Main 2-column Moodle Attempt + Quiz Navigation */}
      <div className={styles.moodleMainWrap}>
        <div className={styles.moodleAttemptCard}>
          <div className={styles.moodleAttemptGrid}>
            {/* Left Question Info Box */}
            <div className={styles.moodleInfoBox}>
              <div className={styles.moodleInfoQNum}>
                Question <strong>{currentIdx + 1}</strong>
              </div>
              <div>
                {submitted
                  ? (selected === q?.correctIndex ? 'Correct' : 'Incorrect')
                  : isCurAnswered
                    ? 'Answered'
                    : 'Not yet answered'}
              </div>
              <button
                type="button"
                className={`${styles.moodleFlagBtn} ${isCurFlagged ? styles.moodleFlagBtnActive : ''}`}
                onClick={toggleFlagCurrent}
              >
                <Flag size={12} />
                <span>{isCurFlagged ? 'Remove flag' : 'Flag question'}</span>
              </button>
            </div>

            {/* Center Ice-Blue Question Box */}
            <div>
              <div className={styles.moodleQuestionBox}>
                <div className={styles.moodleStemRow}>
                  <p className={styles.moodleStemText}>{q?.question}</p>
                  {q && (
                    <BookmarkButton
                      item={{
                        content_type: mode === 'situational' ? 'situational_task' : (String(topicId || '').startsWith('master-') ? 'master_topic' : 'mcq'),
                        content_id: String(q._id || q.id || `${topicId}_${currentIdx}`),
                        title: q.question,
                        description: q.options?.[q.correctIndex] ? `Answer: ${q.options[q.correctIndex]}` : '',
                        subject: state?.subjectTitle || '',
                        topic: title || '',
                        folder_name: 'Important MCQs',
                        target_route: `/quiz?topicId=${encodeURIComponent(topicId || '')}&taskType=${encodeURIComponent(mode || 'test')}`,
                        metadata: { topicId, mode, questionId: q._id || q.id, subjectTitle: state?.subjectTitle || '', topicTitle: title || '' },
                      }}
                    />
                  )}
                </div>

                <div className={styles.moodleSelectLabel}>Select one:</div>

                <div className={styles.moodleOptionsList}>
                  {q?.options?.map((opt, i) => {
                    const letter = String.fromCharCode(97 + i); // a, b, c, d
                    let cls = styles.moodleOption;
                    if (submitted) {
                      if (i === q.correctIndex) cls += ` ${styles.moodleOptionCorrect}`;
                      else if (i === selected) cls += ` ${styles.moodleOptionWrong}`;
                    } else if (i === selected) {
                      cls += ` ${styles.moodleOptionSelected}`;
                    }
                    const isChecked = selected === i;
                    return (
                      <button
                        key={i}
                        type="button"
                        className={cls}
                        onClick={() => handleSelect(i)}
                        disabled={submitted}
                      >
                        <span className={`${styles.moodleRadio} ${isChecked ? styles.moodleRadioChecked : ''}`}>
                          {isChecked && <span className={styles.moodleRadioDot} />}
                        </span>
                        <span>{letter}. {opt}</span>
                        {submitted && i === q.correctIndex && <CheckCircle2 size={16} color="#16A34A" style={{ marginLeft: 'auto', flexShrink: 0 }} />}
                        {submitted && i === selected && i !== q.correctIndex && <XCircle size={16} color="#DC2626" style={{ marginLeft: 'auto', flexShrink: 0 }} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {submitted && q && (
                <div style={{ marginTop: 14 }}>
                  <McqAIExplanationPanel
                    question={q.question}
                    options={q.options || []}
                    correctIndex={q.correctIndex ?? 0}
                    topicId={topicDbId || topicId || ''}
                    subjectName={state?.subjectTitle || title || ''}
                  />
                </div>
              )}

              <div className={styles.moodleActionsRow}>
                <button
                  type="button"
                  className={styles.moodlePrevBtn}
                  onClick={handlePrev}
                  disabled={currentIdx === 0}
                >
                  Previous page
                </button>

                {!submitted ? (
                  <button type="button" className={styles.moodleNextBtn} onClick={handleSkip}>
                    {currentIdx < questions.length - 1 ? 'Next page' : 'Finish attempt'}
                  </button>
                ) : (
                  <button type="button" className={styles.moodleNextBtn} onClick={handleNext}>
                    {currentIdx < questions.length - 1 ? 'Next page' : 'Finish attempt'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right QUIZ NAVIGATION Sidebar */}
        <aside className={styles.moodleNavBox}>
          <h3 className={styles.moodleNavTitle}>QUIZ NAVIGATION</h3>
          <div className={styles.moodleNavGrid}>
            {questions.map((item, idx) => {
              const ans = userAnswers[idx];
              const isAnswered = Boolean(ans && !ans.skipped && ans.selected !== null && ans.selected !== undefined);
              const isCorrectAns = Boolean(isAnswered && ans.selected === item.correctIndex);
              const isCurrent = idx === currentIdx;
              const isFlagged = Boolean(flaggedMap[idx]);
              let tileCls = styles.moodleNavTile;
              if (isCurrent) tileCls += ` ${styles.moodleNavTileCurrent}`;
              if (isAnswered) {
                tileCls += ` ${isCorrectAns ? styles.moodleNavTileCorrect : styles.moodleNavTileWrong}`;
              } else if (ans?.skipped) {
                tileCls += ` ${styles.moodleNavTileAnswered}`;
              }
              return (
                <button
                  key={item._id || idx}
                  type="button"
                  onClick={() => jumpToQuestion(idx)}
                  className={tileCls}
                  title={`Question ${idx + 1}`}
                >
                  {isFlagged && <span className={styles.moodleNavFlagDot} />}
                  <span>{idx + 1}</span>
                </button>
              );
            })}
          </div>

          <button type="button" className={styles.moodleFinishLink} onClick={finishQuiz}>
            Finish attempt ...
          </button>

          <div className={styles.moodleTimeLeft}>
            Time left <strong>{formatTime(timeLeft)}</strong>
          </div>
        </aside>
      </div>
    </div>
  );
}
