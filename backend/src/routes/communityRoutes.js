const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const communityStore = require('../services/communityStore');

// Publicly streamable attachment image (key is unguessable random hex)
router.get('/attachment', async (req, res) => {
  try {
    const key = String(req.query.key || '');
    const { buffer, mime } = await communityStore.getAttachmentStream(key);
    res.set('Content-Type', mime);
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// All remaining Community Hub endpoints require authenticated student/user
router.use(protect);

router.get('/feed', async (req, res) => {
  try {
    const data = await communityStore.listFeed(req.user.id, req.query);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/sidebar', async (req, res) => {
  try {
    const data = await communityStore.getSidebarData(req.user.id);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/posts/:id', async (req, res) => {
  try {
    const data = await communityStore.getPostDetail(req.params.id, req.user.id);
    res.json(data);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

router.post('/posts', async (req, res) => {
  try {
    const post = await communityStore.createPost(req.user, req.body);
    res.status(201).json(post);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/posts/:id', async (req, res) => {
  try {
    const post = await communityStore.updateOwnPost(req.params.id, req.user, req.body);
    res.json(post);
  } catch (err) {
    const code = err.message.includes('only edit') ? 403 : 400;
    res.status(code).json({ error: err.message });
  }
});

router.delete('/posts/:id', async (req, res) => {
  try {
    const out = await communityStore.deleteOwnPost(req.params.id, req.user);
    res.json(out);
  } catch (err) {
    const code = err.message.includes('only delete') ? 403 : 400;
    res.status(code).json({ error: err.message });
  }
});

router.post('/posts/:id/react', async (req, res) => {
  try {
    const out = await communityStore.toggleReaction(req.params.id, req.user.id);
    res.json(out);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/posts/:id/vote', async (req, res) => {
  try {
    const out = await communityStore.toggleFeatureVote(req.params.id, req.user.id);
    res.json(out);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/posts/:id/comments', async (req, res) => {
  try {
    const comment = await communityStore.addComment(req.params.id, req.user, req.body);
    res.status(201).json(comment);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/comments/:id', async (req, res) => {
  try {
    const comment = await communityStore.updateOwnComment(req.params.id, req.user.id, req.body?.content);
    res.json(comment);
  } catch (err) {
    const code = err.message.includes('only edit') ? 403 : 400;
    res.status(code).json({ error: err.message });
  }
});

router.delete('/comments/:id', async (req, res) => {
  try {
    const out = await communityStore.deleteOwnComment(req.params.id, req.user.id);
    res.json(out);
  } catch (err) {
    const code = err.message.includes('only delete') ? 403 : 400;
    res.status(code).json({ error: err.message });
  }
});

router.post('/comments/:id/like', async (req, res) => {
  try {
    const out = await communityStore.toggleCommentLike(req.params.id, req.user.id);
    res.json(out);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/reports', async (req, res) => {
  try {
    const report = await communityStore.submitReport(req.user, req.body);
    res.status(201).json(report);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/block', async (req, res) => {
  try {
    const out = await communityStore.toggleBlockUser(req.user.id, req.body?.targetUserId);
    res.json(out);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/profile/:userId', async (req, res) => {
  try {
    const profile = await communityStore.getStudentCommunityProfile(req.params.userId);
    res.json(profile);
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

module.exports = router;
