const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { protect } = require('../middleware/authMiddleware');
const bookmarkStore = require('../services/bookmarkStore');

const router = express.Router();

// Dedicated rate limiter for bookmark mutations (prevents abuse/spamming)
const bookmarkLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
  message: { message: 'Too many bookmark requests. Please slow down.' },
});

// All bookmark routes require verified JWT
router.use(protect);
router.use(bookmarkLimiter);

function handleErr(res, err) {
  const status = err.status || 500;
  return res.status(status).json({ message: err.message || 'Bookmark service error' });
}

// GET /api/bookmarks — Full vault (bookmarks, folders, counts, search/filter/sort)
router.get('/', async (req, res) => {
  try {
    const vault = await bookmarkStore.getVault(req.user.id, {
      category: req.query.category,
      folderId: req.query.folderId,
      search: req.query.search,
      priorityOnly: req.query.priorityOnly,
      sort: req.query.sort,
    });
    res.json(vault);
  } catch (err) {
    handleErr(res, err);
  }
});

// POST /api/bookmarks — Add a bookmark (idempotent duplicate protection)
router.post('/', async (req, res) => {
  try {
    const result = await bookmarkStore.addBookmark(req.user.id, req.body || {});
    res.status(result.created ? 201 : 200).json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

// POST /api/bookmarks/toggle — Toggle save/unsave by (content_type, content_id)
router.post('/toggle', async (req, res) => {
  try {
    const result = await bookmarkStore.toggleBookmark(req.user.id, req.body || {});
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

// POST /api/bookmarks/bulk — Bulk delete, move to folder, or clear all
router.post('/bulk', async (req, res) => {
  try {
    const result = await bookmarkStore.bulkAction(req.user.id, req.body || {});
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

// PATCH /api/bookmarks/:id — Update folder, personal_note, or is_priority
router.patch('/:id', async (req, res) => {
  try {
    const updated = await bookmarkStore.updateBookmark(req.user.id, req.params.id, req.body || {});
    res.json({ bookmark: updated });
  } catch (err) {
    handleErr(res, err);
  }
});

// DELETE /api/bookmarks/:id — Delete a single bookmark
router.delete('/:id', async (req, res) => {
  try {
    const result = await bookmarkStore.deleteBookmark(req.user.id, req.params.id);
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

// ── Folder Management ────────────────────────────────────────────────────────

// POST /api/bookmarks/folders — Create custom folder
router.post('/folders', async (req, res) => {
  try {
    const folder = await bookmarkStore.createFolder(req.user.id, req.body?.name);
    res.status(201).json({ folder });
  } catch (err) {
    handleErr(res, err);
  }
});

// PATCH /api/bookmarks/folders/:folderId — Rename custom folder
router.patch('/folders/:folderId', async (req, res) => {
  try {
    const folder = await bookmarkStore.renameFolder(
      req.user.id,
      req.params.folderId,
      req.body?.name
    );
    res.json({ folder });
  } catch (err) {
    handleErr(res, err);
  }
});

// DELETE /api/bookmarks/folders/:folderId — Safely delete custom folder (moves items to General)
router.delete('/folders/:folderId', async (req, res) => {
  try {
    const result = await bookmarkStore.deleteFolder(req.user.id, req.params.folderId);
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

module.exports = router;
