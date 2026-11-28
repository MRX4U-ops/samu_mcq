import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Sword, Users, Play, ChevronLeft, Trophy, CheckCircle, XCircle,
  Copy, Check, Share2, Trash2, LogOut, History, Plus, KeyRound,
  Clock, BookOpen, Shield, Award, Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { useBattleStore } from '../store/battleStore';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import WinnerCertificate from '../components/WinnerCertificate';
import styles from './BattlePage.module.css';

const API_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

export default function BattlePage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const name = user?.user_metadata?.full_name || profile?.name || profile?.full_name || user?.email?.split('@')[0] || 'Student';
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url || '';
  const groupNo = user?.user_metadata?.hemis_id || profile?.hemis_id || '';

  const {
    status, roomCode, roomMeta, participants, createRoom, joinRoom,
    setReady, startGame, kickParticipant, leaveRoom, closeRoom,
    submitAnswer, activeQuestion, currentIndex, timeLeft, isHost,
    selectedOptionIndex, isAnswerLocked, revealedResult, playerAnswersCount,
    leaderboard, winnerCertificate, resetBattle, disconnect, error
  } = useBattleStore();

  // Top-level home mode: 'home' | 'create' | 'join' | 'history'
  const [mode, setMode] = useState(() => (searchParams.get('code') ? 'join' : 'home'));
  const [joinCode, setJoinCode] = useState(() => (searchParams.get('code') || '').toUpperCase());
  const [joining, setJoining] = useState(false);

  // Battle config from admin
  const [battleConfig, setBattleConfig] = useState({
    enabled: true,
    maxParticipants: 20,
    maxQuestions: 50,
    allowedQuestionTypes: ['test_question', 'situational_task'],
    allowedTimers: [10, 15, 20, 30],
  });

  // Host 6-Step Wizard State
  const [step, setStep] = useState(1);
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [supportedTypes, setSupportedTypes] = useState([]);

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedTopicIds, setSelectedTopicIds] = useState([]);
  const [isMasterTopic, setIsMasterTopic] = useState(false);
  const [questionType, setQuestionType] = useState('test_question');
  const [maxAvailableQuestions, setMaxAvailableQuestions] = useState(30);
  const [questionCount, setQuestionCount] = useState(10);
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [timePerQuestion, setTimePerQuestion] = useState(20);
  const [battleName, setBattleName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [wizardError, setWizardError] = useState('');

  // Lobby helpers
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  // History
  const [historyList, setHistoryList] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    return () => disconnect();
  }, [disconnect]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/battle/config`);
        if (res.ok) {
          const cfg = await res.json();
          setBattleConfig(cfg);
        }
      } catch {}
    })();
  }, []);

  // Load Courses for Step 1
  useEffect(() => {
    if (mode !== 'create') return;
    (async () => {
      const { data } = await supabase.from('courses').select('id, title').order('title');
      setCourses(data || []);
    })();
  }, [mode]);

  // Load Subjects when Course changes
  useEffect(() => {
    if (!selectedCourse?.id) {
      setSubjects([]);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from('subjects')
        .select('id, title')
        .eq('course_id', selectedCourse.id)
        .not('title', 'ilike', '[BIN]%')
        .order('title');
      setSubjects(data || []);
    })();
  }, [selectedCourse?.id]);

  // Load Topics when Subject changes
  useEffect(() => {
    if (!selectedSubject?.id) {
      setTopics([]);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from('topics')
        .select('id, title')
        .eq('subject_id', selectedSubject.id)
        .not('title', 'ilike', '[BIN]%')
        .order('created_at', { ascending: true });
      setTopics(data || []);
    })();
  }, [selectedSubject?.id]);

  // Load supported Question Types when topics change (Step 4)
  const loadSupportedTypes = useCallback(async () => {
    if (!selectedSubject?.id) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const tParam = isMasterTopic ? `master-${selectedSubject.id}` : selectedTopicIds.join(',');
      const res = await fetch(
        `${API_URL}/api/battle/question-types?subjectId=${selectedSubject.id}&topicIds=${encodeURIComponent(tParam)}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (res.ok) {
        const data = await res.json();
        const types = data.supportedTypes || [];
        setSupportedTypes(types);
        if (types.length > 0) {
          setQuestionType(types[0].key);
          setMaxAvailableQuestions(types[0].count);
          setQuestionCount((prev) => Math.min(prev, types[0].count, battleConfig.maxQuestions || 50) || Math.min(10, types[0].count));
        }
      }
    } catch {}
  }, [selectedSubject?.id, isMasterTopic, selectedTopicIds, battleConfig.maxQuestions]);

  useEffect(() => {
    if (step === 4) loadSupportedTypes();
  }, [step, loadSupportedTypes]);

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(`${API_URL}/api/battle/history`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data.history || []);
      }
    } catch {}
    setLoadingHistory(false);
  };

  const toggleTopic = (tid) => {
    setIsMasterTopic(false);
    setSelectedTopicIds((prev) =>
      prev.includes(tid) ? prev.filter((x) => x !== tid) : [...prev, tid]
    );
  };

  const handleGenerateBattle = async () => {
    setWizardError('');
    setIsCreating(true);
    const res = await createRoom(
      {
        courseId: selectedCourse?.id,
        courseTitle: selectedCourse?.title,
        subjectId: selectedSubject?.id,
        subjectTitle: selectedSubject?.title,
        topicIds: isMasterTopic ? [`master-${selectedSubject?.id}`] : selectedTopicIds,
        questionType,
        questionCount,
        maxPlayers,
        timePerQuestion,
        battleName: battleName.trim(),
      },
      user.id,
      name,
      avatarUrl,
      groupNo
    );
    setIsCreating(false);
    if (!res.ok) setWizardError(res.error || 'Failed to create battle room.');
  };

  const handleJoinSubmit = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    await joinRoom(joinCode.trim().toUpperCase(), user.id, name, avatarUrl, groupNo);
    setJoining(false);
  };

  const handleCopyCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleShareInvite = async () => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}#/battle?code=${roomCode}`;
    const text = `Join my SSMU MCQs Quiz Battle!\nBattle: ${roomMeta?.battleName || 'Medical Quiz'}\nCode: ${roomCode}\nLink: ${inviteUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `SSMU Battle: ${roomCode}`, text });
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(text);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  // ── 1. LIVE QUESTION SCREEN ──
  if (status === 'live' && activeQuestion) {
    const isAnswered = isAnswerLocked || selectedOptionIndex !== null;
    const isRevealed = revealedResult !== null;
    const myEntry = participants.find((p) => p.userId === user?.id);

    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.container}>
          <div className={styles.liveTopBar}>
            <div className={styles.liveMeta}>
              <span className={styles.qBadge}>Question {currentIndex + 1} / {activeQuestion.totalQuestions}</span>
              <span className={styles.scoreBadge}>Score: {myEntry?.score || 0}</span>
              <span className={styles.answeredBadge}>
                Answered: {playerAnswersCount}/{participants.length}
              </span>
            </div>
            <div className={`${styles.timerPill} ${timeLeft <= 5 ? styles.timerDanger : ''}`}>
              <Clock size={16} />
              <span>{timeLeft}s</span>
            </div>
          </div>

          <div className={styles.questionCard}>
            <h2 className={styles.questionText}>{activeQuestion.question}</h2>
            {activeQuestion.imageUrl && (
              <img src={activeQuestion.imageUrl} alt="Question" className={styles.questionImg} />
            )}

            <div className={styles.optionsList}>
              {activeQuestion.options.map((opt, idx) => {
                let optStyle = styles.option;
                if (isRevealed) {
                  if (idx === revealedResult.correctIndex) optStyle += ` ${styles.optionCorrect}`;
                  else if (idx === selectedOptionIndex) optStyle += ` ${styles.optionWrong}`;
                  else optStyle += ` ${styles.optionDimmed}`;
                } else if (idx === selectedOptionIndex) {
                  optStyle += ` ${styles.optionSelected}`;
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    className={optStyle}
                    onClick={() => submitAnswer(idx)}
                    disabled={isAnswered || isRevealed || timeLeft <= 0}
                  >
                    <span className={styles.optLetter}>{String.fromCharCode(65 + idx)}</span>
                    <span className={styles.optText}>{opt}</span>
                    {isRevealed && idx === revealedResult.correctIndex && <CheckCircle size={20} color="#10B981" />}
                    {isRevealed && idx === selectedOptionIndex && idx !== revealedResult.correctIndex && <XCircle size={20} color="#EF4444" />}
                  </button>
                );
              })}
            </div>

            {isAnswered && !isRevealed && (
              <div className={styles.lockedBanner}>
                Answer locked! Waiting for timer or other participants...
              </div>
            )}

            {isRevealed && (
              <div className={styles.explanationBox}>
                <strong>Explanation:</strong>{' '}
                {revealedResult.explanation || 'Correct option highlighted above.'}
              </div>
            )}
          </div>

          {leaderboard.length > 0 && (
            <div className={styles.liveLeaderboard}>
              <div className={styles.subHeading}>Live Standings</div>
              {leaderboard.slice(0, 5).map((p) => (
                <div key={p.userId} className={styles.lbMiniRow}>
                  <span>#{p.rank} {p.name}</span>
                  <strong>{p.score} pts ({p.accuracy}%)</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── 2. FINAL RESULTS & WINNER CERTIFICATE ──
  if (status === 'ended') {
    const winner = leaderboard[0];
    const isMeWinner = winner?.userId === user?.id;

    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.container}>
          <div className={styles.resultHeader}>
            <div className={styles.orangeIconLg}><Trophy size={38} color="#FFFFFF" /></div>
            <h1 className={styles.resultTitle}>Battle Completed!</h1>
            {winner && (
              <p className={styles.resultSub}>
                Winner: <strong>{winner.name}</strong> with <strong>{winner.score} pts</strong> ({winner.accuracy}% accuracy)
              </p>
            )}
            {roomMeta && (
              <div className={styles.metaPills}>
                <span>{roomMeta.subjectTitle}</span>
                <span>{roomMeta.topicsSummary}</span>
                <span>Code: {roomMeta.code}</span>
              </div>
            )}
          </div>

          {winnerCertificate && (
            <div style={{ marginBottom: 22 }}>
              {isMeWinner && (
                <div className={styles.certSavedBanner}>
                  <Award size={16} /> Congratulations! Your Rank #1 Winner Certificate has been saved to your Profile → Certificates tab.
                </div>
              )}
              <WinnerCertificate certificate={winnerCertificate} />
            </div>
          )}

          <div className={styles.card}>
            <div className={styles.cardTitle}>Final Rankings</div>
            <div className={styles.rankingTable}>
              {leaderboard.map((p) => (
                <div
                  key={p.userId}
                  className={`${styles.lbRow} ${p.rank === 1 ? styles.lbRowWinner : ''} ${p.userId === user?.id ? styles.lbRowMe : ''}`}
                >
                  <div className={styles.lbRank}>#{p.rank}</div>
                  <div className={styles.lbInfo}>
                    <div className={styles.lbName}>
                      {p.name} {p.groupNo ? <span className={styles.groupTag}>Grp {p.groupNo}</span> : null}
                    </div>
                    <div className={styles.lbStats}>
                      {p.correctAnswers} correct · {p.wrongAnswers} wrong · {p.accuracy}% accuracy · {(p.totalTimeMs / 1000).toFixed(1)}s
                    </div>
                  </div>
                  <div className={styles.lbScore}>{p.score} pts</div>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.resultActions}>
            <button
              type="button"
              className={styles.primaryBtn}
              onClick={() => { resetBattle(); setMode('create'); setStep(1); }}
            >
              <Plus size={16} /> Create New Battle
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => { resetBattle(); setMode('history'); loadHistory(); }}
            >
              <History size={16} /> Battle History
            </button>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={() => { resetBattle(); navigate('/home'); }}
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── 3. MULTIPLAYER WAITING LOBBY ──
  if (status === 'lobby' && roomCode) {
    const me = participants.find((p) => p.userId === user?.id);

    return (
      <div className={styles.page}>
        <Navbar />
        <div className={styles.container}>
          <div className={styles.lobbyBanner}>
            <div className={styles.lobbyTop}>
              <div>
                <div className={styles.lobbyLabel}>PRIVATE CODE-BASED BATTLE ROOM</div>
                <h1 className={styles.lobbyTitle}>{roomMeta?.battleName || 'SSMU Quiz Battle'}</h1>
                <div className={styles.lobbySpecs}>
                  <span>{roomMeta?.courseTitle}</span>
                  <span>•</span>
                  <span>{roomMeta?.subjectTitle}</span>
                  <span>•</span>
                  <span>{roomMeta?.topicsSummary}</span>
                </div>
                <div className={styles.lobbySpecs}>
                  <span>{roomMeta?.questionType === 'situational_task' ? 'Clinical/Situational MCQ' : 'Single Correct MCQ'}</span>
                  <span>•</span>
                  <span>{roomMeta?.questionCount} Questions</span>
                  <span>•</span>
                  <span>{roomMeta?.timePerQuestion}s / question</span>
                </div>
              </div>

              <div className={styles.codeCard}>
                <div className={styles.codeLabel}>BATTLE CODE</div>
                <div className={styles.codeValue}>{roomCode}</div>
                <div className={styles.codeActions}>
                  <button type="button" className={styles.codeBtn} onClick={handleCopyCode}>
                    {copiedCode ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy Code</>}
                  </button>
                  <button type="button" className={styles.codeBtn} onClick={handleShareInvite}>
                    {copiedInvite ? <><Check size={13} /> Shared</> : <><Share2 size={13} /> Share</>}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {error && <div className={styles.errorBox}>{error}</div>}

          <div className={styles.card}>
            <div className={styles.cardHeaderRow}>
              <div className={styles.cardTitle}>
                <Users size={18} color="#F97316" />
                <span>Participants ({participants.length}/{roomMeta?.maxPlayers || 10})</span>
              </div>
              {isHost ? (
                <span className={styles.hostPill}>You are Host</span>
              ) : (
                <button
                  type="button"
                  className={me?.ready ? styles.readyBtnActive : styles.readyBtn}
                  onClick={() => setReady(!me?.ready)}
                >
                  {me?.ready ? '✓ Ready' : 'Mark Ready'}
                </button>
              )}
            </div>

            <div className={styles.participantList}>
              {participants.map((p) => (
                <div key={p.userId} className={styles.participantRow}>
                  <div className={styles.participantLeft}>
                    <div className={styles.pAvatar}>
                      {p.avatarUrl ? <img src={p.avatarUrl} alt={p.name} /> : p.name?.[0]?.toUpperCase()}
                    </div>
                    <div>
                      <div className={styles.pName}>
                        {p.name}
                        {p.isHost && <span className={styles.hostTag}>Host</span>}
                        {!p.isHost && <span className={styles.joinedTag}>Joined</span>}
                      </div>
                      {p.groupNo && <div className={styles.pGroup}>HEMIS/Group: {p.groupNo}</div>}
                    </div>
                  </div>
                  <div className={styles.participantRight}>
                    <span className={p.ready ? styles.readyBadge : styles.waitBadge}>
                      {p.ready ? 'Ready' : 'Waiting'}
                    </span>
                    {isHost && !p.isHost && (
                      <button
                        type="button"
                        className={styles.kickBtn}
                        onClick={() => kickParticipant(p.userId)}
                        title="Remove participant"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className={styles.lobbyFooter}>
              {isHost ? (
                <>
                  <button type="button" className={styles.dangerBtn} onClick={closeRoom}>
                    Close Room
                  </button>
                  <button
                    type="button"
                    className={styles.startBtn}
                    onClick={startGame}
                    disabled={participants.length < 1}
                  >
                    <Play size={16} /> Start Battle ({participants.length} Joined)
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className={styles.secondaryBtn} onClick={leaveRoom}>
                    <LogOut size={15} /> Leave Room
                  </button>
                  <div className={styles.waitNote}>Waiting for host to start the battle...</div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── 4. BATTLE HOME / CREATE WIZARD / JOIN / HISTORY ──
  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.topNavRow}>
          <Link to="/home" className={styles.backBtn}>
            <ChevronLeft size={18} /> Back to Dashboard
          </Link>
          <button
            type="button"
            className={styles.historyNavBtn}
            onClick={() => { setMode('history'); loadHistory(); }}
          >
            <History size={15} /> Battle History
          </button>
        </div>

        <div className={styles.heroHeader}>
          <div className={styles.orangeIconLg}>
            <Sword size={34} color="#FFFFFF" />
          </div>
          <div>
            <h1 className={styles.heroTitle}>Multiplayer Quiz Battle</h1>
            <p className={styles.heroSub}>
              Host a private code-based battle or join friends with a battle code — everyone gets the exact same questions & timer.
            </p>
          </div>
        </div>

        {!battleConfig.enabled && (
          <div className={styles.errorBox}>
            Multiplayer Quiz Battles are currently disabled by the administrator.
          </div>
        )}

        {error && <div className={styles.errorBox}>{error}</div>}
        {wizardError && <div className={styles.errorBox}>{wizardError}</div>}

        {mode === 'home' && (
          <div className={styles.homeGrid}>
            <div className={styles.homeActionCard} onClick={() => { setMode('create'); setStep(1); }}>
              <div className={styles.orangeIconMd}><Plus size={26} color="#FFFFFF" /></div>
              <h2>CREATE BATTLE</h2>
              <p>Configure course, subject, topics, question count & timer, and generate a unique joining code.</p>
              <span className={styles.cardCta}>Start Host Setup →</span>
            </div>

            <div className={styles.homeActionCard} onClick={() => setMode('join')}>
              <div className={styles.blueIconMd}><KeyRound size={26} color="#FFFFFF" /></div>
              <h2>JOIN BATTLE</h2>
              <p>Enter a host's battle code to enter the live waiting lobby and compete in real time.</p>
              <span className={styles.cardCtaBlue}>Enter Battle Code →</span>
            </div>
          </div>
        )}

        {mode === 'join' && (
          <div className={styles.card}>
            <div className={styles.cardHeaderRow}>
              <div className={styles.cardTitle}><KeyRound size={18} color="#0284C7" /> Join Battle by Code</div>
              <button type="button" className={styles.linkBtn} onClick={() => setMode('home')}>← Back</button>
            </div>
            <form onSubmit={handleJoinSubmit} className={styles.joinForm}>
              <label className={styles.fieldLabel}>Enter 6-Character Battle Code</label>
              <input
                type="text"
                maxLength={8}
                className={styles.codeInput}
                placeholder="e.g. MED482"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              />
              <button type="submit" className={styles.primaryBtn} disabled={joining || joinCode.trim().length < 4}>
                {joining ? 'Joining Room...' : 'Join Waiting Lobby'}
              </button>
            </form>
          </div>
        )}

        {mode === 'create' && (
          <div className={styles.card}>
            <div className={styles.cardHeaderRow}>
              <div className={styles.cardTitle}>
                <Sparkles size={18} color="#F97316" /> Create Battle — Step {step} of 5
              </div>
              <button type="button" className={styles.linkBtn} onClick={() => setMode('home')}>Cancel</button>
            </div>

            <div className={styles.stepBar}>
              {[1, 2, 3, 4, 5].map((s) => (
                <div key={s} className={`${styles.stepDot} ${step >= s ? styles.stepDotActive : ''}`}>{s}</div>
              ))}
            </div>

            {step === 1 && (
              <div className={styles.stepBody}>
                <label className={styles.fieldLabel}>Step 1: Select Course</label>
                <div className={styles.selectGrid}>
                  {courses.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`${styles.choiceBtn} ${selectedCourse?.id === c.id ? styles.choiceBtnActive : ''}`}
                      onClick={() => {
                        setSelectedCourse(c);
                        setSelectedSubject(null);
                        setSelectedTopicIds([]);
                        setStep(2);
                      }}
                    >
                      {c.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className={styles.stepBody}>
                <label className={styles.fieldLabel}>Step 2: Select Subject ({selectedCourse?.title})</label>
                <div className={styles.selectGrid}>
                  {subjects.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`${styles.choiceBtn} ${selectedSubject?.id === s.id ? styles.choiceBtnActive : ''}`}
                      onClick={() => {
                        setSelectedSubject(s);
                        setSelectedTopicIds([]);
                        setIsMasterTopic(false);
                        setStep(3);
                      }}
                    >
                      {s.title}
                    </button>
                  ))}
                </div>
                <div className={styles.stepNav}>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setStep(1)}>← Previous</button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className={styles.stepBody}>
                <label className={styles.fieldLabel}>Step 3: Select Topic(s) or Master Topic ({selectedSubject?.title})</label>
                <button
                  type="button"
                  className={`${styles.masterBtn} ${isMasterTopic ? styles.masterBtnActive : ''}`}
                  onClick={() => {
                    setIsMasterTopic(!isMasterTopic);
                    setSelectedTopicIds([]);
                  }}
                >
                  <BookOpen size={16} /> Master Topic (Entire Subject — All {topics.length} Topics)
                </button>
                <div className={styles.topicGrid}>
                  {topics.map((t) => {
                    const checked = selectedTopicIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`${styles.topicChip} ${checked ? styles.topicChipActive : ''}`}
                        onClick={() => toggleTopic(t.id)}
                      >
                        {checked ? '✓ ' : ''}{t.title}
                      </button>
                    );
                  })}
                </div>
                <div className={styles.stepNav}>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setStep(2)}>← Previous</button>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={!isMasterTopic && selectedTopicIds.length === 0}
                    onClick={() => setStep(4)}
                  >
                    Next: Question Type →
                  </button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className={styles.stepBody}>
                <label className={styles.fieldLabel}>Step 4: Select Supported Question Type</label>
                {supportedTypes.length === 0 ? (
                  <div className={styles.errorBox}>No questions available for the selected topics. Please pick another topic.</div>
                ) : (
                  <div className={styles.selectGrid}>
                    {supportedTypes.map((qt) => (
                      <button
                        key={qt.key}
                        type="button"
                        className={`${styles.choiceBtn} ${questionType === qt.key ? styles.choiceBtnActive : ''}`}
                        onClick={() => {
                          setQuestionType(qt.key);
                          setMaxAvailableQuestions(qt.count);
                          setQuestionCount(Math.min(10, qt.count, battleConfig.maxQuestions || 50));
                        }}
                      >
                        <strong>{qt.label}</strong>
                        <span style={{ fontSize: 12, opacity: 0.75 }}>{qt.count} questions available</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className={styles.stepNav}>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setStep(3)}>← Previous</button>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={supportedTypes.length === 0}
                    onClick={() => setStep(5)}
                  >
                    Next: Configure Battle →
                  </button>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className={styles.stepBody}>
                <label className={styles.fieldLabel}>Step 5: Configure Battle & Generate Code</label>
                <div className={styles.configGrid}>
                  <div>
                    <label className={styles.subLabel}>Battle Name (Optional)</label>
                    <input
                      type="text"
                      className={styles.textInput}
                      placeholder="e.g. Physiology Sprint"
                      value={battleName}
                      onChange={(e) => setBattleName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={styles.subLabel}>
                      Number of Questions (Max {Math.min(maxAvailableQuestions, battleConfig.maxQuestions || 50)})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.min(maxAvailableQuestions, battleConfig.maxQuestions || 50)}
                      className={styles.textInput}
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className={styles.subLabel}>Max Participants (2 – {battleConfig.maxParticipants || 20})</label>
                    <input
                      type="number"
                      min={2}
                      max={battleConfig.maxParticipants || 20}
                      className={styles.textInput}
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className={styles.subLabel}>Time Per Question</label>
                    <select
                      className={styles.textInput}
                      value={timePerQuestion}
                      onChange={(e) => setTimePerQuestion(Number(e.target.value))}
                    >
                      {[10, 15, 20, 30].map((sec) => (
                        <option key={sec} value={sec}>{sec} seconds</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className={styles.visibilityNote}>
                  <Shield size={14} /> Visibility: <strong>Private Code-Based Room</strong> (only invited students with your code can join)
                </div>
                <div className={styles.stepNav}>
                  <button type="button" className={styles.secondaryBtn} onClick={() => setStep(4)}>← Previous</button>
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    disabled={isCreating || !battleConfig.enabled}
                    onClick={handleGenerateBattle}
                  >
                    {isCreating ? 'Generating Battle...' : 'Generate Battle Code →'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {mode === 'history' && (
          <div className={styles.card}>
            <div className={styles.cardHeaderRow}>
              <div className={styles.cardTitle}><History size={18} color="#F97316" /> Your Battle History</div>
              <button type="button" className={styles.linkBtn} onClick={() => setMode('home')}>← Back</button>
            </div>
            {loadingHistory ? (
              <div className={styles.emptyText}>Loading battle history...</div>
            ) : historyList.length === 0 ? (
              <div className={styles.emptyText}>No completed battles yet. Host or join a battle to see your results here!</div>
            ) : (
              <div className={styles.historyList}>
                {historyList.map((h) => (
                  <div key={`${h.roomCode}_${h.endedAt}`} className={styles.historyItem}>
                    <div>
                      <div className={styles.historyTitle}>
                        {h.battleName || h.subjectTitle} <span className={styles.codeTag}>{h.roomCode}</span>
                      </div>
                      <div className={styles.historyMeta}>
                        {h.subjectTitle} · {h.topicsSummary} · {h.correctAnswers}/{h.totalQuestions} correct ({h.accuracy}%)
                      </div>
                    </div>
                    <div className={styles.historyRight}>
                      <span className={h.rank === 1 ? styles.rankOneBadge : styles.rankBadge}>
                        Rank #{h.rank}/{h.totalParticipants}
                      </span>
                      <strong>{h.score} pts</strong>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}
