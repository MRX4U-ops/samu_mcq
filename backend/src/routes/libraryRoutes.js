const express = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { supabaseAdmin } = require('../config/supabase');
const libraryStore = require('../services/libraryStore');
const clinicalCaseStore = require('../services/clinicalCaseStore');

const router = express.Router();

const progressLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  keyGenerator: (req) => req.user?.id || ipKeyGenerator(req.ip),
});

async function checkUserSubscribed(user) {
  if (!user?.id) return false;
  if (user.role === 'admin' || user.role === 'super_admin') return true;
  if (!supabaseAdmin) return false;
  try {
    const { data } = await supabaseAdmin
      .from('profiles')
      .select('subscription_status, subscription_end_date, role')
      .eq('id', user.id)
      .maybeSingle();
    if (!data) return false;
    if (data.role === 'admin' || data.role === 'super_admin') return true;
    if (data.subscription_status === 'active') {
      if (!data.subscription_end_date) return true;
      return new Date(data.subscription_end_date) > new Date();
    }
    return false;
  } catch {
    return false;
  }
}

function handleErr(res, err) {
  return res.status(err.status || 500).json({ message: err.message || 'Library error' });
}

// ── Student Endpoints ────────────────────────────────────────────────────────

router.get('/categories', protect, async (req, res) => {
  try {
    const categories = await libraryStore.getCategories({ includeInactive: false });
    res.json({ categories });
  } catch (err) {
    handleErr(res, err);
  }
});

router.get('/resources', protect, async (req, res) => {
  try {
    const data = await libraryStore.queryResources(req.query, { includeUnpublished: false });
    res.json(data);
  } catch (err) {
    handleErr(res, err);
  }
});

router.get('/resources/:id', protect, async (req, res) => {
  try {
    const isSubscribed = await checkUserSubscribed(req.user);
    const result = await libraryStore.getResourceWithRelated(req.params.id, {
      isSubscribed,
      includeUnpublished: false,
    });
    if (!result) return res.status(404).json({ message: 'Resource not found' });

    if (result.resource.isPremium && !isSubscribed) {
      return res.status(403).json({
        message: 'Active Pro subscription required to access this premium resource.',
        requiresUpgrade: true,
        resource: {
          ...result.resource,
          sourceUrl: '', // Never leak premium stream URL to unsubscribed users
          subtitleUrl: '',
        },
      });
    }

    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

router.get('/by-topic/:topicId', protect, async (req, res) => {
  try {
    const data = await libraryStore.getResourcesByTopic(req.params.topicId);
    res.json(data);
  } catch (err) {
    handleErr(res, err);
  }
});

router.get('/progress', protect, async (req, res) => {
  try {
    const items = await libraryStore.getUserProgress(req.user.id);
    const continueLearning = items.filter((p) => !p.completed && p.lastPosition > 0).slice(0, 10);
    const recentlyWatched = items.slice(0, 12);
    res.json({ items, continueLearning, recentlyWatched });
  } catch (err) {
    handleErr(res, err);
  }
});

router.post('/progress', protect, progressLimiter, async (req, res) => {
  try {
    const entry = await libraryStore.saveUserProgress(req.user.id, req.body || {});
    res.json({ entry });
  } catch (err) {
    handleErr(res, err);
  }
});

// ── Admin Endpoints ──────────────────────────────────────────────────────────

router.get('/admin/categories', protect, adminOnly, async (req, res) => {
  try {
    const categories = await libraryStore.getCategories({ includeInactive: true });
    res.json({ categories });
  } catch (err) {
    handleErr(res, err);
  }
});

router.post('/admin/categories', protect, adminOnly, async (req, res) => {
  try {
    const category = await libraryStore.createCategory(req.body || {});
    res.status(201).json({ category });
  } catch (err) {
    handleErr(res, err);
  }
});

router.patch('/admin/categories/reorder', protect, adminOnly, async (req, res) => {
  try {
    const categories = await libraryStore.reorderCategories(req.body?.orderedIds || []);
    res.json({ categories });
  } catch (err) {
    handleErr(res, err);
  }
});

router.patch('/admin/categories/:id', protect, adminOnly, async (req, res) => {
  try {
    const category = await libraryStore.updateCategory(req.params.id, req.body || {});
    res.json({ category });
  } catch (err) {
    handleErr(res, err);
  }
});

router.delete('/admin/categories/:id', protect, adminOnly, async (req, res) => {
  try {
    const result = await libraryStore.deleteCategory(req.params.id);
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

router.get('/admin/resources', protect, adminOnly, async (req, res) => {
  try {
    const data = await libraryStore.queryResources(req.query, { includeUnpublished: true });
    res.json(data);
  } catch (err) {
    handleErr(res, err);
  }
});

router.post('/admin/resources', protect, adminOnly, async (req, res) => {
  try {
    const resource = await libraryStore.createResource(req.body || {});
    res.status(201).json({ resource });
  } catch (err) {
    handleErr(res, err);
  }
});

router.patch('/admin/resources/:id', protect, adminOnly, async (req, res) => {
  try {
    const resource = await libraryStore.updateResource(req.params.id, req.body || {});
    res.json({ resource });
  } catch (err) {
    handleErr(res, err);
  }
});

router.delete('/admin/resources/:id', protect, adminOnly, async (req, res) => {
  try {
    const result = await libraryStore.deleteResource(req.params.id);
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

// Relationship Picker Search (no manual IDs needed in Admin Panel)
router.get('/admin/picker', protect, adminOnly, async (req, res) => {
  try {
    const type = String(req.query.type || 'topics').toLowerCase();
    const q = String(req.query.q || '').trim().toLowerCase();
    const subjectId = String(req.query.subjectId || '').trim();
    const courseId = String(req.query.courseId || '').trim();

    if (type === 'courses' && supabaseAdmin) {
      const { data } = await supabaseAdmin.from('courses').select('id, title').order('title');
      return res.json({ items: data || [] });
    }

    if (type === 'subjects' && supabaseAdmin) {
      let qry = supabaseAdmin.from('subjects').select('id, title, course_id').not('title', 'ilike', '[BIN]%');
      if (courseId) qry = qry.eq('course_id', courseId);
      const { data } = await qry.order('title');
      const items = (data || []).filter((s) => !q || s.title.toLowerCase().includes(q));
      return res.json({ items });
    }

    if (type === 'topics' && supabaseAdmin) {
      let qry = supabaseAdmin.from('topics').select('id, title, subject_id').not('title', 'ilike', '[BIN]%');
      if (subjectId) qry = qry.eq('subject_id', subjectId);
      if (q) qry = qry.ilike('title', `%${q}%`);
      const { data } = await qry.limit(50);
      return res.json({ items: data || [] });
    }

    if (type === 'mcqs' && supabaseAdmin) {
      let qry = supabaseAdmin.from('mcqs').select('id, question, topic_id, task_type');
      if (q) qry = qry.ilike('question', `%${q}%`);
      const { data } = await qry.limit(40);
      return res.json({ items: data || [] });
    }

    if (type === 'resources') {
      const data = await libraryStore.queryResources({ search: q, limit: 40 }, { includeUnpublished: true });
      return res.json({ items: data.items });
    }

    if (type === 'cases') {
      const allCases = await clinicalCaseStore.listCases();
      const items = (allCases || [])
        .filter((c) => !q || c.title?.toLowerCase().includes(q) || c.specialty?.toLowerCase().includes(q))
        .slice(0, 40)
        .map((c) => ({ id: c.id, title: c.title, specialty: c.specialty }));
      return res.json({ items });
    }

    res.json({ items: [] });
  } catch (err) {
    handleErr(res, err);
  }
});

module.exports = router;
