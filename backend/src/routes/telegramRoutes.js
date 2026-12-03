const express = require('express');
const router = express.Router();
const telegramService = require('../services/telegramService');
const { protect, requireActiveSubscription } = require('../middleware/authMiddleware');

// Allow ?token= for HTML <video>/<img src="..."> media tags where Authorization header cannot be attached
function attachQueryToken(req, res, next) {
  if (!req.headers.authorization && req.query?.token) {
    req.headers.authorization = `Bearer ${String(req.query.token)}`;
  }
  next();
}

// GET /api/telegram/status
router.get('/status', protect, async (req, res) => {
  const channel = req.query.channel === 'notes' ? 'notes' : 'default';
  res.json({
    configured: await telegramService.isConfigured(channel),
    channel,
  });
});

// GET /api/telegram/topics
router.get('/topics', protect, requireActiveSubscription, async (req, res) => {
  const channel = req.query.channel === 'notes' ? 'notes' : 'default';
  try {
    if (!(await telegramService.isConfigured(channel))) {
      return res.status(503).json({
        configured: false,
        topics: [],
      });
    }
    const forceRefresh = req.query.refresh === '1';
    const data = await telegramService.getForumTopics({ channel, forceRefresh });
    res.json({ configured: true, ...data });
  } catch (err) {
    console.error('Telegram topics error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/telegram/feed?limit=30&offsetId=0&type=all&topicId=0
router.get('/feed', protect, requireActiveSubscription, async (req, res) => {
  const channel = req.query.channel === 'notes' ? 'notes' : 'default';
  try {
    if (!(await telegramService.isConfigured(channel))) {
      return res.status(503).json({
        configured: false,
        error: channel === 'notes'
          ? 'Study Notes Telegram channel is not configured yet (set TELEGRAM_NOTES_GROUP_ID on the server).'
          : 'Telegram group sync is not configured yet on the server.',
      });
    }

    const topicId = parseInt(req.query.topicId || '0', 10);
    const defaultLimit = topicId > 0 ? '300' : '40';
    const limit = Math.min(parseInt(req.query.limit || defaultLimit, 10), 500);
    const offsetId = parseInt(req.query.offsetId || '0', 10);
    const forceRefresh = req.query.refresh === '1';
    const type = ['all', 'video', 'pdf', 'document', 'note', 'image'].includes(req.query.type)
      ? req.query.type
      : 'all';

    const data = await telegramService.getGroupMedia({ channel, limit, offsetId, type, topicId, forceRefresh });
    res.json({ configured: true, ...data });
  } catch (err) {
    console.error('Telegram feed error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/telegram/stream/:messageId
router.get('/stream/:messageId', attachQueryToken, protect, requireActiveSubscription, async (req, res) => {
  const channel = req.query.channel === 'notes' ? 'notes' : 'default';
  // Allow long-lived video streams (e.g. transcoded lectures) without hitting 30s requestTimeout
  req.setTimeout(0);
  res.setTimeout(0);
  try {
    await telegramService.streamMedia(req.params.messageId, req, res, channel);
  } catch (err) {
    console.error('Telegram stream error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    } else {
      res.end();
    }
  }
});

// GET /api/telegram/thumb/:messageId
router.get('/thumb/:messageId', attachQueryToken, protect, requireActiveSubscription, async (req, res) => {
  const channel = req.query.channel === 'notes' ? 'notes' : 'default';
  try {
    await telegramService.getThumbnail(req.params.messageId, res, channel);
  } catch (err) {
    if (!res.headersSent) res.status(404).end();
  }
});

module.exports = router;
