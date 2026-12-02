const express = require('express');
const router = express.Router();
const clinicalCaseStore = require('../services/clinicalCaseStore');
const notificationService = require('../services/notificationService');
const { protect, requireActiveSubscription } = require('../middleware/authMiddleware');

router.use(protect);
router.use(requireActiveSubscription);

// GET /api/clinical-cases/specialties
router.get('/specialties', async (req, res) => {
  try {
    const cases = await clinicalCaseStore.listCases();
    const published = cases.filter((c) => c.status === 'published' || c.status === 'archived');
    const counts = {};
    for (const c of published) {
      counts[c.specialty] = (counts[c.specialty] || 0) + 1;
    }
    const specialties = clinicalCaseStore.SPECIALTIES.map((name) => ({
      name,
      count: counts[name] || 0,
    }));
    res.json({ specialties });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/clinical-cases/today
router.get('/today', async (req, res) => {
  try {
    const [todayCase, progress] = await Promise.all([
      clinicalCaseStore.getTodayCase(),
      clinicalCaseStore.getUserProgress(req.user.id),
    ]);

    if (!todayCase) {
      return res.json({ case: null, attempt: null });
    }

    const attempt = progress.attempts?.[todayCase.id] || null;
    res.json({
      case: clinicalCaseStore.sanitizeCaseForStudent(todayCase, attempt),
      attempt,
      streak: {
        currentStreak: progress.currentStreak || 0,
        longestStreak: progress.longestStreak || 0,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/clinical-cases/archive?specialty=...&difficulty=...
router.get('/archive', async (req, res) => {
  try {
    const { specialty, difficulty } = req.query;
    const [cases, progress] = await Promise.all([
      clinicalCaseStore.listCases(),
      clinicalCaseStore.getUserProgress(req.user.id),
    ]);

    const visible = cases.filter((c) => {
      if (c.status !== 'published' && c.status !== 'archived' && c.status !== 'scheduled') return false;
      if (specialty && specialty !== 'all' && c.specialty !== specialty) return false;
      if (difficulty && difficulty !== 'all' && c.difficulty !== difficulty) return false;
      return true;
    });

    const today = clinicalCaseStore.todayDateStr();
    const items = visible.map((c) => {
      const attempt = progress.attempts?.[c.id] || null;
      let calendarStatus = 'available';
      if (attempt?.status === 'completed') calendarStatus = 'completed';
      else if (c.status === 'scheduled') calendarStatus = 'upcoming';
      else if (c.publishDate && c.publishDate < today) calendarStatus = 'missed';

      return {
        id: c.id,
        title: c.title,
        specialty: c.specialty,
        difficulty: c.difficulty,
        estimatedMinutes: c.estimatedMinutes,
        publishDate: c.publishDate,
        status: c.status,
        calendarStatus,
        totalQuestions: (c.stages || []).reduce((s, st) => s + (st.questions?.length || 0), 0),
        attempt: attempt
          ? { status: attempt.status, score: attempt.score, accuracy: attempt.accuracy, completedAt: attempt.completedAt }
          : null,
      };
    });

    res.json({ cases: items });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/clinical-cases/my/progress
router.get('/my/progress', async (req, res) => {
  try {
    const [progress, cases] = await Promise.all([
      clinicalCaseStore.getUserProgress(req.user.id),
      clinicalCaseStore.listCases(),
    ]);

    const attempts = Object.values(progress.attempts || {});
    const completed = attempts.filter((a) => a.status === 'completed');
    const avgAccuracy = completed.length
      ? Math.round(completed.reduce((s, a) => s + (a.accuracy || 0), 0) / completed.length)
      : 0;
    const highestScore = completed.length
      ? Math.max(...completed.map((a) => a.score || 0))
      : 0;

    // Specialty breakdown
    const specMap = {};
    for (const a of completed) {
      const c = cases.find((x) => x.id === a.caseId);
      const spec = a.specialty || c?.specialty || 'General';
      if (!specMap[spec]) specMap[spec] = { totalAcc: 0, count: 0 };
      specMap[spec].totalAcc += a.accuracy || 0;
      specMap[spec].count += 1;
    }
    const specList = Object.entries(specMap).map(([specialty, v]) => ({
      specialty,
      avgAccuracy: Math.round(v.totalAcc / v.count),
      count: v.count,
    }));
    specList.sort((a, b) => b.avgAccuracy - a.avgAccuracy);

    res.json({
      totalAttempted: attempts.length,
      totalCompleted: completed.length,
      averageAccuracy: avgAccuracy,
      highestScore,
      currentStreak: progress.currentStreak || 0,
      longestStreak: progress.longestStreak || 0,
      bestSpecialty: specList[0]?.specialty || 'N/A',
      needsImprovement: specList.length > 1 && specList[specList.length - 1].avgAccuracy < 75
        ? specList[specList.length - 1].specialty
        : 'None',
      specialtyStats: specList,
      achievements: progress.achievements || [],
      reminderEnabled: progress.reminderEnabled !== false,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/clinical-cases/my/preferences
router.put('/my/preferences', async (req, res) => {
  try {
    const progress = await clinicalCaseStore.getUserProgress(req.user.id);
    progress.reminderEnabled = Boolean(req.body?.reminderEnabled);
    await clinicalCaseStore.saveUserProgress(req.user.id, progress);
    res.json({ ok: true, reminderEnabled: progress.reminderEnabled });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/clinical-cases/:id
router.get('/:id', async (req, res) => {
  try {
    const cases = await clinicalCaseStore.listCases();
    const caseObj = cases.find((c) => c.id === req.params.id);
    if (!caseObj || (caseObj.status !== 'published' && caseObj.status !== 'archived' && !req.user.isAdmin)) {
      return res.status(404).json({ error: 'Clinical case not found' });
    }
    const progress = await clinicalCaseStore.getUserProgress(req.user.id);
    const attempt = progress.attempts?.[caseObj.id] || null;
    res.json({
      case: clinicalCaseStore.sanitizeCaseForStudent(caseObj, attempt),
      attempt,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/clinical-cases/:id/open
router.post('/:id/open', async (req, res) => {
  try {
    const [analytics, progress] = await Promise.all([
      clinicalCaseStore.getAnalyticsMap(),
      clinicalCaseStore.getUserProgress(req.user.id),
    ]);

    const cid = req.params.id;
    if (!analytics[cid]) analytics[cid] = { opens: 0, completions: 0, totalScore: 0, totalAccuracy: 0, wrongOptionCounts: {} };
    analytics[cid].opens += 1;
    await clinicalCaseStore.saveAnalyticsMap(analytics);

    if (!progress.attempts[cid]) {
      progress.attempts[cid] = {
        caseId: cid,
        status: 'in_progress',
        answers: {},
        startedAt: new Date().toISOString(),
      };
      await clinicalCaseStore.saveUserProgress(req.user.id, progress);
    }

    res.json({ ok: true, attempt: progress.attempts[cid] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/clinical-cases/:id/answer
router.post('/:id/answer', async (req, res) => {
  try {
    const { questionId, selectedIndex } = req.body || {};
    if (!questionId || selectedIndex === undefined) {
      return res.status(400).json({ error: 'questionId and selectedIndex are required' });
    }

    const [cases, progress, analytics] = await Promise.all([
      clinicalCaseStore.listCases(),
      clinicalCaseStore.getUserProgress(req.user.id),
      clinicalCaseStore.getAnalyticsMap(),
    ]);

    const caseObj = cases.find((c) => c.id === req.params.id);
    if (!caseObj) return res.status(404).json({ error: 'Clinical case not found' });

    const existingAttempt = progress.attempts?.[caseObj.id];
    if (existingAttempt?.status === 'completed') {
      return res.status(400).json({ error: 'This case has already been completed. You are in review mode.' });
    }

    let targetQ = null;
    for (const st of caseObj.stages || []) {
      const found = (st.questions || []).find((q) => q.id === questionId);
      if (found) { targetQ = found; break; }
    }
    if (!targetQ) return res.status(404).json({ error: 'Question not found in this case' });

    if (existingAttempt?.answers?.[questionId] !== undefined) {
      return res.status(400).json({ error: 'Answer already submitted for this question' });
    }

    const selIdx = Number(selectedIndex);
    const isCorrect = selIdx === Number(targetQ.correctIndex);

    if (!progress.attempts[caseObj.id]) {
      progress.attempts[caseObj.id] = {
        caseId: caseObj.id,
        status: 'in_progress',
        answers: {},
        startedAt: new Date().toISOString(),
      };
    }
    progress.attempts[caseObj.id].answers[questionId] = {
      selectedIndex: selIdx,
      isCorrect,
      answeredAt: new Date().toISOString(),
    };
    await clinicalCaseStore.saveUserProgress(req.user.id, progress);

    if (!isCorrect) {
      if (!analytics[caseObj.id]) analytics[caseObj.id] = { opens: 1, completions: 0, totalScore: 0, totalAccuracy: 0, wrongOptionCounts: {} };
      const wrongKey = `${questionId}:${targetQ.options?.[selIdx] || selIdx}`;
      analytics[caseObj.id].wrongOptionCounts[wrongKey] = (analytics[caseObj.id].wrongOptionCounts[wrongKey] || 0) + 1;
      await clinicalCaseStore.saveAnalyticsMap(analytics);
    }

    res.json({
      ok: true,
      isCorrect,
      correctIndex: targetQ.correctIndex,
      clinicalReasoning: targetQ.clinicalReasoning,
      wrongOptionsAnalysis: targetQ.wrongOptionsAnalysis,
      clinicalClues: targetQ.clinicalClues,
      examPearls: targetQ.examPearls,
      learningPoint: targetQ.learningPoint,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/clinical-cases/:id/complete
router.post('/:id/complete', async (req, res) => {
  try {
    const { timeTakenSec = 0 } = req.body || {};
    const [cases, progress, analytics] = await Promise.all([
      clinicalCaseStore.listCases(),
      clinicalCaseStore.getUserProgress(req.user.id),
      clinicalCaseStore.getAnalyticsMap(),
    ]);

    const caseObj = cases.find((c) => c.id === req.params.id);
    if (!caseObj) return res.status(404).json({ error: 'Clinical case not found' });

    const attempt = progress.attempts?.[caseObj.id];
    if (attempt?.status === 'completed') {
      return res.json({ ok: true, alreadyCompleted: true, attempt, newlyUnlocked: [] });
    }

    const allQuestions = (caseObj.stages || []).flatMap((st) => st.questions || []);
    const answers = attempt?.answers || {};

    let correctCount = 0;
    let totalScore = 0;
    const skillStats = {};

    for (const q of allQuestions) {
      const ans = answers[q.id];
      const isCorrect = Boolean(ans?.isCorrect);
      if (isCorrect) {
        correctCount++;
        totalScore += Number(q.marks) || 100;
      }
      const skill = q.skillCategory || 'Diagnosis';
      if (!skillStats[skill]) skillStats[skill] = { correct: 0, total: 0 };
      skillStats[skill].total += 1;
      if (isCorrect) skillStats[skill].correct += 1;
    }

    const totalQuestions = allQuestions.length;
    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    // Only include skill breakdown for categories present in the case
    const skillBreakdown = Object.entries(skillStats).map(([skill, v]) => ({
      skill,
      correct: v.correct,
      total: v.total,
      percentage: Math.round((v.correct / v.total) * 100),
    }));

    const completedAttempt = {
      ...(attempt || { caseId: caseObj.id, answers: {}, startedAt: new Date().toISOString() }),
      specialty: caseObj.specialty,
      status: 'completed',
      score: totalScore,
      correctAnswers: correctCount,
      incorrectAnswers: totalQuestions - correctCount,
      totalQuestions,
      accuracy,
      timeTakenSec: Math.max(0, Number(timeTakenSec) || 0),
      skillBreakdown,
      completedAt: new Date().toISOString(),
    };

    progress.attempts[caseObj.id] = completedAttempt;
    const newlyUnlocked = clinicalCaseStore.computeStreakAndAchievements(progress, caseObj, completedAttempt);
    await clinicalCaseStore.saveUserProgress(req.user.id, progress);

    if (!analytics[caseObj.id]) analytics[caseObj.id] = { opens: 1, completions: 0, totalScore: 0, totalAccuracy: 0, wrongOptionCounts: {} };
    analytics[caseObj.id].completions += 1;
    analytics[caseObj.id].totalScore += totalScore;
    analytics[caseObj.id].totalAccuracy += accuracy;
    await clinicalCaseStore.saveAnalyticsMap(analytics);

    // Send completion & achievement notifications
    notificationService.notifySystemEvent({
      userIds: [req.user.id],
      title: `Case Completed: ${accuracy}% Accuracy`,
      message: `You scored ${totalScore} pts on "${caseObj.title}" (${caseObj.specialty}).`,
      type: 'content_updates',
      actionText: 'Review Case',
      actionUrl: '/clinical-case',
      eventKey: `case_done_${caseObj.id}_${req.user.id}`,
    });

    for (const badge of newlyUnlocked) {
      notificationService.notifySystemEvent({
        userIds: [req.user.id],
        title: `Achievement Unlocked: ${badge.badgeTitle}!`,
        message: badge.badgeDescription,
        type: 'content_updates',
        actionText: 'View Profile',
        actionUrl: '/profile',
        eventKey: `badge_${badge.badgeKey}_${req.user.id}`,
      });
    }

    res.json({
      ok: true,
      attempt: completedAttempt,
      newlyUnlocked,
      streak: {
        currentStreak: progress.currentStreak,
        longestStreak: progress.longestStreak,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
