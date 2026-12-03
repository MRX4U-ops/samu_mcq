const crypto = require('crypto');
const axios = require('axios');
const { supabaseAdmin } = require('../config/supabase');

const STATE_BUCKET = 'system-state';
const SETTINGS_FILE = 'leaderboard/settings.json';
const EVENTS_FILE = 'leaderboard/events.json';
const SNAPSHOTS_FILE = 'leaderboard/snapshots.json';
const AUDIT_FILE = 'leaderboard/audit_logs.json';

const VALID_PERIODS = ['daily', 'weekly', 'monthly', 'global'];
const VALID_ACTIVITY_TYPES = ['practice_quiz', 'subject_test', 'topic_test', 'timed_exam', 'battle'];

const DEFAULT_SETTINGS = {
  enabled: true,
  periodsEnabled: { daily: true, weekly: true, monthly: true, global: true },
  timezone: 'Asia/Tashkent',
  pointsPerCorrect: 10,
  pointsPerIncorrect: 0,
  pointsPerUnanswered: 0,
  eligibleActivityTypes: {
    practice_quiz: true,
    subject_test: true,
    topic_test: true,
    timed_exam: true,
    battle: true,
  },
  battlePointsEnabled: true,
  battleConversionRate: 0.1,
  allowRepeatAttempts: false,
  courseWiseEnabled: true,
  subjectWiseEnabled: true,
  tieBreakOrder: ['accuracy', 'correctCount', 'avgResponseTime', 'earliestAchievement'],
  periodResetOverrides: { daily: null, weekly: null, monthly: null },
  updatedAt: null,
  updatedBy: null,
};

let ioRef = null;
const boardCache = new Map();
const CACHE_TTL_MS = 15 * 1000;

function init(io) {
  ioRef = io;
}

function invalidateCache() {
  boardCache.clear();
}

let bucketReady = null;
async function ensureBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      try {
        const { data: existing } = await supabaseAdmin.storage.listBuckets();
        const names = new Set((existing || []).map((b) => b.name));
        if (!names.has(STATE_BUCKET)) {
          await supabaseAdmin.storage.createBucket(STATE_BUCKET, {
            public: false,
            fileSizeLimit: 8 * 1024 * 1024,
          });
        }
      } catch (e) {
        console.warn('[leaderboardService] ensureBucket:', e.message);
      }
    })();
  }
  return bucketReady;
}

async function readJson(path, fallback) {
  await ensureBucket();
  try {
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from(STATE_BUCKET)
      .createSignedUrl(path, 30);
    if (!signErr && signed?.signedUrl) {
      const sep = signed.signedUrl.includes('?') ? '&' : '?';
      const resp = await axios.get(`${signed.signedUrl}${sep}_cb=${Date.now()}`, {
        timeout: 8000,
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (resp.data !== undefined && resp.data !== null) return resp.data;
    }
    const { data, error } = await supabaseAdmin.storage.from(STATE_BUCKET).download(path);
    if (error || !data) return fallback;
    return JSON.parse(await data.text());
  } catch {
    return fallback;
  }
}

async function writeJson(path, value) {
  await ensureBucket();
  const payload = Buffer.from(JSON.stringify(value), 'utf8');
  const { error } = await supabaseAdmin.storage
    .from(STATE_BUCKET)
    .upload(path, payload, {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) throw new Error(`Storage write failed (${path}): ${error.message}`);
}

// ── Timezone-aware Period Keys ──
function getTzDateParts(dateInput, timeZone = 'Asia/Tashkent') {
  const d = new Date(dateInput || Date.now());
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
    });
    const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
    const year = Number(parts.year);
    const month = Number(parts.month);
    const day = Number(parts.day);
    return {
      year,
      month,
      day,
      dayKey: `${parts.year}-${parts.month}-${parts.day}`,
      monthKey: `${parts.year}-${parts.month}`,
      weekday: parts.weekday,
    };
  } catch {
    const iso = d.toISOString();
    return {
      year: d.getUTCFullYear(),
      month: d.getUTCMonth() + 1,
      day: d.getUTCDate(),
      dayKey: iso.slice(0, 10),
      monthKey: iso.slice(0, 7),
      weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()],
    };
  }
}

function getMondayKey(dateInput, timeZone = 'Asia/Tashkent') {
  const { year, month, day, weekday } = getTzDateParts(dateInput, timeZone);
  const map = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  const offset = map[weekday] ?? 0;
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() - offset);
  return utc.toISOString().slice(0, 10);
}

function getPreviousPeriodKey(period, timeZone = 'Asia/Tashkent') {
  const now = new Date();
  if (period === 'daily') {
    const prev = new Date(now.getTime() - 24 * 3600 * 1000);
    return `daily:${getTzDateParts(prev, timeZone).dayKey}`;
  }
  if (period === 'weekly') {
    const prev = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
    return `weekly:${getMondayKey(prev, timeZone)}`;
  }
  if (period === 'monthly') {
    const { year, month } = getTzDateParts(now, timeZone);
    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;
    return `monthly:${prevYear}-${String(prevMonth).padStart(2, '0')}`;
  }
  return 'global:prev';
}

function getCurrentPeriodKey(period, timeZone = 'Asia/Tashkent') {
  const now = new Date();
  if (period === 'daily') return `daily:${getTzDateParts(now, timeZone).dayKey}`;
  if (period === 'weekly') return `weekly:${getMondayKey(now, timeZone)}`;
  if (period === 'monthly') return `monthly:${getTzDateParts(now, timeZone).monthKey}`;
  return 'global:all';
}

function isEventInPeriod(ev, period, settings) {
  if (ev.status !== 'valid') return false;
  if (period === 'global') return true;

  const tz = settings.timezone || 'Asia/Tashkent';
  const overrideTs = settings.periodResetOverrides?.[period];
  if (overrideTs && new Date(ev.completedAt).getTime() < new Date(overrideTs).getTime()) {
    return false;
  }

  const now = new Date();
  if (period === 'daily') {
    return getTzDateParts(ev.completedAt, tz).dayKey === getTzDateParts(now, tz).dayKey;
  }
  if (period === 'weekly') {
    return getMondayKey(ev.completedAt, tz) === getMondayKey(now, tz);
  }
  if (period === 'monthly') {
    return getTzDateParts(ev.completedAt, tz).monthKey === getTzDateParts(now, tz).monthKey;
  }
  return false;
}

async function getSettings() {
  const stored = await readJson(SETTINGS_FILE, null);
  return {
    ...DEFAULT_SETTINGS,
    ...(stored || {}),
    periodsEnabled: { ...DEFAULT_SETTINGS.periodsEnabled, ...(stored?.periodsEnabled || {}) },
    eligibleActivityTypes: { ...DEFAULT_SETTINGS.eligibleActivityTypes, ...(stored?.eligibleActivityTypes || {}) },
    periodResetOverrides: { ...DEFAULT_SETTINGS.periodResetOverrides, ...(stored?.periodResetOverrides || {}) },
  };
}

async function appendAuditLog(adminUser, action, details = '') {
  const logs = await readJson(AUDIT_FILE, []);
  logs.unshift({
    id: `lbaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    adminId: adminUser?.id || 'system',
    adminEmail: adminUser?.email || 'system',
    action,
    details,
    createdAt: new Date().toISOString(),
  });
  await writeJson(AUDIT_FILE, logs.slice(0, 500));
}

async function updateSettings(patch, adminUser) {
  const current = await getSettings();
  const next = {
    ...current,
    ...(patch.enabled !== undefined ? { enabled: Boolean(patch.enabled) } : {}),
    ...(patch.periodsEnabled ? { periodsEnabled: { ...current.periodsEnabled, ...patch.periodsEnabled } } : {}),
    ...(patch.timezone ? { timezone: String(patch.timezone).trim() } : {}),
    ...(patch.pointsPerCorrect !== undefined ? { pointsPerCorrect: Math.max(0, Number(patch.pointsPerCorrect) || 0) } : {}),
    ...(patch.pointsPerIncorrect !== undefined ? { pointsPerIncorrect: Number(patch.pointsPerIncorrect) || 0 } : {}),
    ...(patch.pointsPerUnanswered !== undefined ? { pointsPerUnanswered: Number(patch.pointsPerUnanswered) || 0 } : {}),
    ...(patch.eligibleActivityTypes ? { eligibleActivityTypes: { ...current.eligibleActivityTypes, ...patch.eligibleActivityTypes } } : {}),
    ...(patch.battlePointsEnabled !== undefined ? { battlePointsEnabled: Boolean(patch.battlePointsEnabled) } : {}),
    ...(patch.battleConversionRate !== undefined ? { battleConversionRate: Math.max(0.01, Math.min(5, Number(patch.battleConversionRate) || 0.1)) } : {}),
    ...(patch.allowRepeatAttempts !== undefined ? { allowRepeatAttempts: Boolean(patch.allowRepeatAttempts) } : {}),
    ...(patch.courseWiseEnabled !== undefined ? { courseWiseEnabled: Boolean(patch.courseWiseEnabled) } : {}),
    ...(patch.subjectWiseEnabled !== undefined ? { subjectWiseEnabled: Boolean(patch.subjectWiseEnabled) } : {}),
    ...(Array.isArray(patch.tieBreakOrder) ? { tieBreakOrder: patch.tieBreakOrder } : {}),
    updatedAt: new Date().toISOString(),
    updatedBy: adminUser?.email || 'admin',
  };
  await writeJson(SETTINGS_FILE, next);
  await appendAuditLog(adminUser, 'SETTINGS_UPDATED', JSON.stringify(patch));
  invalidateCache();
  return next;
}

function calculatePoints(payload, settings) {
  const correct = Math.max(0, parseInt(payload.correctCount, 10) || 0);
  const incorrect = Math.max(0, parseInt(payload.incorrectCount, 10) || 0);
  const unanswered = Math.max(0, parseInt(payload.unansweredCount, 10) || 0);

  if (payload.activityType === 'battle') {
    if (!settings.battlePointsEnabled) return 0;
    const rawBattleScore = Math.max(0, Number(payload.rawBattleScore) || 0);
    // Normalized battle points: cap at fair equivalent so battles don't dwarf quizzes
    const converted = Math.round(rawBattleScore * (settings.battleConversionRate ?? 0.1));
    const maxFair = (correct * (settings.pointsPerCorrect ?? 10)) + Math.round(correct * 2);
    return Math.min(converted, Math.max(correct * (settings.pointsPerCorrect ?? 10), maxFair));
  }

  const pts =
    correct * (settings.pointsPerCorrect ?? 10) +
    incorrect * (settings.pointsPerIncorrect ?? 0) +
    unanswered * (settings.pointsPerUnanswered ?? 0);
  return Math.max(0, Math.round(pts));
}

async function recordScoreEvent(payload = {}) {
  const settings = await getSettings();
  if (!settings.enabled) return { recorded: false, reason: 'Leaderboard disabled' };

  const userId = String(payload.userId || '').trim();
  const activityType = VALID_ACTIVITY_TYPES.includes(payload.activityType) ? payload.activityType : 'practice_quiz';
  const totalQuestions = Math.max(0, parseInt(payload.totalQuestions, 10) || 0);
  const correctCount = Math.max(0, parseInt(payload.correctCount, 10) || 0);
  const incorrectCount = Math.max(0, parseInt(payload.incorrectCount, 10) || 0);
  const unansweredCount = Math.max(0, parseInt(payload.unansweredCount, 10) || Math.max(0, totalQuestions - correctCount - incorrectCount));

  // Reject incomplete or invalid attempts
  if (!userId || totalQuestions <= 0 || correctCount > totalQuestions) {
    return { recorded: false, reason: 'Incomplete or invalid quiz attempt' };
  }
  if (!payload.completed) {
    return { recorded: false, reason: 'Attempt not completed' };
  }
  if (!settings.eligibleActivityTypes?.[activityType]) {
    return { recorded: false, reason: `Activity type ${activityType} is not eligible` };
  }

  const sourceActivityId = String(payload.sourceActivityId || '').trim();
  if (!sourceActivityId) {
    return { recorded: false, reason: 'Missing sourceActivityId' };
  }

  const events = await readJson(EVENTS_FILE, []);
  const dedupeKey = `${activityType}:${userId}:${sourceActivityId}`;
  if (events.some((e) => e.dedupeKey === dedupeKey)) {
    return { recorded: false, reason: 'Duplicate submission ignored' };
  }

  const completedAt = new Date().toISOString();
  const tz = settings.timezone || 'Asia/Tashkent';
  const dayKey = getTzDateParts(completedAt, tz).dayKey;
  const repeatKey = `${userId}:${activityType}:${payload.subjectId || 'all'}:${payload.topicId || 'all'}:${dayKey}`;

  let status = 'valid';
  let suspiciousReason = null;

  if (!settings.allowRepeatAttempts) {
    const alreadyScoredToday = events.some((e) => e.repeatKey === repeatKey && e.status === 'valid');
    if (alreadyScoredToday) {
      return { recorded: false, reason: 'Repeat attempt on same topic today does not award extra points' };
    }
  } else {
    const oneHourAgo = Date.now() - 3600 * 1000;
    const recentCount = events.filter(
      (e) => e.userId === userId && new Date(e.completedAt).getTime() > oneHourAgo
    ).length;
    if (recentCount >= 12) {
      status = 'suspicious';
      suspiciousReason = 'High-frequency repeat submissions (>12/hour)';
    }
  }

  const pointsAwarded = calculatePoints(
    { ...payload, activityType, correctCount, incorrectCount, unansweredCount },
    settings
  );

  const event = {
    id: `lbev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    dedupeKey,
    repeatKey,
    userId,
    sourceActivityId,
    activityType,
    courseId: payload.courseId ? String(payload.courseId) : '',
    courseTitle: payload.courseTitle ? String(payload.courseTitle) : '',
    subjectId: payload.subjectId ? String(payload.subjectId) : '',
    subjectTitle: payload.subjectTitle ? String(payload.subjectTitle) : '',
    topicId: payload.topicId ? String(payload.topicId) : '',
    correctCount,
    incorrectCount,
    unansweredCount,
    totalQuestions,
    pointsAwarded,
    avgResponseTimeSec:
      payload.avgResponseTimeSec !== undefined && payload.avgResponseTimeSec !== null
        ? Number(payload.avgResponseTimeSec)
        : null,
    completedAt,
    status,
    suspiciousReason,
  };

  events.push(event);
  await writeJson(EVENTS_FILE, events);
  invalidateCache();

  if (ioRef && status === 'valid') {
    ioRef.emit('leaderboard_updated', { userId, pointsAwarded, activityType });
  }

  return { recorded: true, event };
}

function compareEntries(a, b, tieBreakOrder) {
  if (b.points !== a.points) return b.points - a.points;
  for (const rule of tieBreakOrder || DEFAULT_SETTINGS.tieBreakOrder) {
    if (rule === 'accuracy' && b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    if (rule === 'correctCount' && b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    if (rule === 'avgResponseTime') {
      const ta = a.avgResponseTimeSec ?? Number.MAX_SAFE_INTEGER;
      const tb = b.avgResponseTimeSec ?? Number.MAX_SAFE_INTEGER;
      if (ta !== tb) return ta - tb;
    }
    if (rule === 'earliestAchievement') {
      const da = new Date(a.lastAchievedAt).getTime();
      const db = new Date(b.lastAchievedAt).getTime();
      if (da !== db) return da - db;
    }
  }
  return 0;
}

function assignCompetitionRanks(sortedEntries, tieBreakOrder) {
  let currentRank = 1;
  return sortedEntries.map((entry, idx) => {
    if (idx > 0 && compareEntries(sortedEntries[idx - 1], entry, tieBreakOrder) !== 0) {
      currentRank = idx + 1;
    }
    return { ...entry, rank: currentRank };
  });
}

async function fetchProfilesMap(userIds) {
  const map = new Map();
  if (!userIds || userIds.length === 0) return map;
  try {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, name, email, avatar_url')
      .in('id', userIds);
    if (!error && Array.isArray(data)) {
      for (const p of data) {
        const displayName = (p.name && p.name.trim()) || (p.email ? p.email.split('@')[0] : '') || 'SSMU Student';
        map.set(p.id, {
          name: displayName,
          avatarUrl: p.avatar_url || '',
          course: '',
        });
      }
    }
  } catch {}

  // Fallback for any user missing from profiles table: check Auth metadata
  const missing = userIds.filter((uid) => !map.has(uid));
  if (missing.length > 0 && supabaseAdmin?.auth?.admin?.getUserById) {
    await Promise.all(
      missing.slice(0, 30).map(async (uid) => {
        try {
          const { data } = await supabaseAdmin.auth.admin.getUserById(uid);
          const u = data?.user;
          if (u) {
            const metaName = u.user_metadata?.full_name || u.user_metadata?.name;
            const displayName = (metaName && String(metaName).trim()) || (u.email ? u.email.split('@')[0] : '') || 'SSMU Student';
            map.set(uid, {
              name: displayName,
              avatarUrl: u.user_metadata?.avatar_url || '',
              course: '',
            });
          }
        } catch {}
      })
    );
  }
  return map;
}

async function buildRankedList({ period = 'daily', courseId = 'all', subjectId = 'all' }) {
  const settings = await getSettings();
  const cacheKey = `${period}:${courseId}:${subjectId}`;
  const cached = boardCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const [events, snapshots] = await Promise.all([
    readJson(EVENTS_FILE, []),
    readJson(SNAPSHOTS_FILE, {}),
  ]);

  const eligible = events.filter((ev) => {
    if (!isEventInPeriod(ev, period, settings)) return false;
    if (courseId && courseId !== 'all' && ev.courseId !== courseId) return false;
    if (subjectId && subjectId !== 'all' && ev.subjectId !== subjectId) return false;
    return true;
  });

  const aggMap = new Map();
  for (const ev of eligible) {
    const cur = aggMap.get(ev.userId) || {
      userId: ev.userId,
      points: 0,
      quizzesCount: 0,
      correctCount: 0,
      totalQuestions: 0,
      timeSum: 0,
      timeCount: 0,
      lastAchievedAt: ev.completedAt,
    };
    cur.points += ev.pointsAwarded;
    cur.quizzesCount += 1;
    cur.correctCount += ev.correctCount;
    cur.totalQuestions += ev.totalQuestions;
    if (ev.avgResponseTimeSec !== null && ev.avgResponseTimeSec !== undefined) {
      cur.timeSum += ev.avgResponseTimeSec;
      cur.timeCount += 1;
    }
    if (new Date(ev.completedAt) > new Date(cur.lastAchievedAt)) {
      cur.lastAchievedAt = ev.completedAt;
    }
    aggMap.set(ev.userId, cur);
  }

  const rawEntries = [...aggMap.values()].map((e) => ({
    userId: e.userId,
    points: e.points,
    quizzesCount: e.quizzesCount,
    correctCount: e.correctCount,
    totalQuestions: e.totalQuestions,
    accuracy: e.totalQuestions > 0 ? Math.round((e.correctCount / e.totalQuestions) * 100) : 0,
    avgResponseTimeSec: e.timeCount > 0 ? Number((e.timeSum / e.timeCount).toFixed(2)) : null,
    lastAchievedAt: e.lastAchievedAt,
  }));

  rawEntries.sort((a, b) => compareEntries(a, b, settings.tieBreakOrder));
  const ranked = assignCompetitionRanks(rawEntries, settings.tieBreakOrder);

  // Previous comparable snapshot for rank movement
  const tz = settings.timezone || 'Asia/Tashkent';
  const prevKey = `${getPreviousPeriodKey(period, tz)}:${courseId}:${subjectId}`;
  const prevRanks = snapshots[prevKey] || {};

  // Save current snapshot for future comparisons
  const curKey = `${getCurrentPeriodKey(period, tz)}:${courseId}:${subjectId}`;
  const curRankObj = {};
  for (const r of ranked) curRankObj[r.userId] = r.rank;
  if (ranked.length > 0 && courseId === 'all' && subjectId === 'all') {
    snapshots[curKey] = curRankObj;
    await writeJson(SNAPSHOTS_FILE, snapshots);
  }

  const profileMap = await fetchProfilesMap(ranked.map((r) => r.userId));
  const fullList = ranked.map((r) => {
    const prof = profileMap.get(r.userId) || { name: 'SSMU Student', avatarUrl: '', course: '' };
    const prevRank = prevRanks[r.userId];
    let rankChange = 0;
    let movementType = 'new';
    if (prevRank !== undefined) {
      rankChange = prevRank - r.rank; // positive = moved up
      movementType = rankChange > 0 ? 'up' : rankChange < 0 ? 'down' : 'same';
    }
    return {
      ...r,
      name: prof.name,
      avatarUrl: prof.avatarUrl,
      course: prof.course,
      rankChange,
      movementType,
    };
  });

  // Collect available filters from actual DB events and resolve any raw UUID titles
  const coursesSet = new Map();
  const subjectsSet = new Map();
  for (const ev of events.filter((x) => x.status === 'valid')) {
    if (ev.courseId) coursesSet.set(ev.courseId, ev.courseTitle || ev.courseId);
    if (ev.subjectId) subjectsSet.set(ev.subjectId, ev.subjectTitle || ev.subjectId);
  }

  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;
  const unresolvedSubIds = [...subjectsSet.entries()]
    .filter(([id, title]) => title === id && uuidRe.test(id))
    .map(([id]) => id);
  if (unresolvedSubIds.length > 0 && supabaseAdmin) {
    try {
      const { data: sRows } = await supabaseAdmin
        .from('subjects')
        .select('id, title')
        .in('id', unresolvedSubIds);
      for (const s of sRows || []) {
        if (s.title) subjectsSet.set(s.id, s.title);
      }
    } catch {}
  }

  const unresolvedCourseIds = [...coursesSet.entries()]
    .filter(([id, title]) => title === id && uuidRe.test(id))
    .map(([id]) => id);
  if (unresolvedCourseIds.length > 0 && supabaseAdmin) {
    try {
      const { data: cRows } = await supabaseAdmin
        .from('courses')
        .select('id, title')
        .in('id', unresolvedCourseIds);
      for (const c of cRows || []) {
        if (c.title) coursesSet.set(c.id, c.title);
      }
    } catch {}
  }

  const result = {
    period,
    periodKey: getCurrentPeriodKey(period, tz),
    timezone: tz,
    enabled: settings.enabled && settings.periodsEnabled?.[period] !== false,
    entries: fullList,
    availableCourses: [...coursesSet.entries()].map(([id, title]) => ({ id, title })),
    availableSubjects: [...subjectsSet.entries()].map(([id, title]) => ({ id, title })),
  };

  boardCache.set(cacheKey, { ts: Date.now(), data: result });
  return result;
}

async function getLeaderboard(userId, query = {}) {
  const period = VALID_PERIODS.includes(query.period) ? query.period : 'daily';
  const courseId = query.courseId || 'all';
  const subjectId = query.subjectId || 'all';
  const search = String(query.search || '').trim().toLowerCase();
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));

  const board = await buildRankedList({ period, courseId, subjectId });

  const myIndex = board.entries.findIndex((e) => e.userId === userId);
  const myEntry = myIndex >= 0 ? board.entries[myIndex] : null;
  const nextRanked = myIndex > 0 ? board.entries[myIndex - 1] : null;
  const pointsToNext = myEntry && nextRanked ? Math.max(0, nextRanked.points - myEntry.points) : 0;

  let filtered = board.entries;
  if (search) {
    filtered = filtered.filter(
      (e) =>
        e.name?.toLowerCase().includes(search) ||
        e.course?.toLowerCase().includes(search)
    );
  }

  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return {
    period: board.period,
    periodKey: board.periodKey,
    timezone: board.timezone,
    enabled: board.enabled,
    topThree: board.entries.slice(0, 3),
    items,
    total: filtered.length,
    page,
    hasMore: start + limit < filtered.length,
    myRank: myEntry
      ? {
          ...myEntry,
          pointsToNext,
          nextRankName: nextRanked?.name || null,
        }
      : null,
    availableCourses: board.availableCourses,
    availableSubjects: board.availableSubjects,
  };
}

async function getMyRankingsProfile(userId) {
  const [daily, weekly, monthly, global, events, snapshots] = await Promise.all([
    buildRankedList({ period: 'daily' }),
    buildRankedList({ period: 'weekly' }),
    buildRankedList({ period: 'monthly' }),
    buildRankedList({ period: 'global' }),
    readJson(EVENTS_FILE, []),
    readJson(SNAPSHOTS_FILE, {}),
  ]);

  const findMe = (list) => list.entries.find((e) => e.userId === userId) || null;
  const dMe = findMe(daily);
  const wMe = findMe(weekly);
  const mMe = findMe(monthly);
  const gMe = findMe(global);

  const ranks = [dMe?.rank, wMe?.rank, mMe?.rank, gMe?.rank].filter((r) => typeof r === 'number');
  const bestRank = ranks.length > 0 ? Math.min(...ranks) : null;

  // Ranking history from snapshots (daily snapshots for chart)
  const history = [];
  for (const [key, rankMap] of Object.entries(snapshots)) {
    if (key.startsWith('daily:') && key.endsWith(':all:all') && rankMap[userId] !== undefined) {
      history.push({
        date: key.split(':')[1],
        rank: rankMap[userId],
      });
    }
  }
  history.sort((a, b) => a.date.localeCompare(b.date));

  const recentEvents = events
    .filter((e) => e.userId === userId && e.status === 'valid')
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
    .slice(0, 10);

  return {
    dailyRank: dMe?.rank || null,
    weeklyRank: wMe?.rank || null,
    monthlyRank: mMe?.rank || null,
    globalRank: gMe?.rank || null,
    totalPoints: gMe?.points || 0,
    bestRank,
    totalQuizzes: gMe?.quizzesCount || 0,
    accuracy: gMe?.accuracy || 0,
    history: history.slice(-14),
    recentEvents,
  };
}

// ── Admin Controls ──
async function getAdminAnalytics() {
  const [settings, events, auditLogs] = await Promise.all([
    getSettings(),
    readJson(EVENTS_FILE, []),
    readJson(AUDIT_FILE, []),
  ]);

  const valid = events.filter((e) => e.status === 'valid');
  const suspicious = events.filter((e) => e.status === 'suspicious');
  const excluded = events.filter((e) => e.status === 'excluded');

  const profileMap = await fetchProfilesMap([...new Set(events.slice(-50).map((e) => e.userId))]);

  return {
    settings,
    stats: {
      totalEvents: events.length,
      validEvents: valid.length,
      suspiciousEvents: suspicious.length,
      excludedEvents: excluded.length,
      uniqueStudents: new Set(valid.map((e) => e.userId)).size,
      totalPointsAwarded: valid.reduce((s, e) => s + e.pointsAwarded, 0),
    },
    recentEvents: [...events]
      .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
      .slice(0, 60)
      .map((e) => ({
        ...e,
        studentName: profileMap.get(e.userId)?.name || e.userId,
      })),
    auditLogs: auditLogs.slice(0, 40),
  };
}

async function setEventStatus(eventId, status, adminUser, reason = '') {
  if (!['valid', 'excluded', 'suspicious'].includes(status)) {
    throw new Error('Invalid status');
  }
  const events = await readJson(EVENTS_FILE, []);
  const idx = events.findIndex((e) => e.id === eventId);
  if (idx === -1) throw new Error('Score event not found');
  events[idx].status = status;
  events[idx].moderationReason = String(reason || '').trim();
  await writeJson(EVENTS_FILE, events);
  await appendAuditLog(adminUser, `EVENT_${status.toUpperCase()}`, `${eventId}: ${reason}`);
  invalidateCache();
  return events[idx];
}

async function resetPeriod(period, adminUser, reason = '') {
  if (!['daily', 'weekly', 'monthly'].includes(period)) {
    throw new Error('Only daily, weekly, or monthly periods can be reset.');
  }
  const settings = await getSettings();
  settings.periodResetOverrides[period] = new Date().toISOString();
  await writeJson(SETTINGS_FILE, settings);
  await appendAuditLog(adminUser, `PERIOD_RESET_${period.toUpperCase()}`, reason || 'Manual admin reset');
  invalidateCache();
  return settings;
}

async function recalculateAll(adminUser) {
  const settings = await getSettings();
  const events = await readJson(EVENTS_FILE, []);
  for (const ev of events) {
    if (ev.status === 'valid') {
      ev.pointsAwarded = calculatePoints(ev, settings);
    }
  }
  await writeJson(EVENTS_FILE, events);
  await appendAuditLog(adminUser, 'RECALCULATE_ALL', `Recalculated ${events.length} score events`);
  invalidateCache();
  return { recalculated: events.length };
}

module.exports = {
  DEFAULT_SETTINGS,
  VALID_PERIODS,
  VALID_ACTIVITY_TYPES,
  init,
  invalidateCache,
  getSettings,
  updateSettings,
  recordScoreEvent,
  getLeaderboard,
  getMyRankingsProfile,
  getAdminAnalytics,
  setEventStatus,
  resetPeriod,
  recalculateAll,
};
