import { useState, useEffect, useMemo, useRef } from 'react';
import {
  CheckCircle2, XCircle, Flag, ChevronLeft, ChevronRight,
  Sparkles, BookOpen, BarChart3, RotateCcw, Send, Award, Clock
} from 'lucide-react';
import BookmarkButton from './BookmarkButton';
import styles from './LectureMcqPanel.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';
const LANGUAGES = ['English', 'Hinglish', 'Hindi', 'Russian', 'Arabic'];
const DEPTHS = [
  { id: 'short_exam', label: 'Short Exam Point' },
  { id: 'simple', label: 'Simple English' },
  { id: 'detailed_mbbs', label: 'Detailed MBBS' },
  { id: 'clinical_examples', label: 'Clinical Examples' },
  { id: 'memory_tricks', label: 'Memory Tricks' },
];

export default function LectureMcqPanel({ videoId, title, subjectName, token }) {
  const panelRef = useRef(null);
  const qStartRef = useRef(Date.now());

  const [loading, setLoading] = useState(true);
  const [pkg, setPkg] = useState(null);
  const [activeTab, setActiveTab] = useState('mcqs'); // 'topics' | 'mcqs' | 'performance'
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'incorrect' | 'flagged'
  const [subtopicFilter, setSubtopicFilter] = useState('all');
  const [examMode, setExamMode] = useState(false);
  const [examSubmitted, setExamSubmitted] = useState(false);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState({}); // questionId -> idx
  const [submittedMap, setSubmittedMap] = useState({}); // questionId -> response from server
  const [submitting, setSubmitting] = useState(false);

  const [aiOpenFor, setAiOpenFor] = useState(null);
  const [aiLang, setAiLang] = useState('English');
  const [aiDepth, setAiDepth] = useState('detailed_mbbs');
  const [aiFollowUp, setAiFollowUp] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponses, setAiResponses] = useState({});

  const loadPackage = async () => {
    if (!videoId || !token) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (title) qs.set('title', title);
      if (subjectName) qs.set('subjectName', subjectName);
      const res = await fetch(`${API_BASE_URL}/api/lecture-mcqs/video/${encodeURIComponent(videoId)}?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPkg(data);
        // Hydrate previous attempts
        const prevAttempts = data.performance?.attempts || {};
        const sel = {};
        const sub = {};
        for (const q of data.mcqs || []) {
          const att = prevAttempts[q.id];
          if (att && att.selectedIndex !== undefined && att.selectedIndex !== null) {
            sel[q.id] = att.selectedIndex;
            sub[q.id] = {
              questionId: q.id,
              selectedIndex: att.selectedIndex,
              correctIndex: q.correctIndex,
              isCorrect: att.isCorrect,
              explanation: q.explanation,
              source: q.source,
              fmgeYear: q.fmgeYear,
              questionType: q.questionType,
            };
          }
        }
        setSelectedMap(sel);
        setSubmittedMap(sub);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadPackage();
  }, [videoId, token]);

  useEffect(() => {
    qStartRef.current = Date.now();
  }, [currentIdx, filterMode, subtopicFilter]);

  const allMcqs = pkg?.mcqs || [];
  const performance = pkg?.performance || {
    totalQuestions: 0,
    attempted: 0,
    correct: 0,
    incorrect: 0,
    unattempted: 0,
    accuracy: 0,
    timeSpentSec: 0,
    incorrectIds: [],
    flaggedIds: [],
    revisionStatus: 'Not Started',
  };

  const filteredMcqs = useMemo(() => {
    let list = allMcqs;
    if (filterMode === 'incorrect') {
      const inc = new Set(performance.incorrectIds || []);
      list = list.filter((m) => inc.has(m.id));
    } else if (filterMode === 'flagged') {
      const flg = new Set(performance.flaggedIds || []);
      list = list.filter((m) => flg.has(m.id));
    }
    if (subtopicFilter !== 'all') {
      list = list.filter((m) => m.subtopic === subtopicFilter);
    }
    return list;
  }, [allMcqs, filterMode, subtopicFilter, performance.incorrectIds, performance.flaggedIds]);

  const currentMcq = filteredMcqs[currentIdx] || null;
  const subtopics = useMemo(
    () => [...new Set(allMcqs.map((m) => m.subtopic).filter(Boolean))],
    [allMcqs]
  );

  const handlePracticeClick = () => {
    setActiveTab('mcqs');
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmitAnswer = async (mcq) => {
    const chosen = selectedMap[mcq.id];
    if (chosen === undefined || !token) return;
    setSubmitting(true);
    const spent = Math.max(1, Math.round((Date.now() - qStartRef.current) / 1000));
    try {
      const res = await fetch(`${API_BASE_URL}/api/lecture-mcqs/video/${encodeURIComponent(videoId)}/attempt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          questionId: mcq.id,
          selectedIndex: chosen,
          timeSpentSec: Math.min(spent, 300),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setSubmittedMap((prev) => ({ ...prev, [mcq.id]: data }));
        setPkg((prev) => (prev ? { ...prev, performance: data.performance } : prev));
      }
    } catch {}
    setSubmitting(false);
  };

  const handleToggleFlag = async (mcqId) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/lecture-mcqs/video/${encodeURIComponent(videoId)}/flag`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ questionId: mcqId }),
      });
      if (res.ok) {
        const data = await res.json();
        setPkg((prev) => (prev ? { ...prev, performance: data.performance } : prev));
      }
    } catch {}
  };

  const handleExplainAi = async (mcq, customFollowUp = '') => {
    if (!token) return;
    setAiOpenFor(mcq.id);
    setAiLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/lecture-mcqs/video/${encodeURIComponent(videoId)}/ai-explain`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          questionId: mcq.id,
          language: aiLang,
          depth: aiDepth,
          followUp: customFollowUp,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiResponses((prev) => ({ ...prev, [mcq.id]: data.answer }));
        if (customFollowUp) setAiFollowUp('');
      }
    } catch {}
    setAiLoading(false);
  };

  const handleRetryIncorrect = () => {
    setFilterMode('incorrect');
    setCurrentIdx(0);
    setActiveTab('mcqs');
    setExamMode(false);
  };

  const counts = pkg?.counts || { verifiedPyqCount: 0, originalCount: 0, totalCount: 0 };
  const topicMap = pkg?.topicMap || {};

  return (
    <section ref={panelRef} className={styles.panel}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.headerTitle}>
            <Award size={20} color="#2563EB" /> Lecture-Specific FMGE Question Bank
          </h2>
          <div className={styles.countsRow}>
            <span className={styles.countPillPyq}>{counts.verifiedPyqCount} Verified FMGE PYQs</span>
            <span className={styles.countPillOrig}>{counts.originalCount} Original FMGE-Style Questions</span>
            <span className={styles.countPillTotal}>{counts.totalCount} Total Questions</span>
          </div>
        </div>

        <button
          type="button"
          className={styles.practiceCta}
          onClick={handlePracticeClick}
          disabled={counts.totalCount === 0}
        >
          <Sparkles size={16} />
          PRACTICE FMGE QUESTIONS
        </button>
      </div>

      <div className={styles.tabs}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'mcqs' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('mcqs')}
        >
          FMGE MCQs ({counts.totalCount})
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'topics' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('topics')}
        >
          Lecture Topics &amp; Concepts
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === 'performance' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('performance')}
        >
          My Lecture Performance ({performance.accuracy}%)
        </button>
      </div>

      {loading ? (
        <div style={{ padding: 20, color: '#64748B', fontSize: 13.5 }}>Loading lecture question bank...</div>
      ) : activeTab === 'topics' ? (
        <div>
          <h3 style={{ margin: '0 0 8px', fontSize: 15, color: '#0F172A' }}>
            {topicMap.mainTopic || title}
          </h3>
          {(topicMap.subtopics || []).length === 0 ? (
            <p style={{ color: '#64748B', fontSize: 13.5 }}>
              Topic map for this lecture has not been extracted yet. Admins can transcribe and analyze this lecture in Admin Panel → Lecture MCQ Management.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <strong style={{ fontSize: 12.5, color: '#475569' }}>Subtopics Covered in This Lecture</strong>
                <div className={styles.topicChips}>
                  {topicMap.subtopics.map((s, i) => <span key={i} className={styles.topicChip}>{s}</span>)}
                </div>
              </div>
              {(topicMap.drugs || []).length > 0 && (
                <div>
                  <strong style={{ fontSize: 12.5, color: '#475569' }}>Drugs Discussed</strong>
                  <div className={styles.topicChips}>
                    {topicMap.drugs.map((d, i) => <span key={i} className={styles.topicChip}>{d}</span>)}
                  </div>
                </div>
              )}
              {(topicMap.highYieldFacts || []).length > 0 && (
                <div>
                  <strong style={{ fontSize: 12.5, color: '#475569' }}>High-Yield FMGE Points</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13, color: '#334155', lineHeight: 1.6 }}>
                    {topicMap.highYieldFacts.map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : activeTab === 'performance' ? (
        <div>
          <div className={styles.perfGrid}>
            <div className={styles.perfCard}>
              <div className={styles.perfVal}>{performance.attempted} / {performance.totalQuestions}</div>
              <div className={styles.perfLbl}>Questions Attempted</div>
            </div>
            <div className={styles.perfCard}>
              <div className={styles.perfVal} style={{ color: '#16A34A' }}>{performance.correct}</div>
              <div className={styles.perfLbl}>Correct Answers</div>
            </div>
            <div className={styles.perfCard}>
              <div className={styles.perfVal} style={{ color: '#DC2626' }}>{performance.incorrect}</div>
              <div className={styles.perfLbl}>Incorrect Answers</div>
            </div>
            <div className={styles.perfCard}>
              <div className={styles.perfVal}>{performance.accuracy}%</div>
              <div className={styles.perfLbl}>Accuracy</div>
            </div>
            <div className={styles.perfCard}>
              <div className={styles.perfVal}>{Math.round((performance.timeSpentSec || 0) / 60)}m</div>
              <div className={styles.perfLbl}>Time Spent</div>
            </div>
            <div className={styles.perfCard}>
              <div className={styles.perfVal} style={{ fontSize: 15 }}>{performance.revisionStatus}</div>
              <div className={styles.perfLbl}>Revision Status</div>
            </div>
          </div>

          {performance.incorrect > 0 && (
            <button type="button" className={styles.btnPrimary} onClick={handleRetryIncorrect}>
              <RotateCcw size={14} /> Retry {performance.incorrect} Incorrect Question{performance.incorrect > 1 ? 's' : ''}
            </button>
          )}
        </div>
      ) : counts.totalCount === 0 ? (
        <div style={{ padding: 20, borderRadius: 12, background: '#F8FAFC', border: '1px dashed #CBD5E1', color: '#475569', fontSize: 13.5 }}>
          No published FMGE questions are attached to this specific lecture yet. Admins can generate or import topic-verified questions for this exact lecture in <strong>Admin Panel → Lecture MCQ Management</strong>.
        </div>
      ) : (
        <div>
          <div className={styles.toolbar}>
            <div className={styles.filterRow}>
              <button
                type="button"
                className={`${styles.filterPill} ${filterMode === 'all' ? styles.filterPillActive : ''}`}
                onClick={() => { setFilterMode('all'); setCurrentIdx(0); }}
              >
                All ({allMcqs.length})
              </button>
              <button
                type="button"
                className={`${styles.filterPill} ${filterMode === 'incorrect' ? styles.filterPillActive : ''}`}
                onClick={() => { setFilterMode('incorrect'); setCurrentIdx(0); }}
              >
                Incorrect ({performance.incorrectIds?.length || 0})
              </button>
              <button
                type="button"
                className={`${styles.filterPill} ${filterMode === 'flagged' ? styles.filterPillActive : ''}`}
                onClick={() => { setFilterMode('flagged'); setCurrentIdx(0); }}
              >
                Flagged ({performance.flaggedIds?.length || 0})
              </button>
              {subtopics.length > 1 && (
                <select
                  className={styles.aiSelect}
                  value={subtopicFilter}
                  onChange={(e) => { setSubtopicFilter(e.target.value); setCurrentIdx(0); }}
                >
                  <option value="all">All Subtopics</option>
                  {subtopics.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              )}
            </div>

            <div className={styles.filterRow}>
              <button
                type="button"
                className={`${styles.filterPill} ${!examMode ? styles.filterPillActive : ''}`}
                onClick={() => { setExamMode(false); setExamSubmitted(false); }}
              >
                Practice Mode
              </button>
              <button
                type="button"
                className={`${styles.filterPill} ${examMode ? styles.filterPillActive : ''}`}
                onClick={() => { setExamMode(true); setExamSubmitted(false); }}
              >
                Exam Mode
              </button>
            </div>
          </div>

          {/* Question navigation palette */}
          <div className={styles.palette}>
            {filteredMcqs.map((q, idx) => {
              const sub = submittedMap[q.id];
              const reveal = !examMode || examSubmitted;
              const cls = [
                styles.qNumBtn,
                idx === currentIdx ? styles.qNumCurrent : '',
                reveal && sub ? (sub.isCorrect ? styles.qNumCorrect : styles.qNumWrong) : '',
              ].join(' ');
              return (
                <button key={q.id} type="button" className={cls} onClick={() => setCurrentIdx(idx)}>
                  {idx + 1}
                </button>
              );
            })}
          </div>

          {!currentMcq ? (
            <div style={{ padding: 16, color: '#64748B', fontSize: 13.5 }}>No questions match this filter.</div>
          ) : (() => {
            const sub = submittedMap[currentMcq.id];
            const reveal = Boolean(sub) && (!examMode || examSubmitted);
            const chosen = selectedMap[currentMcq.id];
            const isFlagged = (performance.flaggedIds || []).includes(currentMcq.id);

            return (
              <div className={styles.qCard}>
                <div className={styles.qMetaRow}>
                  <div className={styles.qBadges}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#1E293B' }}>
                      Question {currentIdx + 1} of {filteredMcqs.length}
                    </span>
                    <span className={currentMcq.questionType === 'verified_pyq' ? styles.countPillPyq : styles.countPillOrig}>
                      {currentMcq.questionType === 'verified_pyq'
                        ? `Verified FMGE PYQ${currentMcq.fmgeYear ? ` · ${currentMcq.fmgeYear}` : ''}`
                        : 'Original FMGE-Style'}
                    </span>
                    {currentMcq.subtopic && <span className={styles.topicChip}>{currentMcq.subtopic}</span>}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      onClick={() => handleToggleFlag(currentMcq.id)}
                      style={isFlagged ? { borderColor: '#F59E0B', background: '#FEF3C7', color: '#92400E' } : undefined}
                    >
                      <Flag size={13} /> {isFlagged ? 'Flagged' : 'Flag'}
                    </button>
                    <BookmarkButton
                      variant="icon"
                      item={{
                        content_type: 'mcq',
                        content_id: currentMcq.id,
                        title: currentMcq.question.slice(0, 120),
                        description: currentMcq.subtopic || title,
                        subject: subjectName || 'Medical',
                        topic: title,
                        target_route: `/library/watch/${encodeURIComponent(videoId)}`,
                      }}
                    />
                  </div>
                </div>

                <p className={styles.qStem}>{currentMcq.question}</p>

                <div className={styles.optionsList}>
                  {currentMcq.options.map((opt, oi) => {
                    let optClass = styles.optionBtn;
                    if (reveal) {
                      if (oi === sub.correctIndex) optClass += ` ${styles.optionCorrect}`;
                      else if (oi === chosen && !sub.isCorrect) optClass += ` ${styles.optionWrong}`;
                    } else if (chosen === oi) {
                      optClass += ` ${styles.optionSelected}`;
                    }
                    return (
                      <button
                        key={oi}
                        type="button"
                        className={optClass}
                        disabled={reveal}
                        onClick={() => setSelectedMap((prev) => ({ ...prev, [currentMcq.id]: oi }))}
                      >
                        <strong>{['A', 'B', 'C', 'D'][oi]}.</strong>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>

                <div className={styles.navActions}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      disabled={currentIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                    >
                      <ChevronLeft size={14} /> Previous
                    </button>
                    <button
                      type="button"
                      className={styles.btnSecondary}
                      disabled={currentIdx >= filteredMcqs.length - 1}
                      onClick={() => setCurrentIdx((i) => Math.min(filteredMcqs.length - 1, i + 1))}
                    >
                      Next <ChevronRight size={14} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {!reveal && (
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        disabled={chosen === undefined || submitting}
                        onClick={() => handleSubmitAnswer(currentMcq)}
                      >
                        {submitting ? 'Checking...' : 'Submit Answer'}
                      </button>
                    )}
                    {examMode && !examSubmitted && (
                      <button
                        type="button"
                        className={styles.practiceCta}
                        onClick={() => setExamSubmitted(true)}
                      >
                        Finish Exam &amp; Reveal Explanations
                      </button>
                    )}
                  </div>
                </div>

                {reveal && (
                  <>
                    <div className={sub.isCorrect ? styles.resultBannerCorrect : styles.resultBannerWrong}>
                      {sub.isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                      <span>{sub.isCorrect ? 'CORRECT ANSWER' : 'INCORRECT ANSWER'}</span>
                    </div>

                    <div className={styles.expBox}>
                      {currentMcq.explanation?.coreConcept && (
                        <div><strong>Core Concept:</strong> {currentMcq.explanation.coreConcept}</div>
                      )}
                      {currentMcq.explanation?.mechanism && (
                        <div><strong>Mechanism / Pathophysiology:</strong> {currentMcq.explanation.mechanism}</div>
                      )}
                      {currentMcq.explanation?.clinicalRelevance && (
                        <div><strong>Clinical Relevance:</strong> {currentMcq.explanation.clinicalRelevance}</div>
                      )}
                      {currentMcq.explanation?.whyOthersWrong && (
                        <div><strong>Why Other Options Are Incorrect:</strong> {currentMcq.explanation.whyOthersWrong}</div>
                      )}
                      {currentMcq.explanation?.highYieldFacts && (
                        <div><strong>High-Yield FMGE Point:</strong> {currentMcq.explanation.highYieldFacts}</div>
                      )}
                      {currentMcq.explanation?.mnemonic && (
                        <div><strong>Memory Trick:</strong> {currentMcq.explanation.mnemonic}</div>
                      )}
                      {!currentMcq.explanation?.coreConcept && currentMcq.explanation?.summary && (
                        <div><strong>Explanation:</strong> {currentMcq.explanation.summary}</div>
                      )}
                      <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                        Source: {currentMcq.source}
                        {currentMcq.transcriptRef ? ` · Lecture ref: "${currentMcq.transcriptRef}"` : ''}
                      </div>

                      <div style={{ marginTop: 6 }}>
                        <button
                          type="button"
                          className={styles.btnPrimary}
                          onClick={() => handleExplainAi(currentMcq)}
                        >
                          <Sparkles size={14} /> EXPLAIN WITH AI
                        </button>
                      </div>
                    </div>

                    {aiOpenFor === currentMcq.id && (
                      <div className={styles.aiBox}>
                        <div className={styles.aiControls}>
                          <select
                            className={styles.aiSelect}
                            value={aiLang}
                            onChange={(e) => setAiLang(e.target.value)}
                          >
                            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
                          </select>
                          <select
                            className={styles.aiSelect}
                            value={aiDepth}
                            onChange={(e) => setAiDepth(e.target.value)}
                          >
                            {DEPTHS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                          </select>
                          <button
                            type="button"
                            className={styles.btnPrimary}
                            disabled={aiLoading}
                            onClick={() => handleExplainAi(currentMcq)}
                          >
                            {aiLoading ? 'Generating...' : 'Update Explanation'}
                          </button>
                        </div>

                        {aiLoading ? (
                          <div style={{ fontSize: 13, color: '#1E3A8A' }}>Generating grounded AI explanation...</div>
                        ) : aiResponses[currentMcq.id] ? (
                          <div style={{ whiteSpace: 'pre-wrap', fontSize: 13.5, color: '#0F172A', lineHeight: 1.6 }}>
                            {aiResponses[currentMcq.id]}
                          </div>
                        ) : null}

                        <div className={styles.aiFollowRow}>
                          <input
                            type="text"
                            className={styles.aiInput}
                            placeholder="Ask a follow-up question about this MCQ or concept..."
                            value={aiFollowUp}
                            onChange={(e) => setAiFollowUp(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && aiFollowUp.trim()) handleExplainAi(currentMcq, aiFollowUp.trim());
                            }}
                          />
                          <button
                            type="button"
                            className={styles.btnPrimary}
                            disabled={!aiFollowUp.trim() || aiLoading}
                            onClick={() => handleExplainAi(currentMcq, aiFollowUp.trim())}
                          >
                            <Send size={13} /> Ask
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
}
