const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const battleEngine = require('../services/battleEngine');
const battleStore = require('../services/battleStore');
const { supabaseAdmin } = require('../config/supabase');
const { protect, requireActiveSubscription } = require('../middleware/authMiddleware');

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function resolveTopicUuids(subjectId, topicIds = []) {
  const cleanTopics = Array.isArray(topicIds) ? topicIds.filter(Boolean) : [];
  const hasMaster = cleanTopics.some((t) => String(t).startsWith('master-')) || cleanTopics.length === 0;

  if (hasMaster && subjectId && UUID_RE.test(subjectId)) {
    const { data: topics } = await supabaseAdmin
      .from('topics')
      .select('id, title')
      .eq('subject_id', subjectId)
      .not('title', 'ilike', '[BIN]%')
      .order('created_at', { ascending: true });
    return {
      uuids: (topics || []).map((t) => t.id),
      summary: 'Master Topic (All Topics)',
    };
  }

  const uuids = cleanTopics.filter((t) => UUID_RE.test(t));
  if (!uuids.length) return { uuids: [], summary: '' };

  const { data: topicRows } = await supabaseAdmin
    .from('topics')
    .select('id, title')
    .in('id', uuids);
  const summary = (topicRows || []).map((t) => t.title).join(', ');
  return { uuids, summary };
}

// ── Public/Authenticated Battle Config ──
router.get('/config', async (req, res) => {
  try {
    const cfg = await battleStore.getBattleConfig();
    res.json(cfg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Check Supported Question Types for Selected Topics ──
router.get('/question-types', protect, async (req, res) => {
  try {
    const { subjectId, topicIds } = req.query;
    const rawTopics = topicIds ? String(topicIds).split(',').filter(Boolean) : [];
    const { uuids } = await resolveTopicUuids(subjectId, rawTopics);
    const cfg = await battleStore.getBattleConfig();

    if (!uuids.length) {
      return res.json({ supportedTypes: [{ key: 'test_question', label: 'Single Correct MCQ', count: 0 }] });
    }

    const [{ count: testCount }, { count: sitCount }] = await Promise.all([
      supabaseAdmin.from('mcqs').select('*', { count: 'exact', head: true }).in('topic_id', uuids).eq('task_type', 'test_question'),
      supabaseAdmin.from('mcqs').select('*', { count: 'exact', head: true }).in('topic_id', uuids).eq('task_type', 'situational_task'),
    ]);

    const supportedTypes = [];
    if ((testCount || 0) > 0 && cfg.allowedQuestionTypes.includes('test_question')) {
      supportedTypes.push({ key: 'test_question', label: 'Single Correct MCQ', count: testCount });
    }
    if ((sitCount || 0) > 0 && cfg.allowedQuestionTypes.includes('situational_task')) {
      supportedTypes.push({ key: 'situational_task', label: 'Situational / Clinical MCQ', count: sitCount });
    }
    res.json({ supportedTypes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Host Creates Code-Based Battle Room ──
router.post('/create', protect, requireActiveSubscription, async (req, res) => {
  try {
    const cfg = await battleStore.getBattleConfig();
    if (!cfg.enabled) {
      return res.status(403).json({ error: 'Multiplayer Quiz Battles are currently disabled by administrator.' });
    }

    const {
      courseId,
      courseTitle,
      subjectId,
      subjectTitle,
      topicIds,
      topicId,
      questionType = 'test_question',
      taskType,
      questionCount = 10,
      maxPlayers = 10,
      timePerQuestion = 20,
      battleName = '',
      hostName,
      hostAvatar,
      hostGroup,
    } = req.body || {};

    const resolvedType = (questionType || taskType) === 'situational_task' ? 'situational_task' : 'test_question';
    if (!cfg.allowedQuestionTypes.includes(resolvedType)) {
      return res.status(400).json({ error: 'Selected question type is currently disabled.' });
    }

    const cleanMaxPlayers = Number(maxPlayers);
    if (Number.isNaN(cleanMaxPlayers) || cleanMaxPlayers < 2 || cleanMaxPlayers > cfg.maxParticipants) {
      return res.status(400).json({ error: `Maximum participants must be between 2 and ${cfg.maxParticipants}.` });
    }

    const allowedTimers = [10, 15, 20, 30];
    const cleanTimer = allowedTimers.includes(Number(timePerQuestion)) ? Number(timePerQuestion) : 20;

    const cleanQCount = Math.min(cfg.maxQuestions, Math.max(1, Number(questionCount) || 10));
    const inputTopics = Array.isArray(topicIds) && topicIds.length > 0 ? topicIds : (topicId ? [topicId] : []);
    const { uuids, summary } = await resolveTopicUuids(subjectId, inputTopics);

    if (!uuids.length) {
      return res.status(400).json({ error: 'Please select a valid topic or Master Topic.' });
    }

    const { data: rawMcqs, error: mcqErr } = await supabaseAdmin
      .from('mcqs')
      .select('id, question, options, correct_index, explanation, task_type')
      .in('topic_id', uuids)
      .eq('task_type', resolvedType);

    if (mcqErr) throw mcqErr;
    if (!rawMcqs || rawMcqs.length === 0) {
      return res.status(400).json({ error: 'No questions found for the selected topic and question type.' });
    }

    // Build ONE immutable question snapshot with pre-shuffled order & options for ALL participants
    const selectedPool = shuffleArray(rawMcqs).slice(0, Math.min(cleanQCount, rawMcqs.length));
    const snapshotQuestions = selectedPool.map((q, idx) => {
      const origOpts = Array.isArray(q.options) ? [...q.options] : [];
      const correctVal = origOpts[Number(q.correct_index) || 0];
      const shuffledOpts = shuffleArray(origOpts);
      return {
        questionIndex: idx,
        mcqId: q.id,
        question: q.question,
        imageUrl: null,
        options: origOpts,
        shuffledOptions: shuffledOpts,
        shuffledCorrectIndex: Math.max(0, shuffledOpts.indexOf(correctVal)),
        explanation: q.explanation || '',
      };
    });

    const existingSummaries = await battleStore.listRoomSummaries();
    const existingCodes = new Set([
      ...existingSummaries.map((r) => r.code),
      ...Array.from(battleEngine.activeRooms.keys()),
    ]);
    const roomCode = battleStore.generateUniqueCode(existingCodes);

    const displayHostName =
      hostName ||
      req.user.profile?.name ||
      req.user.user_metadata?.full_name ||
      req.user.email?.split('@')[0] ||
      'Host';

    const roomObj = {
      id: crypto.randomUUID(),
      code: roomCode,
      battleName: String(battleName || '').trim() || `${subjectTitle || 'Medical'} Battle`,
      hostUserId: req.user.id,
      hostName: displayHostName,
      courseId: courseId || '',
      courseTitle: courseTitle || '',
      subjectId: subjectId || '',
      subjectTitle: subjectTitle || '',
      topicIds: uuids,
      topicsSummary: summary,
      questionType: resolvedType,
      questionCount: snapshotQuestions.length,
      maxPlayers: cleanMaxPlayers,
      timePerQuestion: cleanTimer,
      visibility: 'private_code',
      status: 'WAITING',
      createdAt: new Date().toISOString(),
      startedAt: null,
      endedAt: null,
    };

    const hostParticipant = {
      userId: req.user.id,
      name: displayHostName,
      avatarUrl: hostAvatar || req.user.profile?.avatar_url || '',
      groupNo: hostGroup || req.user.user_metadata?.hemis_id || '',
      socketId: null,
      isHost: true,
      ready: true,
      score: 0,
      finished: false,
      totalTimeMs: 0,
      answers: {},
      answerTimes: {},
    };

    const roomState = {
      room: roomObj,
      questions: snapshotQuestions,
      participants: [hostParticipant],
      currentQuestionIndex: -1,
      timer: null,
      reviewTimeout: null,
      timeLeft: cleanTimer,
      answersCount: 0,
      phase: 'waiting',
      startTime: null,
      questionStartedAt: null,
      lastRevealedPayload: null,
    };

    battleEngine.activeRooms.set(roomCode, roomState);
    await battleStore.saveRoomRecord({
      room: roomObj,
      questions: snapshotQuestions,
      participants: [hostParticipant],
    });

    res.status(201).json({
      success: true,
      roomCode,
      room: battleEngine.getPublicRoomPayload(roomState),
    });
  } catch (error) {
    console.error('[Battle Create] error:', error);
    res.status(500).json({ error: error.message || 'Failed to create battle room' });
  }
});

// ── Participant Joins Room by Code ──
router.post('/join', protect, requireActiveSubscription, async (req, res) => {
  try {
    const cfg = await battleStore.getBattleConfig();
    if (!cfg.enabled) {
      return res.status(403).json({ error: 'Multiplayer Quiz Battles are currently disabled.' });
    }

    const cleanCode = String(req.body?.code || '').trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 4) {
      return res.status(400).json({ error: 'Please enter a valid battle code.' });
    }

    const name =
      req.body?.name ||
      req.user.profile?.name ||
      req.user.user_metadata?.full_name ||
      req.user.email?.split('@')[0] ||
      'Student';

    const result = await battleEngine.addParticipant(cleanCode, req.user.id, name, null, {
      avatarUrl: req.body?.avatarUrl || req.user.profile?.avatar_url || '',
      groupNo: req.body?.groupNo || req.user.user_metadata?.hemis_id || '',
    });

    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    res.json({
      success: true,
      roomCode: cleanCode,
      room: battleEngine.getPublicRoomPayload(result.state),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Get Room State (Members Only) ──
router.get('/room/:code', protect, async (req, res) => {
  try {
    const state = await battleEngine.getOrLoadRoomState(req.params.code);
    if (!state) return res.status(404).json({ error: 'Battle room not found' });

    const isMember = state.participants.some((p) => p.userId === req.user.id);
    if (!isMember && !req.user.isAdmin) {
      return res.status(403).json({ error: 'You are not authorized to access this room.' });
    }

    res.json({ room: battleEngine.getPublicRoomPayload(state) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Host Kicks Participant ──
router.post('/room/:code/kick', protect, async (req, res) => {
  try {
    const result = await battleEngine.kickParticipant(req.params.code, req.user.id, req.body?.userId);
    if (result.error) return res.status(400).json({ error: result.error });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Participant Leaves Room ──
router.post('/room/:code/leave', protect, async (req, res) => {
  try {
    const result = await battleEngine.leaveRoom(req.params.code, req.user.id);
    if (result.error) return res.status(400).json({ error: result.error });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Host Closes Room ──
router.post('/room/:code/close', protect, async (req, res) => {
  try {
    const result = await battleEngine.closeRoom(req.params.code, req.user.id, false);
    if (result.error) return res.status(400).json({ error: result.error });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Student Permanent Battle History ──
router.get('/history', protect, async (req, res) => {
  try {
    const history = await battleStore.getUserBattleHistory(req.user.id);
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Student Earned Rank-1 Winner Certificates ──
router.get('/certificates', protect, async (req, res) => {
  try {
    const certificates = await battleStore.getUserCertificates(req.user.id);
    res.json({ certificates });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
