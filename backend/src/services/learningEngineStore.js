/**
 * learningEngineStore.js — AI Explanations + Resource Linking,
 * Smart Study Planner & Reminders, AI Personal Learning Path, and Admin AI Controls.
 */
const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const aiService = require('./aiService');
const libraryStore = require('./libraryStore');
const clinicalCaseStore = require('./clinicalCaseStore');

const BUCKET = 'system-state';
const AI_CONFIG_FILE = 'learning/ai_config.json';
const AI_USAGE_FILE = 'learning/ai_usage.json';
const EXPLAIN_CACHE_PREFIX = 'learning/explain_cache/';

const DEFAULT_AI_CONFIG = {
  aiEnabled: true,
  explanationsEnabled: true,
  learningPathEnabled: true,
  studyPlannerEnabled: true,
  providerPriority: 'groq_then_hf',
  dailyLimitPerUser: 40,
  updatedAt: '2026-12-03T00:00:00.000Z',
};

const MIN_ATTEMPTS_THRESHOLD = 5;
const MASTERY_ATTEMPTS_THRESHOLD = 10;

let bucketReady = null;
async function ensureBucket() {
  if (!bucketReady && supabaseAdmin) {
    bucketReady = (async () => {
      try {
        const { data } = await supabaseAdmin.storage.listBuckets();
        if (!data?.some((b) => b.name === BUCKET)) {
          await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
        }
      } catch {}
    })();
  }
  return bucketReady;
}

async function readJson(filePath, fallback) {
  if (!supabaseAdmin) return fallback;
  await ensureBucket();
  try {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(filePath);
    if (error || !data) return fallback;
    const text = await data.text();
    if (!text) return fallback;
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, payload) {
  if (!supabaseAdmin) return;
  await ensureBucket();
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(filePath, Buffer.from(JSON.stringify(payload, null, 2), 'utf8'), {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) throw new Error(`Learning storage write failed: ${error.message}`);
}

function sanitizeText(v, max = 500) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/<[^>]*>/g, '').trim().slice(0, max);
}

// ── Admin AI Config & Usage Logs ─────────────────────────────────────────────
async function getAIConfig() {
  const cfg = await readJson(AI_CONFIG_FILE, null);
  return { ...DEFAULT_AI_CONFIG, ...(cfg || {}) };
}

async function updateAIConfig(patch = {}) {
  const cur = await getAIConfig();
  const next = {
    ...cur,
    ...(patch.aiEnabled !== undefined ? { aiEnabled: Boolean(patch.aiEnabled) } : {}),
    ...(patch.explanationsEnabled !== undefined ? { explanationsEnabled: Boolean(patch.explanationsEnabled) } : {}),
    ...(patch.learningPathEnabled !== undefined ? { learningPathEnabled: Boolean(patch.learningPathEnabled) } : {}),
    ...(patch.studyPlannerEnabled !== undefined ? { studyPlannerEnabled: Boolean(patch.studyPlannerEnabled) } : {}),
    ...(patch.providerPriority !== undefined ? { providerPriority: sanitizeText(patch.providerPriority, 40) } : {}),
    ...(patch.dailyLimitPerUser !== undefined ? { dailyLimitPerUser: Math.max(1, Math.min(500, Number(patch.dailyLimitPerUser) || 40)) } : {}),
    updatedAt: new Date().toISOString(),
  };
  await writeJson(AI_CONFIG_FILE, next);
  return next;
}

async function logAIUsage({ userId, feature, language, provider, cached }) {
  const logs = (await readJson(AI_USAGE_FILE, [])) || [];
  logs.unshift({
    id: crypto.randomUUID(),
    userId,
    feature,
    language: language || 'English',
    provider: provider || 'ai',
    cached: Boolean(cached),
    createdAt: new Date().toISOString(),
  });
  await writeJson(AI_USAGE_FILE, logs.slice(0, 1000));
}

async function checkDailyUsageLimit(userId, limit) {
  const logs = (await readJson(AI_USAGE_FILE, [])) || [];
  const today = new Date().toISOString().slice(0, 10);
  const count = logs.filter(
    (l) => l.userId === userId && !l.cached && String(l.createdAt || '').startsWith(today)
  ).length;
  return { usedToday: count, limit, exceeded: count >= limit };
}

// ── Module 1: Structured MCQ Explanation + Real Resource Linking ─────────────
async function findRelatedResourcesForMcq({ topicId, subjectName, question }) {
  const allLib = await libraryStore.getAllResources({ includeUnpublished: false });
  const tId = sanitizeText(topicId, 120);
  const sName = sanitizeText(subjectName, 140).toLowerCase();

  const matched = allLib.filter((r) => {
    if (tId && Array.isArray(r.topicIds) && r.topicIds.includes(tId)) return true;
    if (sName && r.subjectName && r.subjectName.toLowerCase().includes(sName)) return true;
    return false;
  });

  const lectures = matched.filter((r) => r.resourceType === 'video').slice(0, 4);
  const booksAndPdfs = matched.filter((r) => ['pdf', 'book', 'ppt', 'document'].includes(r.resourceType)).slice(0, 4);
  const notes = matched.filter((r) => ['note', 'image'].includes(r.resourceType)).slice(0, 4);

  let clinicalCases = [];
  try {
    const allCases = await clinicalCaseStore.listCases();
    const qLower = sanitizeText(question, 200).toLowerCase();
    clinicalCases = (allCases || [])
      .filter((c) => {
        if (c.status === 'scheduled') return false;
        if (sName && c.specialty && sName.includes(c.specialty.toLowerCase())) return true;
        if (qLower && c.title && qLower.includes(c.title.toLowerCase())) return true;
        return false;
      })
      .slice(0, 3)
      .map((c) => ({
        id: c.id,
        title: c.title,
        specialty: c.specialty,
        difficulty: c.difficulty,
      }));
  } catch {}

  return { lectures, booksAndPdfs, notes, clinicalCases };
}

function buildFallbackStructuredExplanation({ question, options = [], correctIndex = 0, language = 'English' }) {
  const correctOpt = options[correctIndex] || 'See correct answer';
  const wrongOpts = options
    .map((opt, idx) => (idx !== correctIndex ? `${String.fromCharCode(65 + idx)}. ${opt} — Does not match the primary mechanism/presentation described.` : null))
    .filter(Boolean);

  const isHinglish = language === 'Hinglish';
  return {
    correctAnswer: `${String.fromCharCode(65 + correctIndex)}. ${correctOpt}`,
    detailedExplanation: isHinglish
      ? `Is question ka sahi jawab **${correctOpt}** hai. Yeh concept directly question mein diye gaye clinical ya physiological mechanism se linked hai.`
      : `The correct answer is **${correctOpt}**. It directly aligns with the underlying physiological, pathological, or pharmacological mechanism tested in the stem.`,
    incorrectOptions: wrongOpts,
    clinicalPoints: isHinglish
      ? 'Exam aur clinical practice mein hamesha primary mechanism aur classic differentiating feature par dhyan dein.'
      : 'Always correlate the stem keywords with the primary mechanism and classic differentiating clinical feature.',
    highYieldFacts: [
      `Key takeaway: ${correctOpt}`,
      'Compare each distractor by mechanism and contraindication.',
    ],
    mnemonic: 'Review the core mechanism and high-yield association for rapid recall.',
    relatedConcepts: ['Core Pathophysiology', 'Differential Diagnosis'],
    disclaimer: 'Educational explanation for MBBS exam preparation only — not clinical medical advice.',
  };
}

async function explainMcq(userId, payload = {}) {
  const cfg = await getAIConfig();
  if (!cfg.aiEnabled || !cfg.explanationsEnabled) {
    throw Object.assign(new Error('AI explanations are currently disabled by the administrator.'), { status: 403 });
  }

  const question = sanitizeText(payload.question, 1000);
  const options = Array.isArray(payload.options) ? payload.options.map((o) => sanitizeText(o, 300)) : [];
  const correctIndex = Math.max(0, Number(payload.correctIndex ?? 0));
  const language = payload.language === 'Hinglish' ? 'Hinglish' : 'English';
  const topicId = sanitizeText(payload.topicId, 120);
  const subjectName = sanitizeText(payload.subjectName, 140);

  if (!question || options.length === 0) {
    throw Object.assign(new Error('Question and options are required'), { status: 400 });
  }

  const hash = crypto
    .createHash('sha256')
    .update(`${question}::${options.join('|')}::${correctIndex}::${language}`)
    .digest('hex')
    .slice(0, 24);
  const cachePath = `${EXPLAIN_CACHE_PREFIX}${hash}.json`;

  let explanation = await readJson(cachePath, null);
  let cached = Boolean(explanation);
  let provider = 'cache';

  if (!explanation) {
    const quota = await checkDailyUsageLimit(userId, cfg.dailyLimitPerUser);
    if (quota.exceeded) {
      throw Object.assign(new Error(`Daily AI limit (${cfg.dailyLimitPerUser}) reached. Please try again tomorrow.`), { status: 429 });
    }

    const prompt = `Explain this MBBS MCQ strictly as JSON with keys:
"correctAnswer" (string),
"detailedExplanation" (string),
"incorrectOptions" (array of strings explaining why each wrong option is wrong),
"clinicalPoints" (string),
"highYieldFacts" (array of 2-3 strings),
"mnemonic" (string),
"relatedConcepts" (array of 2-3 short topic strings).
Language: ${language === 'Hinglish' ? 'Easy Hinglish (Romanized Hindi + English medical terms)' : 'Easy clear English'}.
Question: ${question}
Options: ${options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join(' | ')}
Correct Option: ${String.fromCharCode(65 + correctIndex)}. ${options[correctIndex] || ''}
Return ONLY valid JSON.`;

    try {
      const aiRes = await aiService.getAnswer(prompt, language, []);
      provider = aiRes.sourcePath || 'ai';
      const rawText = String(aiRes.answer || '');
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        explanation = {
          correctAnswer: parsed.correctAnswer || `${String.fromCharCode(65 + correctIndex)}. ${options[correctIndex]}`,
          detailedExplanation: parsed.detailedExplanation || rawText,
          incorrectOptions: Array.isArray(parsed.incorrectOptions) ? parsed.incorrectOptions : [],
          clinicalPoints: parsed.clinicalPoints || '',
          highYieldFacts: Array.isArray(parsed.highYieldFacts) ? parsed.highYieldFacts : [],
          mnemonic: parsed.mnemonic || '',
          relatedConcepts: Array.isArray(parsed.relatedConcepts) ? parsed.relatedConcepts : [],
          disclaimer: 'Educational explanation for MBBS exam preparation only — not clinical medical advice.',
        };
      }
    } catch {}

    if (!explanation) {
      explanation = buildFallbackStructuredExplanation({ question, options, correctIndex, language });
      provider = 'fallback';
    }

    await writeJson(cachePath, explanation);
  }

  await logAIUsage({ userId, feature: 'mcq_explanation', language, provider, cached });
  const relatedResources = await findRelatedResourcesForMcq({ topicId, subjectName, question });

  return {
    explanation,
    relatedResources,
    cached,
    provider,
  };
}

// ── Module 2 & 3: User Study Goals, Tasks, Reminders, Performance & Learning Path ──
function userLearningPath(userId) {
  return `learning/users/${userId}.json`;
}

function createDefaultUserState() {
  return {
    goals: {
      dailyTargetMinutes: 120,
      weeklyTargetHours: 14,
      examName: '',
      examDate: '',
      preferredSubjects: [],
    },
    tasks: [],
    reminders: {
      enabled: true,
      dailyTime: '19:00',
      frequency: 'daily',
      quietHoursStart: '23:00',
      quietHoursEnd: '06:30',
      remindRevision: true,
      remindMissed: true,
      remindExams: true,
      timezone: 'Asia/Kolkata',
    },
    topicPerformance: [], // { topicId, topicTitle, subjectName, attempts, correct, wrong, repeatedMistakes, totalTimeSec, status, lastAttemptedAt }
    recommendations: [], // { id, topicId, topicTitle, subjectName, reason, steps, status, updatedAt }
    streakDays: 0,
    lastStudyDate: '',
  };
}

async function readUserState(userId) {
  const s = await readJson(userLearningPath(userId), null);
  const def = createDefaultUserState();
  if (!s) return def;
  return {
    ...def,
    ...s,
    goals: { ...def.goals, ...(s.goals || {}) },
    reminders: { ...def.reminders, ...(s.reminders || {}) },
    tasks: Array.isArray(s.tasks) ? s.tasks : [],
    topicPerformance: Array.isArray(s.topicPerformance) ? s.topicPerformance : [],
    recommendations: Array.isArray(s.recommendations) ? s.recommendations : [],
  };
}

async function writeUserState(userId, state) {
  await writeJson(userLearningPath(userId), state);
}

function classifyTopicStatus(tp) {
  if (!tp || tp.attempts < MIN_ATTEMPTS_THRESHOLD) return 'insufficient_data';
  const acc = (tp.correct / tp.attempts) * 100;
  const daysSince = (Date.now() - new Date(tp.lastAttemptedAt || 0).getTime()) / (1000 * 60 * 60 * 24);
  if (acc < 60 || tp.repeatedMistakes >= 3) return 'weak';
  if (daysSince > 14) return 'needs_revision';
  if (acc >= 80 && tp.attempts >= MASTERY_ATTEMPTS_THRESHOLD) return 'strong';
  return 'needs_revision';
}

async function recordQuizAttempt(userId, payload = {}) {
  const topicId = sanitizeText(payload.topicId, 120);
  if (!topicId) throw Object.assign(new Error('topicId is required'), { status: 400 });

  const state = await readUserState(userId);
  const attemptsAdd = Math.max(0, Number(payload.total || 0));
  const correctAdd = Math.max(0, Number(payload.correct || 0));
  const wrongAdd = Math.max(0, Number(payload.wrong ?? Math.max(0, attemptsAdd - correctAdd)));
  const timeAdd = Math.max(0, Number(payload.timeSec || 0));

  const idx = state.topicPerformance.findIndex((t) => t.topicId === topicId);
  const prev = idx >= 0 ? state.topicPerformance[idx] : {
    topicId,
    topicTitle: sanitizeText(payload.topicTitle, 180) || 'Topic',
    subjectName: sanitizeText(payload.subjectName, 140) || 'General',
    attempts: 0,
    correct: 0,
    wrong: 0,
    repeatedMistakes: 0,
    totalTimeSec: 0,
  };

  const nextTp = {
    ...prev,
    topicTitle: sanitizeText(payload.topicTitle || prev.topicTitle, 180),
    subjectName: sanitizeText(payload.subjectName || prev.subjectName, 140),
    attempts: prev.attempts + attemptsAdd,
    correct: prev.correct + correctAdd,
    wrong: prev.wrong + wrongAdd,
    repeatedMistakes: prev.repeatedMistakes + (wrongAdd > correctAdd ? 1 : 0),
    totalTimeSec: prev.totalTimeSec + timeAdd,
    lastAttemptedAt: new Date().toISOString(),
  };
  nextTp.accuracy = nextTp.attempts > 0 ? Math.round((nextTp.correct / nextTp.attempts) * 100) : 0;
  nextTp.status = classifyTopicStatus(nextTp);

  if (idx >= 0) state.topicPerformance[idx] = nextTp;
  else state.topicPerformance.unshift(nextTp);

  // Update study streak
  const today = new Date().toISOString().slice(0, 10);
  if (state.lastStudyDate !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    state.streakDays = state.lastStudyDate === yesterday ? (state.streakDays || 0) + 1 : 1;
    state.lastStudyDate = today;
  }

  await writeUserState(userId, state);
  return nextTp;
}

async function buildLearningPath(userId) {
  const state = await readUserState(userId);
  const allLib = await libraryStore.getAllResources({ includeUnpublished: false });
  const allCases = await clinicalCaseStore.listCases().catch(() => []);

  const perfs = state.topicPerformance.map((tp) => ({
    ...tp,
    accuracy: tp.attempts > 0 ? Math.round((tp.correct / tp.attempts) * 100) : 0,
    status: classifyTopicStatus(tp),
  }));

  const weakTopics = perfs.filter((t) => t.status === 'weak').sort((a, b) => a.accuracy - b.accuracy);
  const revisionTopics = perfs.filter((t) => t.status === 'needs_revision');
  const strongTopics = perfs.filter((t) => t.status === 'strong');
  const insufficientTopics = perfs.filter((t) => t.status === 'insufficient_data');

  // Subject-level aggregation
  const subjMap = new Map();
  for (const tp of perfs) {
    const key = tp.subjectName || 'General';
    const cur = subjMap.get(key) || { subjectName: key, attempts: 0, correct: 0 };
    cur.attempts += tp.attempts;
    cur.correct += tp.correct;
    subjMap.set(key, cur);
  }
  const weakestSubjects = Array.from(subjMap.values())
    .filter((s) => s.attempts >= MIN_ATTEMPTS_THRESHOLD)
    .map((s) => ({ ...s, accuracy: Math.round((s.correct / s.attempts) * 100) }))
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5);

  // Build adaptive recommendations for weak/revision topics
  const existingMap = new Map(state.recommendations.map((r) => [r.topicId, r]));
  const targets = [...weakTopics, ...revisionTopics].slice(0, 5);
  const recommendations = [];

  for (const tp of targets) {
    const prevRec = existingMap.get(tp.topicId);
    if (prevRec && prevRec.status === 'dismissed') continue;

    const matchedLib = allLib.filter(
      (r) =>
        (Array.isArray(r.topicIds) && r.topicIds.includes(tp.topicId)) ||
        (tp.subjectName && r.subjectName && r.subjectName.toLowerCase().includes(tp.subjectName.toLowerCase()))
    );
    const lecture = matchedLib.find((r) => r.resourceType === 'video');
    const bookOrNote = matchedLib.find((r) => ['pdf', 'book', 'note'].includes(r.resourceType));
    const relatedCase = (allCases || []).find(
      (c) => c.status !== 'scheduled' && tp.subjectName && c.specialty?.toLowerCase().includes(tp.subjectName.toLowerCase())
    );

    const steps = [];
    if (lecture) steps.push({ type: 'lecture', label: `Watch lecture: ${lecture.title}`, route: `/library/watch/${encodeURIComponent(lecture.id)}` });
    if (bookOrNote) steps.push({ type: 'book', label: `Read notes/book: ${bookOrNote.title}`, route: `/library/watch/${encodeURIComponent(bookOrNote.id)}` });
    steps.push({ type: 'mcq', label: `Solve 20 MCQs on ${tp.topicTitle}`, route: `/quiz?topicId=${encodeURIComponent(tp.topicId)}&taskType=test` });
    if (relatedCase) steps.push({ type: 'case', label: `Attempt clinical case: ${relatedCase.title}`, route: '/clinical-case' });
    steps.push({ type: 'revision', label: `Complete spaced revision test for ${tp.topicTitle}`, route: `/quiz?topicId=${encodeURIComponent(tp.topicId)}&taskType=test` });

    recommendations.push({
      id: prevRec?.id || `rec-${tp.topicId}`,
      topicId: tp.topicId,
      topicTitle: tp.topicTitle,
      subjectName: tp.subjectName,
      reason:
        tp.status === 'weak'
          ? `Accuracy is ${tp.accuracy}% across ${tp.attempts} attempts (${tp.repeatedMistakes} repeated mistake sessions).`
          : `Accuracy is ${tp.accuracy}%; due for spaced repetition reinforcement.`,
      steps,
      status: prevRec?.status || 'pending',
      updatedAt: new Date().toISOString(),
    });
  }

  state.recommendations = recommendations;
  await writeUserState(userId, state);

  return {
    goals: state.goals,
    streakDays: state.streakDays || 0,
    weakestSubjects,
    weakTopics,
    revisionTopics,
    strongTopics,
    insufficientTopics,
    recommendations: recommendations.filter((r) => r.status !== 'dismissed'),
    overallProgress: {
      totalTopicsTracked: perfs.length,
      masteredCount: strongTopics.length,
      weakCount: weakTopics.length,
      revisionDueCount: revisionTopics.length,
      insufficientDataCount: insufficientTopics.length,
    },
  };
}

// ── Study Planner CRUD & Auto-Generator ──────────────────────────────────────
async function getPlanner(userId) {
  const state = await readUserState(userId);
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);

  const todayTasks = state.tasks.filter((t) => t.scheduledDate === today);
  const todayDone = todayTasks.filter((t) => t.completed).length;
  const dailyCompletionPct = todayTasks.length > 0 ? Math.round((todayDone / todayTasks.length) * 100) : 0;

  const weeklyTasks = state.tasks.filter((t) => t.scheduledDate >= weekAgo && t.completed);
  const weeklyStudyHours = Number(
    (weeklyTasks.reduce((sum, t) => sum + (Number(t.durationMinutes) || 0), 0) / 60).toFixed(1)
  );

  return {
    goals: state.goals,
    tasks: state.tasks,
    reminders: state.reminders,
    stats: {
      dailyCompletionPct,
      weeklyStudyHours,
      completedTasksCount: state.tasks.filter((t) => t.completed).length,
      pendingTasksCount: state.tasks.filter((t) => !t.completed).length,
      streakDays: state.streakDays || 0,
      revisionCompletedCount: weeklyTasks.filter((t) => t.taskType === 'revision').length,
    },
  };
}

async function saveGoals(userId, payload = {}) {
  const state = await readUserState(userId);
  state.goals = {
    dailyTargetMinutes: Math.max(15, Math.min(720, Number(payload.dailyTargetMinutes ?? state.goals.dailyTargetMinutes) || 120)),
    weeklyTargetHours: Math.max(1, Math.min(100, Number(payload.weeklyTargetHours ?? state.goals.weeklyTargetHours) || 14)),
    examName: sanitizeText(payload.examName ?? state.goals.examName, 120),
    examDate: sanitizeText(payload.examDate ?? state.goals.examDate, 20),
    preferredSubjects: Array.isArray(payload.preferredSubjects)
      ? payload.preferredSubjects.map((s) => sanitizeText(s, 80)).filter(Boolean)
      : state.goals.preferredSubjects,
  };
  await writeUserState(userId, state);
  return state.goals;
}

async function addTask(userId, payload = {}) {
  const title = sanitizeText(payload.title, 200);
  if (!title) throw Object.assign(new Error('Task title is required'), { status: 400 });
  const state = await readUserState(userId);
  const task = {
    id: crypto.randomUUID(),
    title,
    taskType: sanitizeText(payload.taskType, 30) || 'mcq',
    subjectName: sanitizeText(payload.subjectName, 120),
    topicId: sanitizeText(payload.topicId, 120),
    resourceId: sanitizeText(payload.resourceId, 120),
    durationMinutes: Math.max(5, Math.min(360, Number(payload.durationMinutes) || 30)),
    scheduledDate: sanitizeText(payload.scheduledDate, 20) || new Date().toISOString().slice(0, 10),
    completed: false,
    completedAt: null,
    source: sanitizeText(payload.source, 20) || 'manual',
    createdAt: new Date().toISOString(),
  };
  state.tasks = [task, ...state.tasks].slice(0, 300);
  await writeUserState(userId, state);
  return task;
}

async function updateTask(userId, taskId, patch = {}) {
  const state = await readUserState(userId);
  const idx = state.tasks.findIndex((t) => t.id === taskId);
  if (idx === -1) throw Object.assign(new Error('Task not found'), { status: 404 });
  const cur = state.tasks[idx];
  const completed = patch.completed !== undefined ? Boolean(patch.completed) : cur.completed;
  const updated = {
    ...cur,
    ...(patch.title !== undefined ? { title: sanitizeText(patch.title, 200) } : {}),
    ...(patch.durationMinutes !== undefined ? { durationMinutes: Math.max(5, Number(patch.durationMinutes) || 30) } : {}),
    ...(patch.scheduledDate !== undefined ? { scheduledDate: sanitizeText(patch.scheduledDate, 20) } : {}),
    completed,
    completedAt: completed ? (cur.completedAt || new Date().toISOString()) : null,
  };
  state.tasks[idx] = updated;
  await writeUserState(userId, state);
  return updated;
}

async function deleteTask(userId, taskId) {
  const state = await readUserState(userId);
  state.tasks = state.tasks.filter((t) => t.id !== taskId);
  await writeUserState(userId, state);
  return { deleted: true, id: taskId };
}

async function autoGenerateDailyPlan(userId) {
  const state = await readUserState(userId);
  const path = await buildLearningPath(userId);
  const today = new Date().toISOString().slice(0, 10);

  const generated = [];
  const topRec = path.recommendations[0];
  if (topRec) {
    for (const step of topRec.steps.slice(0, 3)) {
      generated.push({
        id: crypto.randomUUID(),
        title: step.label,
        taskType: step.type,
        subjectName: topRec.subjectName,
        topicId: topRec.topicId,
        durationMinutes: step.type === 'lecture' ? 30 : 20,
        scheduledDate: today,
        completed: false,
        source: 'ai_recommended',
        createdAt: new Date().toISOString(),
      });
    }
  } else {
    generated.push(
      {
        id: crypto.randomUUID(),
        title: 'Practice 30 Mixed MBBS MCQs',
        taskType: 'mcq',
        subjectName: state.goals.preferredSubjects?.[0] || 'Core MBBS',
        durationMinutes: 30,
        scheduledDate: today,
        completed: false,
        source: 'ai_recommended',
        createdAt: new Date().toISOString(),
      },
      {
        id: crypto.randomUUID(),
        title: 'Review previously incorrect MCQs',
        taskType: 'revision',
        subjectName: 'Smart Revision',
        durationMinutes: 20,
        scheduledDate: today,
        completed: false,
        source: 'ai_recommended',
        createdAt: new Date().toISOString(),
      }
    );
  }

  state.tasks = [...generated, ...state.tasks].slice(0, 300);
  await writeUserState(userId, state);
  return generated;
}

async function saveReminders(userId, payload = {}) {
  const state = await readUserState(userId);
  state.reminders = {
    enabled: payload.enabled !== undefined ? Boolean(payload.enabled) : state.reminders.enabled,
    dailyTime: sanitizeText(payload.dailyTime || state.reminders.dailyTime, 10),
    frequency: sanitizeText(payload.frequency || state.reminders.frequency, 20),
    quietHoursStart: sanitizeText(payload.quietHoursStart || state.reminders.quietHoursStart, 10),
    quietHoursEnd: sanitizeText(payload.quietHoursEnd || state.reminders.quietHoursEnd, 10),
    remindRevision: payload.remindRevision !== undefined ? Boolean(payload.remindRevision) : state.reminders.remindRevision,
    remindMissed: payload.remindMissed !== undefined ? Boolean(payload.remindMissed) : state.reminders.remindMissed,
    remindExams: payload.remindExams !== undefined ? Boolean(payload.remindExams) : state.reminders.remindExams,
    timezone: sanitizeText(payload.timezone || state.reminders.timezone, 60),
  };
  await writeUserState(userId, state);
  return state.reminders;
}

async function updateRecommendationStatus(userId, recId, status) {
  const allowed = new Set(['accepted', 'postponed', 'dismissed', 'pending']);
  const nextStatus = allowed.has(status) ? status : 'pending';
  const state = await readUserState(userId);
  state.recommendations = state.recommendations.map((r) =>
    r.id === recId ? { ...r, status: nextStatus, updatedAt: new Date().toISOString() } : r
  );
  await writeUserState(userId, state);
  return { id: recId, status: nextStatus };
}

// ── Admin Analytics ──────────────────────────────────────────────────────────
async function getAdminAnalytics() {
  const cfg = await getAIConfig();
  const logs = (await readJson(AI_USAGE_FILE, [])) || [];
  const totalCalls = logs.length;
  const cachedCalls = logs.filter((l) => l.cached).length;
  const byProvider = {};
  for (const l of logs) {
    byProvider[l.provider] = (byProvider[l.provider] || 0) + 1;
  }

  let activeUsersCount = 0;
  let totalTasks = 0;
  let completedTasks = 0;
  let remindersEnabledCount = 0;
  if (supabaseAdmin) {
    try {
      const { data: files } = await supabaseAdmin.storage.from(BUCKET).list('learning/users', { limit: 200 });
      activeUsersCount = Array.isArray(files) ? files.length : 0;
      for (const f of (files || []).slice(0, 50)) {
        const u = await readJson(`learning/users/${f.name}`, null);
        if (u) {
          totalTasks += (u.tasks || []).length;
          completedTasks += (u.tasks || []).filter((t) => t.completed).length;
          if (u.reminders?.enabled) remindersEnabledCount++;
        }
      }
    } catch {}
  }

  return {
    config: cfg,
    aiStats: {
      totalCalls,
      cachedCalls,
      cacheHitRate: totalCalls > 0 ? Math.round((cachedCalls / totalCalls) * 100) : 0,
      byProvider,
      recentLogs: logs.slice(0, 25),
    },
    engagement: {
      activeLearners: activeUsersCount,
      totalTasks,
      completedTasks,
      remindersEnabledCount,
    },
  };
}

module.exports = {
  getAIConfig,
  updateAIConfig,
  explainMcq,
  recordQuizAttempt,
  buildLearningPath,
  getPlanner,
  saveGoals,
  addTask,
  updateTask,
  deleteTask,
  autoGenerateDailyPlan,
  saveReminders,
  updateRecommendationStatus,
  getAdminAnalytics,
};
