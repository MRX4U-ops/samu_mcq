const crypto = require('crypto');
const axios = require('axios');
const { supabaseAdmin } = require('../config/supabase');
const env = require('../config/env');

const STATE_BUCKET = 'system-state';
const CAMPAIGNS_FILE = 'notifications/campaigns.json';

const VALID_TYPES = [
  'announcements',
  'content_updates',
  'subscription',
  'quiz_battle',
  'account_security',
];

const VALID_TARGET_TYPES = ['all', 'selected_users', 'course', 'subscription_status'];

// ── Optional Firebase Admin SDK initialization ──
let firebaseMessaging = null;
function getFirebaseMessaging() {
  if (firebaseMessaging !== null) return firebaseMessaging || null;
  try {
    if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
      firebaseMessaging = false;
      return null;
    }
    const admin = require('firebase-admin');
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: env.FIREBASE_PROJECT_ID,
          clientEmail: env.FIREBASE_CLIENT_EMAIL,
          privateKey: env.FIREBASE_PRIVATE_KEY,
        }),
      });
    }
    firebaseMessaging = admin.messaging();
    console.log('✅ Firebase Admin Messaging initialized');
    return firebaseMessaging;
  } catch (err) {
    console.warn('⚠️ Firebase Admin init skipped:', err.message);
    firebaseMessaging = false;
    return null;
  }
}

// ── Storage helpers for campaigns ──
let bucketReady = null;
async function ensureStateBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      try {
        const { data: existing } = await supabaseAdmin.storage.listBuckets();
        const names = new Set((existing || []).map((b) => b.name));
        if (!names.has(STATE_BUCKET)) {
          await supabaseAdmin.storage.createBucket(STATE_BUCKET, {
            public: false,
            fileSizeLimit: 5 * 1024 * 1024,
            allowedMimeTypes: ['application/json'],
          });
        }
      } catch (e) {
        console.warn('[notificationService] ensureStateBucket:', e.message);
      }
    })();
  }
  return bucketReady;
}

async function readCampaigns() {
  await ensureStateBucket();
  try {
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from(STATE_BUCKET)
      .createSignedUrl(CAMPAIGNS_FILE, 30);
    if (!signErr && signed?.signedUrl) {
      const sep = signed.signedUrl.includes('?') ? '&' : '?';
      const resp = await axios.get(`${signed.signedUrl}${sep}_cb=${Date.now()}`, {
        timeout: 8000,
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (Array.isArray(resp.data)) return resp.data;
    }
    const { data, error } = await supabaseAdmin.storage.from(STATE_BUCKET).download(CAMPAIGNS_FILE);
    if (error || !data) return [];
    const parsed = JSON.parse(await data.text());
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeCampaigns(campaigns) {
  await ensureStateBucket();
  const payload = Buffer.from(JSON.stringify(campaigns, null, 2), 'utf8');
  const { error } = await supabaseAdmin.storage.from(STATE_BUCKET).upload(CAMPAIGNS_FILE, payload, {
    contentType: 'application/json',
    upsert: true,
  });
  if (error) throw error;
}

// ── Resolve Target User IDs ──
async function resolveTargetUserIds(targetType = 'all', targetIds = []) {
  const cleanIds = Array.isArray(targetIds) ? targetIds.map((x) => String(x).trim()).filter(Boolean) : [];

  if (targetType === 'selected_users') {
    return [...new Set(cleanIds)];
  }

  if (targetType === 'course') {
    if (!cleanIds.length) return [];
    // Support course_year in profiles or course title/number match
    const { data: profiles } = await supabaseAdmin.from('profiles').select('id, course_year');
    const wanted = new Set(cleanIds.map((x) => x.toLowerCase()));
    return (profiles || [])
      .filter((p) => p.course_year && wanted.has(String(p.course_year).toLowerCase()))
      .map((p) => p.id);
  }

  if (targetType === 'subscription_status') {
    const wanted = new Set(cleanIds.map((x) => x.toLowerCase()));
    const [{ data: profiles }, { data: subs }] = await Promise.all([
      supabaseAdmin.from('profiles').select('id'),
      supabaseAdmin.from('subscriptions').select('user_id, status, end_date'),
    ]);
    const now = new Date();
    const activeSet = new Set();
    const expiredSet = new Set();
    for (const s of subs || []) {
      if (s.status === 'active' && s.end_date && new Date(s.end_date) > now) {
        activeSet.add(s.user_id);
      } else if (s.status === 'expired' || (s.end_date && new Date(s.end_date) <= now)) {
        expiredSet.add(s.user_id);
      }
    }
    return (profiles || [])
      .filter((p) => {
        if (wanted.has('active') && activeSet.has(p.id)) return true;
        if (wanted.has('expired') && !activeSet.has(p.id) && expiredSet.has(p.id)) return true;
        if (wanted.has('free') && !activeSet.has(p.id) && !expiredSet.has(p.id)) return true;
        return false;
      })
      .map((p) => p.id);
  }

  // Default: all active profiles
  const { data: profiles } = await supabaseAdmin.from('profiles').select('id');
  return (profiles || []).map((p) => p.id);
}

// ── Push Delivery via FCM ──
async function sendPushToUsers(userIds, payload) {
  const messaging = getFirebaseMessaging();
  if (!messaging || !userIds.length) {
    return { sent: 0, failed: 0, skipped: !messaging };
  }

  try {
    const { data: tokensRows } = await supabaseAdmin
      .from('device_tokens')
      .select('id, user_id, fcm_token')
      .in('user_id', userIds);

    const validRows = (tokensRows || []).filter((r) => r.fcm_token);
    if (!validRows.length) return { sent: 0, failed: 0, skipped: false };

    let sent = 0;
    let failed = 0;
    const invalidTokenIds = [];

    // Send in chunks of 450 (FCM limit is 500)
    for (let i = 0; i < validRows.length; i += 450) {
      const chunk = validRows.slice(i, i + 450);
      const res = await messaging.sendEachForMulticast({
        tokens: chunk.map((r) => r.fcm_token),
        notification: {
          title: payload.title,
          body: payload.body,
          ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
        },
        data: {
          type: String(payload.type || 'announcements'),
          actionUrl: String(payload.actionUrl || '/notifications'),
          campaignId: String(payload.campaignId || ''),
        },
        android: {
          priority: 'high',
          notification: {
            channelId: 'samu_high_priority',
            priority: 'high',
            sound: 'default',
          },
        },
      });

      res.responses.forEach((resp, idx) => {
        if (resp.success) {
          sent++;
        } else {
          failed++;
          const code = resp.error?.code || '';
          if (
            code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token'
          ) {
            invalidTokenIds.push(chunk[idx].id);
          }
        }
      });
    }

    if (invalidTokenIds.length > 0) {
      await supabaseAdmin.from('device_tokens').delete().in('id', invalidTokenIds);
    }

    return { sent, failed, skipped: false };
  } catch (err) {
    console.error('[notificationService] FCM send error:', err.message);
    return { sent: 0, failed: userIds.length, skipped: false };
  }
}

// ── Deliver In-App + Push Notification to Specific Users (with Deduplication) ──
async function deliverToUsers({
  userIds,
  title,
  message,
  type = 'announcements',
  imageUrl = '',
  actionText = '',
  actionUrl = '',
  campaignId = null,
  eventKey = null,
}) {
  const uniqueIds = [...new Set((userIds || []).filter(Boolean))];
  if (!uniqueIds.length) {
    return { totalRecipients: 0, totalDelivered: 0, failedDeliveries: 0 };
  }

  const safeType = VALID_TYPES.includes(type) ? type : 'announcements';
  const nowIso = new Date().toISOString();

  // Deduplicate existing deliveries for same campaignId or eventKey
  let alreadySentUserIds = new Set();
  if (campaignId) {
    const { data: existing } = await supabaseAdmin
      .from('notifications')
      .select('user_id')
      .eq('data->>campaignId', String(campaignId));
    alreadySentUserIds = new Set((existing || []).map((r) => r.user_id));
  } else if (eventKey) {
    const { data: existing } = await supabaseAdmin
      .from('notifications')
      .select('user_id')
      .in('user_id', uniqueIds)
      .eq('data->>eventKey', String(eventKey));
    alreadySentUserIds = new Set((existing || []).map((r) => r.user_id));
  }

  const pendingIds = uniqueIds.filter((uid) => !alreadySentUserIds.has(uid));
  if (!pendingIds.length) {
    return { totalRecipients: uniqueIds.length, totalDelivered: 0, failedDeliveries: 0 };
  }

  let totalDelivered = 0;
  let failedDeliveries = 0;

  for (let i = 0; i < pendingIds.length; i += 200) {
    const batch = pendingIds.slice(i, i + 200).map((uid) => ({
      user_id: uid,
      title: String(title).trim(),
      body: String(message).trim(),
      type: safeType,
      is_read: false,
      data: {
        ...(campaignId ? { campaignId } : {}),
        ...(eventKey ? { eventKey } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        ...(actionText ? { actionText } : {}),
        ...(actionUrl ? { actionUrl } : {}),
        deliveredAt: nowIso,
      },
    }));

    const { error } = await supabaseAdmin.from('notifications').insert(batch);
    if (error) {
      console.error('[notificationService] Insert batch error:', error.message);
      failedDeliveries += batch.length;
    } else {
      totalDelivered += batch.length;
    }
  }

  // Fire FCM push asynchronously (non-blocking if unconfigured)
  const pushResult = await sendPushToUsers(pendingIds, {
    title,
    body: message,
    type: safeType,
    imageUrl,
    actionUrl,
    campaignId,
  });

  return {
    totalRecipients: uniqueIds.length,
    totalDelivered,
    failedDeliveries,
    pushSent: pushResult.sent,
    pushFailed: pushResult.failed,
  };
}

// ── Safe System Event Notification Helper ──
async function notifySystemEvent({
  userIds,
  targetAll = false,
  title,
  message,
  type = 'announcements',
  actionText = '',
  actionUrl = '',
  eventKey = null,
}) {
  try {
    const recipients = targetAll ? await resolveTargetUserIds('all') : userIds;
    if (!recipients || !recipients.length) return null;
    return await deliverToUsers({
      userIds: recipients,
      title,
      message,
      type,
      actionText,
      actionUrl,
      eventKey,
    });
  } catch (err) {
    console.warn('[notifySystemEvent] non-fatal error:', err.message);
    return null;
  }
}

// ── Admin Campaign CRUD & Lifecycle ──
async function createCampaign(payload, adminUser) {
  const title = String(payload.title || '').trim();
  const message = String(payload.message || '').trim();
  if (!title || !message) {
    const err = new Error('Title and message are required');
    err.status = 400;
    throw err;
  }

  const type = VALID_TYPES.includes(payload.type) ? payload.type : 'announcements';
  const targetType = VALID_TARGET_TYPES.includes(payload.targetType) ? payload.targetType : 'all';
  const targetIds = Array.isArray(payload.targetIds) ? payload.targetIds : [];
  const mode = payload.mode || (payload.scheduledAt ? 'scheduled' : 'draft');
  const nowIso = new Date().toISOString();

  const campaign = {
    id: crypto.randomUUID(),
    title,
    message,
    type,
    imageUrl: payload.imageUrl ? String(payload.imageUrl).trim() : '',
    actionText: payload.actionText ? String(payload.actionText).trim() : '',
    actionUrl: payload.actionUrl ? String(payload.actionUrl).trim() : '',
    targetType,
    targetIds,
    scheduledAt: payload.scheduledAt || null,
    publishedAt: null,
    createdBy: adminUser?.email || adminUser?.id || 'admin',
    status: mode === 'publish' ? 'published' : mode === 'scheduled' ? 'scheduled' : 'draft',
    stats: {
      totalRecipients: 0,
      totalDelivered: 0,
      failedDeliveries: 0,
      pushSent: 0,
      pushFailed: 0,
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (mode === 'publish') {
    const userIds = await resolveTargetUserIds(targetType, targetIds);
    const delivery = await deliverToUsers({
      userIds,
      title: campaign.title,
      message: campaign.message,
      type: campaign.type,
      imageUrl: campaign.imageUrl,
      actionText: campaign.actionText,
      actionUrl: campaign.actionUrl,
      campaignId: campaign.id,
    });
    campaign.publishedAt = new Date().toISOString();
    campaign.stats = delivery;
  }

  const campaigns = await readCampaigns();
  campaigns.unshift(campaign);
  await writeCampaigns(campaigns);
  return campaign;
}

async function listCampaigns(filters = {}) {
  const campaigns = await readCampaigns();
  const { category, status, fromDate, toDate, search } = filters;

  // Fetch read/unread counts across all campaign notifications
  const { data: notifRows } = await supabaseAdmin
    .from('notifications')
    .select('is_read, data')
    .not('data->>campaignId', 'is', null);

  const readCounts = {};
  for (const row of notifRows || []) {
    const cid = row.data?.campaignId;
    if (!cid) continue;
    if (!readCounts[cid]) readCounts[cid] = { total: 0, read: 0 };
    readCounts[cid].total++;
    if (row.is_read) readCounts[cid].read++;
  }

  const enriched = campaigns.map((c) => {
    const rc = readCounts[c.id] || { total: c.stats?.totalDelivered || 0, read: 0 };
    const delivered = Math.max(c.stats?.totalDelivered || 0, rc.total);
    const read = rc.read;
    const unread = Math.max(0, delivered - read);
    const readPct = delivered > 0 ? Math.round((read / delivered) * 100) : 0;
    return {
      ...c,
      analytics: {
        totalRecipients: c.stats?.totalRecipients || delivered,
        totalDelivered: delivered,
        failedDeliveries: c.stats?.failedDeliveries || 0,
        totalRead: read,
        totalUnread: unread,
        readPercentage: readPct,
      },
    };
  });

  const filtered = enriched.filter((c) => {
    if (category && category !== 'all' && c.type !== category) return false;
    if (status && status !== 'all' && c.status !== status) return false;
    if (fromDate && new Date(c.createdAt) < new Date(fromDate)) return false;
    if (toDate && new Date(c.createdAt) > new Date(toDate + 'T23:59:59.999Z')) return false;
    if (search) {
      const q = String(search).toLowerCase();
      if (!c.title.toLowerCase().includes(q) && !c.message.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const summary = {
    totalCreated: enriched.length,
    totalRecipients: enriched.reduce((s, c) => s + (c.analytics.totalRecipients || 0), 0),
    totalDelivered: enriched.reduce((s, c) => s + (c.analytics.totalDelivered || 0), 0),
    totalRead: enriched.reduce((s, c) => s + (c.analytics.totalRead || 0), 0),
    totalUnread: enriched.reduce((s, c) => s + (c.analytics.totalUnread || 0), 0),
    scheduledCount: enriched.filter((c) => c.status === 'scheduled').length,
    failedDeliveries: enriched.reduce((s, c) => s + (c.analytics.failedDeliveries || 0), 0),
  };
  summary.readPercentage = summary.totalDelivered > 0
    ? Math.round((summary.totalRead / summary.totalDelivered) * 100)
    : 0;

  return { campaigns: filtered, summary };
}

async function getCampaignById(id) {
  const campaigns = await readCampaigns();
  const c = campaigns.find((x) => x.id === id);
  if (!c) return null;
  const { data: rows } = await supabaseAdmin
    .from('notifications')
    .select('id, user_id, is_read, data, created_at')
    .eq('data->>campaignId', id);
  const totalDelivered = (rows || []).length || c.stats?.totalDelivered || 0;
  const totalRead = (rows || []).filter((r) => r.is_read).length;
  return {
    ...c,
    analytics: {
      totalRecipients: c.stats?.totalRecipients || totalDelivered,
      totalDelivered,
      failedDeliveries: c.stats?.failedDeliveries || 0,
      totalRead,
      totalUnread: Math.max(0, totalDelivered - totalRead),
      readPercentage: totalDelivered > 0 ? Math.round((totalRead / totalDelivered) * 100) : 0,
    },
  };
}

async function updateCampaign(id, patch) {
  const campaigns = await readCampaigns();
  const idx = campaigns.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const current = campaigns[idx];
  if (current.status === 'published') {
    const err = new Error('Published notifications cannot be edited');
    err.status = 400;
    throw err;
  }

  campaigns[idx] = {
    ...current,
    ...(patch.title !== undefined ? { title: String(patch.title).trim() } : {}),
    ...(patch.message !== undefined ? { message: String(patch.message).trim() } : {}),
    ...(patch.type && VALID_TYPES.includes(patch.type) ? { type: patch.type } : {}),
    ...(patch.imageUrl !== undefined ? { imageUrl: String(patch.imageUrl).trim() } : {}),
    ...(patch.actionText !== undefined ? { actionText: String(patch.actionText).trim() } : {}),
    ...(patch.actionUrl !== undefined ? { actionUrl: String(patch.actionUrl).trim() } : {}),
    ...(patch.targetType && VALID_TARGET_TYPES.includes(patch.targetType) ? { targetType: patch.targetType } : {}),
    ...(Array.isArray(patch.targetIds) ? { targetIds: patch.targetIds } : {}),
    ...(patch.scheduledAt !== undefined ? { scheduledAt: patch.scheduledAt } : {}),
    updatedAt: new Date().toISOString(),
  };

  await writeCampaigns(campaigns);
  return campaigns[idx];
}

async function publishCampaign(id) {
  const campaigns = await readCampaigns();
  const idx = campaigns.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const c = campaigns[idx];

  const userIds = await resolveTargetUserIds(c.targetType, c.targetIds);
  const delivery = await deliverToUsers({
    userIds,
    title: c.title,
    message: c.message,
    type: c.type,
    imageUrl: c.imageUrl,
    actionText: c.actionText,
    actionUrl: c.actionUrl,
    campaignId: c.id,
  });

  campaigns[idx] = {
    ...c,
    status: 'published',
    publishedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stats: delivery,
  };
  await writeCampaigns(campaigns);
  return campaigns[idx];
}

async function scheduleCampaign(id, scheduledAt) {
  if (!scheduledAt || Number.isNaN(new Date(scheduledAt).getTime())) {
    const err = new Error('Valid scheduledAt date/time is required');
    err.status = 400;
    throw err;
  }
  const campaigns = await readCampaigns();
  const idx = campaigns.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  campaigns[idx] = {
    ...campaigns[idx],
    status: 'scheduled',
    scheduledAt,
    updatedAt: new Date().toISOString(),
  };
  await writeCampaigns(campaigns);
  return campaigns[idx];
}

async function cancelCampaign(id) {
  const campaigns = await readCampaigns();
  const idx = campaigns.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  campaigns[idx] = {
    ...campaigns[idx],
    status: 'cancelled',
    updatedAt: new Date().toISOString(),
  };
  await writeCampaigns(campaigns);
  return campaigns[idx];
}

async function deleteCampaign(id) {
  const campaigns = await readCampaigns();
  const next = campaigns.filter((c) => c.id !== id);
  if (next.length === campaigns.length) return false;
  await writeCampaigns(next);
  await supabaseAdmin.from('notifications').delete().eq('data->>campaignId', id);
  return true;
}

// ── Background Scheduler (Scheduled Campaigns + Subscription Expiry Reminders) ──
let schedulerStarted = false;
async function runSchedulerTick() {
  try {
    const now = new Date();
    const campaigns = await readCampaigns();
    const due = campaigns.filter(
      (c) => c.status === 'scheduled' && c.scheduledAt && new Date(c.scheduledAt) <= now
    );
    for (const c of due) {
      console.log(`⏰ Publishing scheduled notification: ${c.title} (${c.id})`);
      await publishCampaign(c.id);
    }

    // Check subscription expiry reminders (7d, 3d, expired)
    const { data: subs } = await supabaseAdmin
      .from('subscriptions')
      .select('id, user_id, status, end_date')
      .eq('status', 'active');

    for (const s of subs || []) {
      if (!s.end_date || !s.user_id) continue;
      const msLeft = new Date(s.end_date).getTime() - now.getTime();
      const daysLeft = Math.ceil(msLeft / (1000 * 60 * 60 * 24));

      if (daysLeft <= 0) {
        await supabaseAdmin.from('subscriptions').update({ status: 'expired' }).eq('id', s.id);
        await notifySystemEvent({
          userIds: [s.user_id],
          title: 'Subscription Expired',
          message: 'Your SSMU MCQs Pro subscription has expired. Renew now to regain access to all MCQs and AI Tutor.',
          type: 'subscription',
          actionText: 'Renew Now',
          actionUrl: '/subscribe',
          eventKey: `sub_expired_${s.id}`,
        });
      } else if (daysLeft <= 3) {
        await notifySystemEvent({
          userIds: [s.user_id],
          title: 'Subscription Expiring in 3 Days',
          message: `Your Pro subscription expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}. Renew early to keep uninterrupted access.`,
          type: 'subscription',
          actionText: 'Renew Plan',
          actionUrl: '/subscribe',
          eventKey: `sub_exp_3d_${s.id}`,
        });
      } else if (daysLeft <= 7) {
        await notifySystemEvent({
          userIds: [s.user_id],
          title: 'Subscription Expiring Soon (7 Days)',
          message: `Your Pro subscription has ${daysLeft} days remaining. Extend anytime from the Plans page.`,
          type: 'subscription',
          actionText: 'View Plan',
          actionUrl: '/subscribe',
          eventKey: `sub_exp_7d_${s.id}`,
        });
      }
    }
  } catch (err) {
    console.warn('[notificationScheduler] tick warning:', err.message);
  }
}

function startScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;
  setTimeout(runSchedulerTick, 15000);
  setInterval(runSchedulerTick, 60000);
}

module.exports = {
  VALID_TYPES,
  VALID_TARGET_TYPES,
  sendPushToUsers,
  deliverToUsers,
  notifySystemEvent,
  createCampaign,
  listCampaigns,
  getCampaignById,
  updateCampaign,
  publishCampaign,
  scheduleCampaign,
  cancelCampaign,
  deleteCampaign,
  startScheduler,
};
