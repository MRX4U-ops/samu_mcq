const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const lectureMcqService = require('../services/lectureMcqService');
const libraryStore = require('../services/libraryStore');
const telegramService = require('../services/telegramService');

const router = express.Router();

const aiExplainLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  message: { message: 'Too many AI explanation requests. Please wait a moment.' },
});

// ── Student Endpoints ────────────────────────────────────────────────────────

// GET /api/lecture-mcqs/video/:videoId
router.get('/video/:videoId', protect, async (req, res) => {
  try {
    const data = await lectureMcqService.getStudentVideoPackage(
      req.user.id,
      req.params.videoId,
      req.query
    );
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Failed to load lecture MCQs' });
  }
});

// POST /api/lecture-mcqs/video/:videoId/attempt
router.post('/video/:videoId/attempt', protect, async (req, res) => {
  try {
    const result = await lectureMcqService.recordStudentAttempt(
      req.user.id,
      req.params.videoId,
      req.body || {}
    );
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Failed to record attempt' });
  }
});

// POST /api/lecture-mcqs/video/:videoId/flag
router.post('/video/:videoId/flag', protect, async (req, res) => {
  try {
    const { questionId } = req.body || {};
    if (!questionId) return res.status(400).json({ message: 'questionId is required' });
    const result = await lectureMcqService.toggleStudentFlag(
      req.user.id,
      req.params.videoId,
      questionId
    );
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Failed to toggle flag' });
  }
});

// POST /api/lecture-mcqs/video/:videoId/ai-explain
router.post('/video/:videoId/ai-explain', protect, aiExplainLimiter, async (req, res) => {
  try {
    const { questionId, language, depth, followUp } = req.body || {};
    if (!questionId) return res.status(400).json({ message: 'questionId is required' });
    const result = await lectureMcqService.explainMcqWithAi(req.user.id, req.params.videoId, {
      questionId,
      language: language || 'English',
      depth: depth || 'detailed_mbbs',
      followUp: followUp || '',
    });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message || 'Failed to generate AI explanation' });
  }
});

// ── Admin Endpoints ──────────────────────────────────────────────────────────

// GET /api/lecture-mcqs/admin/videos
router.get('/admin/videos', protect, adminOnly, async (req, res) => {
  try {
    const requestedTopicId = Number(req.query.topicId || 0);
    const [curated, tgTopicsRes, tgFeedRes] = await Promise.all([
      requestedTopicId
        ? Promise.resolve({ items: [] })
        : libraryStore.queryResources({ type: 'video', limit: 200 }, { includeUnpublished: true }).catch(() => ({ items: [] })),
      telegramService.isConfigured() ? telegramService.getForumTopics('default').catch(() => ({ topics: [] })) : Promise.resolve({ topics: [] }),
      telegramService.isConfigured() ? telegramService.getGroupMedia({ channel: 'default', type: 'video', limit: 300, topicId: requestedTopicId }).catch(() => ({ items: [] })) : Promise.resolve({ items: [] }),
    ]);

    const topicNameById = new Map((tgTopicsRes.topics || []).map((t) => [t.id, t.title]));
    const videos = [];
    const seen = new Set();

    for (const item of curated.items || []) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      videos.push({
        videoId: item.id,
        title: item.title,
        subjectName: item.subjectName || item.provider || '',
        courseId: item.courseIds?.[0] || '',
        sourceType: 'library',
      });
    }

    for (const tg of tgFeedRes.items || []) {
      const vid = `tg-${tg.id}`;
      if (seen.has(vid)) continue;
      seen.add(vid);
      const effectiveTopicId = requestedTopicId || tg.topicId || 0;
      videos.push({
        videoId: vid,
        title: tg.title || tg.fileName || `Lecture ${tg.id}`,
        subjectName: topicNameById.get(effectiveTopicId) || '',
        topicId: effectiveTopicId,
        durationSec: tg.duration || 0,
        sourceType: 'telegram',
      });
    }

    res.json({ videos, topics: tgTopicsRes.topics || [] });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to load lecture videos' });
  }
});

// GET /api/lecture-mcqs/admin/video/:videoId
router.get('/admin/video/:videoId', protect, adminOnly, async (req, res) => {
  try {
    const record = await lectureMcqService.getVideoRecord(req.params.videoId, {
      title: req.query.title,
      subjectName: req.query.subjectName,
    });
    res.json(record);
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to load lecture MCQ record' });
  }
});

// PUT /api/lecture-mcqs/admin/video/:videoId/transcript
router.put('/admin/video/:videoId/transcript', protect, adminOnly, async (req, res) => {
  try {
    const { transcriptText, title, subjectName, courseId, analyze = true } = req.body || {};
    if (!transcriptText || !String(transcriptText).trim()) {
      return res.status(400).json({ message: 'transcriptText is required' });
    }
    if (analyze) {
      const updated = await lectureMcqService.analyzeTranscript(req.params.videoId, transcriptText, {
        title,
        subjectName,
        courseId,
        transcriptSource: 'manual',
      });
      return res.json(updated);
    }
    const record = await lectureMcqService.getVideoRecord(req.params.videoId, { title, subjectName, courseId });
    record.transcript = {
      text: String(transcriptText).trim(),
      segments: record.transcript?.segments || [],
      source: 'manual',
      updatedAt: new Date().toISOString(),
    };
    await lectureMcqService.saveVideoRecord(record);
    res.json(record);
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to save transcript' });
  }
});

// POST /api/lecture-mcqs/admin/video/:videoId/analyze (Async transcription + topic map)
router.post('/admin/video/:videoId/analyze', protect, adminOnly, async (req, res) => {
  try {
    const { title, subjectName, channel } = req.body || {};
    const videoId = req.params.videoId;
    const record = await lectureMcqService.getVideoRecord(videoId, { title, subjectName, channel });

    if (record.transcript?.text && req.body?.forceTranscribe !== true) {
      const updated = await lectureMcqService.analyzeTranscript(videoId, record.transcript.text, { title, subjectName });
      return res.json({ status: 'ready', record: updated });
    }

    // Run transcription asynchronously so HTTP request does not time out on long videos
    lectureMcqService.transcribeTelegramVideo(videoId, { title, subjectName, channel }).catch((err) => {
      console.error('[lectureMcqRoutes] async transcribe error:', err.message);
      lectureMcqService.getVideoRecord(videoId).then((r) => {
        r.processingStatus = { state: 'error', step: 'Transcription failed', error: err.message, updatedAt: new Date().toISOString() };
        lectureMcqService.saveVideoRecord(r).catch(() => {});
      }).catch(() => {});
    });

    res.status(202).json({
      status: 'transcribing',
      message: 'Audio transcription & topic map extraction started in background.',
    });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to start lecture analysis' });
  }
});

// POST /api/lecture-mcqs/admin/video/:videoId/generate
router.post('/admin/video/:videoId/generate', protect, adminOnly, async (req, res) => {
  try {
    const result = await lectureMcqService.generateBatchMcqs(req.params.videoId, req.body || {});
    res.json(result);
  } catch (err) {
    const status = /required|empty/i.test(err.message || '') ? 400 : 500;
    res.status(status).json({ message: err.message || 'Failed to generate lecture MCQs' });
  }
});

// POST /api/lecture-mcqs/admin/video/:videoId/pyq-import
router.post('/admin/video/:videoId/pyq-import', protect, adminOnly, async (req, res) => {
  try {
    const { items, autoPublish, bypassTopicCheck, meta } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'items array is required' });
    }
    const result = await lectureMcqService.importVerifiedPyqs(req.params.videoId, items, {
      autoPublish,
      bypassTopicCheck,
      meta,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to import PYQs' });
  }
});

// PUT /api/lecture-mcqs/admin/video/:videoId/mcqs/:mcqId
router.put('/admin/video/:videoId/mcqs/:mcqId', protect, adminOnly, async (req, res) => {
  try {
    const record = await lectureMcqService.getVideoRecord(req.params.videoId);
    const idx = (record.mcqs || []).findIndex((m) => m.id === req.params.mcqId);
    if (idx === -1) return res.status(404).json({ message: 'MCQ not found' });

    const cur = record.mcqs[idx];
    const patch = req.body || {};
    const merged = {
      ...cur,
      ...patch,
      id: cur.id,
      videoId: cur.videoId,
    };

    const val = lectureMcqService.validateMcqStructure(merged);
    if (!val.ok) return res.status(400).json({ message: val.error });

    const relevance = lectureMcqService.scoreTopicRelevance(merged, record);
    const updated = lectureMcqService.normalizeMcqRecord(merged, record, relevance);
    record.mcqs[idx] = updated;
    await lectureMcqService.saveVideoRecord(record);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to update MCQ' });
  }
});

// POST /api/lecture-mcqs/admin/video/:videoId/mcqs/bulk-action
router.post('/admin/video/:videoId/mcqs/bulk-action', protect, adminOnly, async (req, res) => {
  try {
    const { action, ids } = req.body || {};
    const record = await lectureMcqService.getVideoRecord(req.params.videoId);
    const targetSet = Array.isArray(ids) && ids.length > 0 ? new Set(ids) : null;

    if (action === 'delete') {
      record.mcqs = (record.mcqs || []).filter((m) => (targetSet ? !targetSet.has(m.id) : false));
    } else {
      const nextStatus =
        action === 'publish'
          ? 'published'
          : action === 'approve'
            ? 'approved'
            : action === 'unpublish'
              ? 'approved'
              : action === 'reject'
                ? 'rejected'
                : null;
      if (!nextStatus) return res.status(400).json({ message: 'Invalid bulk action' });

      record.mcqs = (record.mcqs || []).map((m) => {
        if (targetSet && !targetSet.has(m.id)) return m;
        if (!targetSet && nextStatus === 'published' && m.reviewStatus === 'rejected') return m;
        return { ...m, reviewStatus: nextStatus, updatedAt: new Date().toISOString() };
      });
    }

    await lectureMcqService.saveVideoRecord(record);
    res.json({ ok: true, total: record.mcqs.length, mcqs: record.mcqs });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Bulk action failed' });
  }
});

// DELETE /api/lecture-mcqs/admin/video/:videoId/mcqs/:mcqId
router.delete('/admin/video/:videoId/mcqs/:mcqId', protect, adminOnly, async (req, res) => {
  try {
    const record = await lectureMcqService.getVideoRecord(req.params.videoId);
    const before = (record.mcqs || []).length;
    record.mcqs = (record.mcqs || []).filter((m) => m.id !== req.params.mcqId);
    if (record.mcqs.length === before) return res.status(404).json({ message: 'MCQ not found' });
    await lectureMcqService.saveVideoRecord(record);
    res.json({ ok: true, total: record.mcqs.length });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to delete MCQ' });
  }
});

module.exports = router;
