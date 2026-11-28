const express = require('express');
const router = express.Router();
const { supabaseAdmin } = require('../config/supabase');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

// GET /api/notifications?page=1&limit=20&type=all&unreadOnly=false
router.get('/', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;
    const type = req.query.type;
    const unreadOnly = req.query.unreadOnly === 'true';

    let query = supabaseAdmin
      .from('notifications')
      .select('*', { count: 'exact' })
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (type && type !== 'all') {
      query = query.eq('type', type);
    }
    if (unreadOnly) {
      query = query.eq('is_read', false);
    }

    const [{ data, count, error }, { count: unreadCount }] = await Promise.all([
      query,
      supabaseAdmin
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', req.user.id)
        .eq('is_read', false),
    ]);

    if (error) throw error;

    res.json({
      notifications: data || [],
      total: count || 0,
      unreadCount: unreadCount || 0,
      page,
      limit,
      hasMore: offset + (data?.length || 0) < (count || 0),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/notifications/unread-count
router.get('/unread-count', async (req, res) => {
  try {
    const { count, error } = await supabaseAdmin
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', req.user.id)
      .eq('is_read', false);

    if (error) throw error;
    res.json({ unreadCount: count || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user.id)
      .eq('is_read', false);

    if (error) throw error;
    res.json({ ok: true, unreadCount: 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req, res) => {
  try {
    const { data: existing } = await supabaseAdmin
      .from('notifications')
      .select('id, data')
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (!existing) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    const updatedData = { ...(existing.data || {}), readAt: new Date().toISOString() };
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .update({ is_read: true, data: updatedData })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .single();

    if (error) throw error;
    res.json({ ok: true, notification: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/notifications/clear-all
router.delete('/clear-all', async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('notifications')
      .delete()
      .eq('user_id', req.user.id);

    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/notifications/:id
router.delete('/:id', async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .from('notifications')
      .delete()
      .eq('id', req.params.id)
      .eq('user_id', req.user.id);

    if (error) throw error;
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/notifications/register-device
router.post('/register-device', async (req, res) => {
  try {
    const { token, platform, deviceId } = req.body || {};
    if (!token || !String(token).trim()) {
      return res.status(400).json({ error: 'FCM token is required' });
    }

    const cleanToken = String(token).trim();
    const cleanPlatform = String(platform || 'android').trim().toLowerCase();
    const cleanDevice = deviceId ? String(deviceId).trim() : 'Mobile Device';

    const { data: existing } = await supabaseAdmin
      .from('device_tokens')
      .select('id')
      .eq('user_id', req.user.id)
      .eq('fcm_token', cleanToken)
      .maybeSingle();

    if (existing) {
      await supabaseAdmin
        .from('device_tokens')
        .update({ os: cleanPlatform, device_name: cleanDevice, last_seen: new Date().toISOString() })
        .eq('id', existing.id);
    } else {
      const { error } = await supabaseAdmin.from('device_tokens').insert({
        user_id: req.user.id,
        fcm_token: cleanToken,
        os: cleanPlatform,
        device_name: cleanDevice,
        last_seen: new Date().toISOString(),
      });
      if (error) throw error;
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
