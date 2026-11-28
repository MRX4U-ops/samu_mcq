import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Trophy, ChevronLeft, Award, Search, Crown, Medal, TrendingUp,
  TrendingDown, Minus, Sparkles, RefreshCw, Target, CheckCircle2, X
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import Footer from '../components/Footer';
import styles from './LeaderboardPage.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

const PERIODS = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'global', label: 'Global' },
];

function Avatar({ name, url, size = 42 }) {
  const initial = (name || 'S').trim().charAt(0).toUpperCase();
  if (url) {
    return <img src={url} alt={name} className={styles.avatarImg} style={{ width: size, height: size }} />;
  }
  return (
    <div className={styles.avatarFallback} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial}
    </div>
  );
}

function RankMovement({ movementType, rankChange }) {
  if (movementType === 'new') {
    return <span className={styles.moveNew}>NEW</span>;
  }
  if (movementType === 'up' && rankChange > 0) {
    return (
      <span className={styles.moveUp}>
        <TrendingUp size={13} /> ↑ {rankChange}
      </span>
    );
  }
  if (movementType === 'down' && rankChange < 0) {
    return (
      <span className={styles.moveDown}>
        <TrendingDown size={13} /> ↓ {Math.abs(rankChange)}
      </span>
    );
  }
  return (
    <span className={styles.moveSame}>
      <Minus size={12} /> —
    </span>
  );
}

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState('daily');
  const [courseId, setCourseId] = useState('all');
  const [subjectId, setSubjectId] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [topThree, setTopThree] = useState([]);
  const [items, setItems] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [enabled, setEnabled] = useState(true);
  const [timezone, setTimezone] = useState('Asia/Tashkent');

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const loadLeaderboard = useCallback(async (pageNum = 1, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError('');

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error('Please sign in to view rankings.');

      const params = new URLSearchParams({
        period,
        courseId,
        subjectId,
        search,
        page: String(pageNum),
        limit: '25',
      });

      const res = await fetch(`${API_BASE_URL}/api/leaderboard?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load rankings');

      setTopThree(data.topThree || []);
      setItems((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
      setMyRank(data.myRank || null);
      setAvailableCourses(data.availableCourses || []);
      setAvailableSubjects(data.availableSubjects || []);
      setHasMore(Boolean(data.hasMore));
      setTotal(data.total || 0);
      setPage(data.page || 1);
      setEnabled(data.enabled !== false);
      setTimezone(data.timezone || 'Asia/Tashkent');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [period, courseId, subjectId, search]);

  useEffect(() => {
    loadLeaderboard(1, false);
  }, [loadLeaderboard]);

  // Real-time refresh when any student completes an eligible quiz or battle
  useEffect(() => {
    const socket = io(API_BASE_URL, { transports: ['websocket', 'polling'] });
    socket.on('leaderboard_updated', () => {
      loadLeaderboard(1, false);
    });
    return () => socket.disconnect();
  }, [loadLeaderboard]);

  const podiumOrder = topThree.length >= 2
    ? [topThree[1], topThree[0], topThree[2]].filter(Boolean)
    : topThree;

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.container}>
        {/* Header */}
        <div className={styles.header}>
          <div className={styles.headerTop}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={20} />
              <span>Back</span>
            </Link>
            <button
              type="button"
              className={styles.refreshBtn}
              onClick={() => loadLeaderboard(1, false)}
              disabled={loading}
            >
              <RefreshCw size={14} className={loading ? styles.spin : ''} />
              <span>Refresh</span>
            </button>
          </div>
          <div className={styles.titleRow}>
            <div>
              <h1 className={styles.title}>Global Rankings</h1>
              <p className={styles.sub}>See how you stack up against other medical students.</p>
            </div>
            <span className={styles.tzBadge}>TZ: {timezone}</span>
          </div>
        </div>

        {/* Fixed Your Rank Card (Always Visible) */}
        <section className={styles.yourRankCard}>
          <div className={styles.yourRankLeft}>
            <span className={styles.yourRankLabel}>YOUR RANK ({period.toUpperCase()})</span>
            {myRank ? (
              <div className={styles.yourRankMain}>
                <div className={styles.yourRankNum}>#{myRank.rank}</div>
                <div>
                  <div className={styles.yourRankName}>{myRank.name}</div>
                  <div className={styles.yourRankMeta}>
                    <span>{myRank.points} pts</span>
                    <span>· {myRank.accuracy}% accuracy</span>
                    <span>· {myRank.quizzesCount} quizzes</span>
                    {myRank.rank > 1 && myRank.pointsToNext > 0 && (
                      <span>· {myRank.pointsToNext} pts behind #{myRank.rank - 1}</span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className={styles.yourRankEmpty}>Complete your first quiz to enter the leaderboard.</p>
            )}
          </div>
          {myRank && (
            <div className={styles.yourRankRight}>
              <RankMovement movementType={myRank.movementType} rankChange={myRank.rankChange} />
            </div>
          )}
        </section>

        {/* Period Tabs */}
        <div className={styles.tabs}>
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`${styles.tab} ${period === p.id ? styles.activeTab : ''}`}
              onClick={() => setPeriod(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Search & Course/Subject Filters */}
        <div className={styles.filtersBar}>
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search student name or batch..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={styles.searchInput}
            />
            {search && (
              <button type="button" className={styles.clearBtn} onClick={() => setSearch('')}>
                <X size={14} />
              </button>
            )}
          </div>

          <div className={styles.selectsWrap}>
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className={styles.select}>
              <option value="all">All Courses</option>
              {availableCourses.map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>

            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={styles.select}>
              <option value="all">All Subjects</option>
              {availableSubjects.map((s) => (
                <option key={s.id} value={s.id}>{s.title}</option>
              ))}
            </select>
          </div>
        </div>

        {error && <div className={styles.errorBox}>{error}</div>}

        {!enabled ? (
          <div className={styles.emptyCard}>
            <Trophy size={44} color="#94A3B8" />
            <h3>Rankings Disabled</h3>
            <p>This ranking period is currently paused by the administrator.</p>
          </div>
        ) : loading ? (
          <div className={styles.skeletonWrap}>
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className={styles.skeletonRow} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className={styles.emptyCard}>
            <Trophy size={48} color="#94A3B8" />
            <h3>No entries yet for this period.</h3>
            <p>Be the first student to complete a quiz and claim the top position!</p>
            <Link to="/home" className={styles.startBtn}>
              Start Practicing
            </Link>
          </div>
        ) : (
          <>
            {/* Top 3 Podium */}
            {!search && topThree.length > 0 && (
              <section className={styles.podiumSection}>
                <div className={styles.sectionHead}>
                  <Award size={18} color="#D97706" />
                  <span>TOP PERFORMERS</span>
                </div>
                <div className={styles.podiumGrid}>
                  {podiumOrder.map((entry) => {
                    const isGold = entry.rank === 1;
                    const isSilver = entry.rank === 2;
                    const tierClass = isGold ? styles.podiumGold : isSilver ? styles.podiumSilver : styles.podiumBronze;
                    return (
                      <div key={entry.userId} className={`${styles.podiumCard} ${tierClass}`}>
                        <div className={styles.podiumRankBadge}>
                          {isGold ? <Crown size={16} /> : <Medal size={16} />}
                          <span>Rank #{entry.rank}</span>
                        </div>
                        <Avatar name={entry.name} url={entry.avatarUrl} size={isGold ? 68 : 56} />
                        <h3 className={styles.podiumName}>
                          {entry.name} {entry.userId === user?.id && <span className={styles.youBadge}>YOU</span>}
                        </h3>
                        {entry.course && <span className={styles.podiumCourse}>{entry.course}</span>}
                        <div className={styles.podiumPts}>{entry.points} pts</div>
                        <div className={styles.podiumStats}>
                          <span><CheckCircle2 size={12} /> {entry.accuracy}%</span>
                          <span><Target size={12} /> {entry.quizzesCount} quizzes</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Complete Ranked List */}
            <section className={styles.boardCard}>
              <div className={styles.boardHeader}>
                <Award size={18} color="#10B981" />
                <span>LEADERBOARD ({total})</span>
              </div>

              <div className={styles.tableHeader}>
                <span>Rank</span>
                <span>Student</span>
                <span>Points</span>
                <span>Quizzes</span>
                <span>Accuracy</span>
                <span>Rank Change</span>
              </div>

              <div className={styles.list}>
                {items.map((item) => {
                  const isMe = item.userId === user?.id;
                  const topClass = item.rank <= 3 ? styles[`top${item.rank}`] : '';
                  return (
                    <div key={item.userId} className={`${styles.row} ${isMe ? styles.myRow : ''}`}>
                      <div className={styles.colRank}>
                        <span className={`${styles.rankBadge} ${topClass}`}>{item.rank}</span>
                      </div>
                      <div className={styles.colStudent}>
                        <Avatar name={item.name} url={item.avatarUrl} size={36} />
                        <div className={styles.userInfo}>
                          <div className={styles.userName}>
                            {item.name} {isMe && <span className={styles.youBadge}>YOU</span>}
                          </div>
                          {item.course && <span className={styles.userCourse}>{item.course}</span>}
                        </div>
                      </div>
                      <div className={styles.colPoints}>{item.points} pts</div>
                      <div className={styles.colQuizzes}>{item.quizzesCount}</div>
                      <div className={styles.colAccuracy}>{item.accuracy}%</div>
                      <div className={styles.colChange}>
                        <RankMovement movementType={item.movementType} rankChange={item.rankChange} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasMore && (
                <div className={styles.loadMoreWrap}>
                  <button
                    type="button"
                    className={styles.loadMoreBtn}
                    onClick={() => loadLeaderboard(page + 1, true)}
                    disabled={loadingMore}
                  >
                    {loadingMore ? 'Loading...' : 'Load More'}
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
      <BottomNav />
    </div>
  );
}
