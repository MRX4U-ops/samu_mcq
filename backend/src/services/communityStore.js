const crypto = require('crypto');
const axios = require('axios');
const { supabaseAdmin } = require('../config/supabase');
const notificationService = require('./notificationService');

const STATE_BUCKET = 'system-state';
const MEDIA_BUCKET = 'community-media';
const POSTS_FILE = 'community/posts.json';
const COMMENTS_FILE = 'community/comments.json';
const REACTIONS_FILE = 'community/reactions.json';
const VOTES_FILE = 'community/votes.json';
const ANNOUNCEMENTS_FILE = 'community/announcements.json';
const REPORTS_FILE = 'community/reports.json';
const MOD_LOGS_FILE = 'community/moderation_logs.json';
const RESTRICTIONS_FILE = 'community/restrictions.json';
const BLOCKS_FILE = 'community/user_blocks.json';
const META_FILE = 'community/meta.json';

const VALID_CATEGORIES = [
  'general',
  'suggestion',
  'feature_request',
  'bug_report',
  'help_support',
  'academic',
];

const BUG_STATUSES = [
  'Submitted',
  'Under Review',
  'Confirmed',
  'In Progress',
  'Fixed',
  'Rejected',
];

const FEATURE_STATUSES = [
  'Submitted',
  'Under Review',
  'Planned',
  'In Progress',
  'Shipped',
  'Declined',
];

const PROFANITY_PATTERNS = [
  /\bf+u+c+k+\b/i,
  /\bs+h+i+t+\b/i,
  /\bb+i+t+c+h+\b/i,
  /\ba+s+s+h+o+l+e+\b/i,
  /\bb+a+s+t+a+r+d+\b/i,
  /\bm+a+d+a+r+c+h+o+d+\b/i,
  /\bb+h+e+n+c+h+o+d+\b/i,
  /\bc+h+u+t+i+y+a+\b/i,
];

let ioRef = null;
const postRateMap = new Map();
const commentRateMap = new Map();

function init(io) {
  ioRef = io;
}

function emitRealtime(event, payload) {
  if (ioRef) {
    ioRef.to('community_hub').emit(event, payload);
  }
}

let bucketReady = null;
async function ensureBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      try {
        const { data: existing } = await supabaseAdmin.storage.listBuckets();
        const names = new Set((existing || []).map((b) => b.name));
        if (!names.has(STATE_BUCKET)) {
          await supabaseAdmin.storage.createBucket(STATE_BUCKET, {
            public: false,
            fileSizeLimit: 8 * 1024 * 1024,
          });
        }
      } catch (e) {
        console.warn('[communityStore] ensureBucket:', e.message);
      }
    })();
  }
  return bucketReady;
}

async function readJson(path, fallback) {
  await ensureBucket();
  try {
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from(STATE_BUCKET)
      .createSignedUrl(path, 30);
    if (!signErr && signed?.signedUrl) {
      const sep = signed.signedUrl.includes('?') ? '&' : '?';
      const resp = await axios.get(`${signed.signedUrl}${sep}_cb=${Date.now()}`, {
        timeout: 8000,
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (resp.data !== undefined && resp.data !== null) return resp.data;
    }
    const { data, error } = await supabaseAdmin.storage.from(STATE_BUCKET).download(path);
    if (error || !data) return fallback;
    return JSON.parse(await data.text());
  } catch {
    return fallback;
  }
}

async function writeJson(path, value) {
  await ensureBucket();
  const payload = Buffer.from(JSON.stringify(value), 'utf8');
  const { error } = await supabaseAdmin.storage
    .from(STATE_BUCKET)
    .upload(path, payload, {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) {
    throw new Error(`Storage write failed (${path}): ${error.message}`);
  }
}

function containsProfanity(text = '') {
  return PROFANITY_PATTERNS.some((rx) => rx.test(text));
}

function enforceRateLimit(map, userId, maxCount, windowMs, label) {
  const now = Date.now();
  const history = (map.get(userId) || []).filter((ts) => now - ts < windowMs);
  if (history.length >= maxCount) {
    throw new Error(`Rate limit exceeded: please wait a moment before submitting another ${label}.`);
  }
  history.push(now);
  map.set(userId, history);
}

function sanitizePostForStudent(post, currentUserId, reactions = [], votes = [], comments = []) {
  const { bugMeta, ...rest } = post;
  const safeBugMeta = bugMeta
    ? {
        reportId: bugMeta.reportId,
        pageFeature: bugMeta.pageFeature || '',
        deviceType: bugMeta.deviceType || '',
        browserVersion: bugMeta.browserVersion || '',
        stepsToReproduce: bugMeta.stepsToReproduce || '',
        bugStatus: bugMeta.bugStatus || 'Submitted',
        priority: bugMeta.priority || 'medium',
        resolutionMessage: bugMeta.resolutionMessage || '',
        updatedAt: bugMeta.updatedAt || post.updatedAt,
      }
    : null;

  const postReactions = reactions.filter((r) => r.postId === post.id);
  const postVotes = votes.filter((v) => v.postId === post.id);
  const postCommentsCount = comments.filter((c) => c.postId === post.id && !c.removed).length;

  return {
    ...rest,
    bugMeta: safeBugMeta,
    likeCount: postReactions.length,
    likedByMe: Boolean(currentUserId && postReactions.some((r) => r.userId === currentUserId)),
    voteCount: post.category === 'feature_request' ? postVotes.length : 0,
    votedByMe: Boolean(
      currentUserId && post.category === 'feature_request' && postVotes.some((v) => v.userId === currentUserId)
    ),
    commentCount: postCommentsCount,
  };
}

function computeUserReputation(userId, posts, comments, reactions) {
  const userPosts = posts.filter((p) => p.authorId === userId && p.status === 'published');
  const userComments = comments.filter((c) => c.authorId === userId && !c.removed);
  const postIds = new Set(userPosts.map((p) => p.id));
  const postLikesReceived = reactions.filter((r) => postIds.has(r.postId) && r.userId !== userId).length;
  const commentLikesReceived = userComments.reduce(
    (sum, c) => sum + (c.likeUserIds || []).filter((id) => id !== userId).length,
    0
  );
  const fixedBugsCount = userPosts.filter(
    (p) => p.category === 'bug_report' && p.bugMeta?.bugStatus === 'Fixed'
  ).length;
  const helpRepliesCount = userComments.filter((c) => {
    const parentPost = posts.find((p) => p.id === c.postId);
    return parentPost && (parentPost.category === 'help_support' || parentPost.category === 'academic');
  }).length;

  const helpfulContributions = postLikesReceived + commentLikesReceived + fixedBugsCount * 3 + helpRepliesCount;
  const badges = [];
  if (helpfulContributions >= 3 || helpRepliesCount >= 2) badges.push('Helpful Member');
  if (userPosts.length + userComments.length >= 8) badges.push('Top Contributor');
  if (fixedBugsCount >= 1 || helpRepliesCount >= 3) badges.push('Problem Solver');
  if (helpfulContributions >= 15) badges.push('Community Champion');

  return {
    postsCount: userPosts.length,
    commentsCount: userComments.length,
    helpfulContributions,
    fixedBugsCount,
    badges,
  };
}

async function getAuthorSummary(reqUser) {
  let profile = null;
  try {
    const { data } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, avatar_url, course, group_no, created_at')
      .eq('id', reqUser.id)
      .maybeSingle();
    profile = data;
  } catch {}

  const displayName =
    profile?.full_name ||
    reqUser.user_metadata?.full_name ||
    (reqUser.email ? reqUser.email.split('@')[0] : 'Student');

  return {
    id: reqUser.id,
    name: displayName,
    avatarUrl: profile?.avatar_url || '',
    course: profile?.course || (profile?.group_no ? `Group ${profile.group_no}` : ''),
    joinedAt: profile?.created_at || reqUser.created_at || new Date().toISOString(),
  };
}

async function checkUserCanPost(userId) {
  const restrictions = await readJson(RESTRICTIONS_FILE, {});
  const rec = restrictions[userId];
  if (!rec) return;
  if (rec.type === 'permanent') {
    throw new Error(`Your community posting privileges have been suspended. Reason: ${rec.reason || 'Policy violation'}`);
  }
  if (rec.type === 'temporary' && rec.until && new Date(rec.until).getTime() > Date.now()) {
    throw new Error(
      `Your posting is temporarily restricted until ${new Date(rec.until).toLocaleString()}. Reason: ${rec.reason || 'Moderation action'}`
    );
  }
}

let mediaBucketReady = null;
async function ensureMediaBucket() {
  if (!mediaBucketReady) {
    mediaBucketReady = (async () => {
      try {
        const { data: existing } = await supabaseAdmin.storage.listBuckets();
        const names = new Set((existing || []).map((b) => b.name));
        if (!names.has(MEDIA_BUCKET)) {
          await supabaseAdmin.storage.createBucket(MEDIA_BUCKET, {
            public: false,
            fileSizeLimit: 8 * 1024 * 1024,
            allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
          });
        }
      } catch (e) {
        console.warn('[communityStore] ensureMediaBucket:', e.message);
      }
    })();
  }
  return mediaBucketReady;
}

async function uploadAttachment({ userId, fileName = 'screenshot.png', mimeType = 'image/png', base64Data }) {
  if (!base64Data) throw new Error('Image data is required');
  const allowedMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
  const cleanMime = String(mimeType).toLowerCase() === 'image/jpg' ? 'image/jpeg' : String(mimeType).toLowerCase();
  if (!allowedMimes.includes(String(mimeType).toLowerCase())) {
    throw new Error('Only PNG, JPG, WEBP, or GIF images are supported.');
  }

  const rawBase64 = String(base64Data).replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error('Screenshot must be 5 MB or smaller.');
  }

  await ensureMediaBucket();
  const ext = cleanMime.split('/')[1] === 'jpeg' ? 'jpg' : cleanMime.split('/')[1] || 'png';
  const safeKey = `community/uploads/${userId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const { error } = await supabaseAdmin.storage.from(MEDIA_BUCKET).upload(safeKey, buffer, {
    contentType: cleanMime,
    upsert: true,
  });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return safeKey;
}

async function getAttachmentStream(key) {
  await ensureMediaBucket();
  if (!key || !key.startsWith('community/uploads/') || key.includes('..')) {
    throw new Error('Invalid attachment key');
  }
  const { data, error } = await supabaseAdmin.storage.from(MEDIA_BUCKET).download(key);
  if (error || !data) throw new Error('Attachment not found');
  const buf = Buffer.from(await data.arrayBuffer());
  const ext = key.split('.').pop()?.toLowerCase();
  const mime =
    ext === 'jpg' || ext === 'jpeg'
      ? 'image/jpeg'
      : ext === 'webp'
        ? 'image/webp'
        : ext === 'gif'
          ? 'image/gif'
          : 'image/png';
  return { buffer: buf, mime };
}

async function generateBugId() {
  const meta = await readJson(META_FILE, { bugSeq: 0 });
  const nextSeq = (meta.bugSeq || 0) + 1;
  await writeJson(META_FILE, { ...meta, bugSeq: nextSeq });
  const year = new Date().getFullYear();
  return `BUG-${year}-${String(nextSeq).padStart(5, '0')}`;
}

async function resolveMentionedUserIds(text, excludeUserId) {
  const matches = [...String(text || '').matchAll(/@([a-zA-Z0-9_.-]{2,32})/g)].map((m) =>
    m[1].toLowerCase()
  );
  if (matches.length === 0) return [];
  try {
    const { data: profiles } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name')
      .limit(500);
    const ids = new Set();
    for (const p of profiles || []) {
      if (!p.id || p.id === excludeUserId || !p.full_name) continue;
      const slug = p.full_name.toLowerCase().replace(/\s+/g, '');
      const first = p.full_name.toLowerCase().split(/\s+/)[0];
      if (matches.includes(slug) || matches.includes(first)) {
        ids.add(p.id);
      }
    }
    return [...ids];
  } catch {
    return [];
  }
}

async function listFeed(userId, query = {}) {
  const [posts, comments, reactions, votes, blocksMap] = await Promise.all([
    readJson(POSTS_FILE, []),
    readJson(COMMENTS_FILE, []),
    readJson(REACTIONS_FILE, []),
    readJson(VOTES_FILE, []),
    readJson(BLOCKS_FILE, {}),
  ]);

  const blockedUsers = new Set(blocksMap[userId] || []);
  const {
    category = 'all',
    sort = 'latest',
    search = '',
    dateRange = 'all',
    drafts = 'false',
    mine = 'false',
    page = '1',
    limit = '20',
  } = query;

  const wantDrafts = drafts === 'true' || drafts === true;
  const wantMine = mine === 'true' || mine === true;

  let filtered = posts.filter((p) => {
    if (p.status === 'removed') return false;
    if (wantDrafts) {
      return p.status === 'draft' && p.authorId === userId;
    }
    if (p.status !== 'published') return false;
    if (blockedUsers.has(p.authorId)) return false;
    if (wantMine && p.authorId !== userId) return false;
    if (category && category !== 'all' && p.category !== category) return false;
    return true;
  });

  if (dateRange && dateRange !== 'all') {
    const now = Date.now();
    const cutoff =
      dateRange === 'today'
        ? now - 24 * 3600 * 1000
        : dateRange === 'week'
          ? now - 7 * 24 * 3600 * 1000
          : dateRange === 'month'
            ? now - 30 * 24 * 3600 * 1000
            : 0;
    if (cutoff > 0) {
      filtered = filtered.filter((p) => new Date(p.createdAt).getTime() >= cutoff);
    }
  }

  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    const matchingPostIdsFromComments = new Set(
      comments
        .filter((c) => !c.removed && c.content?.toLowerCase().includes(q))
        .map((c) => c.postId)
    );
    filtered = filtered.filter(
      (p) =>
        p.title?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.authorName?.toLowerCase().includes(q) ||
        p.bugMeta?.reportId?.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        matchingPostIdsFromComments.has(p.id)
    );
  }

  let enriched = filtered.map((p) => sanitizePostForStudent(p, userId, reactions, votes, comments));

  if (sort === 'unanswered') {
    enriched = enriched.filter((p) => p.commentCount === 0);
  } else if (sort === 'resolved') {
    enriched = enriched.filter(
      (p) => p.bugMeta?.bugStatus === 'Fixed' || p.featureMeta?.devStatus === 'Shipped'
    );
  } else if (sort === 'in_progress') {
    enriched = enriched.filter(
      (p) => p.bugMeta?.bugStatus === 'In Progress' || p.featureMeta?.devStatus === 'In Progress'
    );
  }

  enriched.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (sort === 'popular') return b.likeCount - a.likeCount || new Date(b.createdAt) - new Date(a.createdAt);
    if (sort === 'discussed') return b.commentCount - a.commentCount || new Date(b.createdAt) - new Date(a.createdAt);
    if (sort === 'most_voted') return b.voteCount - a.voteCount || new Date(b.createdAt) - new Date(a.createdAt);
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  const pNum = Math.max(1, parseInt(page, 10) || 1);
  const pSize = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const total = enriched.length;
  const start = (pNum - 1) * pSize;
  const items = enriched.slice(start, start + pSize);

  return {
    items,
    total,
    page: pNum,
    hasMore: start + pSize < total,
  };
}

async function getSidebarData(userId) {
  const [posts, comments, reactions, votes, announcements] = await Promise.all([
    readJson(POSTS_FILE, []),
    readJson(COMMENTS_FILE, []),
    readJson(REACTIONS_FILE, []),
    readJson(VOTES_FILE, []),
    readJson(ANNOUNCEMENTS_FILE, []),
  ]);

  const published = posts.filter((p) => p.status === 'published');
  const enriched = published.map((p) => sanitizePostForStudent(p, userId, reactions, votes, comments));

  const mostRequestedFeatures = enriched
    .filter((p) => p.category === 'feature_request')
    .sort((a, b) => b.voteCount - a.voteCount || new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  const trendingDiscussions = [...enriched]
    .sort((a, b) => b.likeCount + b.commentCount * 2 - (a.likeCount + a.commentCount * 2))
    .slice(0, 5);

  // Active members computed from real posts & comments
  const memberStats = new Map();
  for (const p of published) {
    const cur = memberStats.get(p.authorId) || {
      id: p.authorId,
      name: p.authorName,
      avatarUrl: p.authorAvatar,
      course: p.authorCourse,
      score: 0,
    };
    cur.score += 2;
    memberStats.set(p.authorId, cur);
  }
  for (const c of comments.filter((x) => !x.removed)) {
    const cur = memberStats.get(c.authorId) || {
      id: c.authorId,
      name: c.authorName,
      avatarUrl: c.authorAvatar,
      course: c.authorCourse,
      score: 0,
    };
    cur.score += 1;
    memberStats.set(c.authorId, cur);
  }
  const activeMembers = [...memberStats.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  const recentAnnouncements = [...announcements]
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    })
    .slice(0, 4);

  return {
    mostRequestedFeatures,
    trendingDiscussions,
    activeMembers,
    announcements: recentAnnouncements,
  };
}

async function getPostDetail(postId, userId) {
  const [posts, comments, reactions, votes] = await Promise.all([
    readJson(POSTS_FILE, []),
    readJson(COMMENTS_FILE, []),
    readJson(REACTIONS_FILE, []),
    readJson(VOTES_FILE, []),
  ]);
  const post = posts.find((p) => p.id === postId && p.status !== 'removed');
  if (!post) throw new Error('Post not found');
  if (post.status === 'draft' && post.authorId !== userId) {
    throw new Error('Post not found');
  }

  const postComments = comments
    .filter((c) => c.postId === postId && !c.removed)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map((c) => ({
      ...c,
      likeCount: (c.likeUserIds || []).length,
      likedByMe: Boolean(userId && (c.likeUserIds || []).includes(userId)),
    }));

  return {
    post: sanitizePostForStudent(post, userId, reactions, votes, comments),
    comments: postComments,
  };
}

async function createPost(reqUser, body = {}) {
  await checkUserCanPost(reqUser.id);
  enforceRateLimit(postRateMap, reqUser.id, 5, 60 * 1000, 'post');

  const category = VALID_CATEGORIES.includes(body.category) ? body.category : 'general';
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  const status = body.status === 'draft' ? 'draft' : 'published';

  if (title.length < 3 || title.length > 160) {
    throw new Error('Post title must be between 3 and 160 characters.');
  }
  if (description.length < 5 || description.length > 5000) {
    throw new Error('Post description must be between 5 and 5000 characters.');
  }
  if (containsProfanity(title) || containsProfanity(description)) {
    throw new Error('Your post contains prohibited language. Please keep discussions respectful.');
  }

  const posts = await readJson(POSTS_FILE, []);

  // Duplicate post detection within 5 minutes
  if (status === 'published') {
    const fiveMinAgo = Date.now() - 5 * 60 * 1000;
    const dup = posts.find(
      (p) =>
        p.authorId === reqUser.id &&
        p.status === 'published' &&
        new Date(p.createdAt).getTime() > fiveMinAgo &&
        p.title.toLowerCase() === title.toLowerCase() &&
        p.description.toLowerCase() === description.toLowerCase()
    );
    if (dup) {
      throw new Error('Duplicate post detected. Please wait before posting the same message again.');
    }
  }

  const author = await getAuthorSummary(reqUser);
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t) => String(t).trim().slice(0, 24)).filter(Boolean).slice(0, 5)
    : String(body.tags || '')
        .split(',')
        .map((t) => t.trim().slice(0, 24))
        .filter(Boolean)
        .slice(0, 5);

  const attachments = [];
  if (Array.isArray(body.attachments)) {
    for (const att of body.attachments.slice(0, 3)) {
      if (att?.base64Data) {
        const key = await uploadAttachment({
          userId: reqUser.id,
          fileName: att.fileName,
          mimeType: att.mimeType,
          base64Data: att.base64Data,
        });
        attachments.push({ key, fileName: att.fileName || 'screenshot.png' });
      }
    }
  }

  const nowIso = new Date().toISOString();
  const post = {
    id: `post-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    title,
    description,
    category,
    tags,
    attachments,
    status,
    pinned: false,
    authorId: author.id,
    authorName: author.name,
    authorAvatar: author.avatarUrl,
    authorCourse: author.course,
    bugMeta:
      category === 'bug_report'
        ? {
            reportId: await generateBugId(),
            pageFeature: String(body.pageFeature || '').trim().slice(0, 120),
            deviceType: String(body.deviceType || '').trim().slice(0, 80),
            browserVersion: String(body.browserVersion || '').trim().slice(0, 80),
            stepsToReproduce: String(body.stepsToReproduce || '').trim().slice(0, 2000),
            bugStatus: 'Submitted',
            priority: 'medium',
            resolutionMessage: '',
            internalNotes: '',
            updatedAt: nowIso,
          }
        : null,
    featureMeta:
      category === 'feature_request'
        ? {
            devStatus: 'Submitted',
            statusNote: '',
            updatedAt: nowIso,
          }
        : null,
    officialReply: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  posts.unshift(post);
  await writeJson(POSTS_FILE, posts);

  if (status === 'published') {
    const safePost = sanitizePostForStudent(post, null, [], [], []);
    emitRealtime('community:post_created', safePost);

    // Notify @mentioned users
    const mentionedIds = await resolveMentionedUserIds(`${title} ${description}`, reqUser.id);
    if (mentionedIds.length > 0) {
      notificationService.notifySystemEvent({
        userIds: mentionedIds,
        title: `${author.name} mentioned you`,
        message: `You were mentioned in "${title}" on SSMU Community Hub.`,
        type: 'announcements',
        actionText: 'View Post',
        actionUrl: `/community?post=${post.id}`,
        eventKey: `comm_mention_${post.id}`,
      });
    }
  }

  return sanitizePostForStudent(post, reqUser.id, [], [], []);
}

async function updateOwnPost(postId, reqUser, body = {}) {
  const [posts, comments, reactions, votes] = await Promise.all([
    readJson(POSTS_FILE, []),
    readJson(COMMENTS_FILE, []),
    readJson(REACTIONS_FILE, []),
    readJson(VOTES_FILE, []),
  ]);
  const idx = posts.findIndex((p) => p.id === postId && p.status !== 'removed');
  if (idx === -1) throw new Error('Post not found');
  if (posts[idx].authorId !== reqUser.id) {
    throw new Error('You can only edit your own posts.');
  }

  const nextTitle = body.title !== undefined ? String(body.title).trim() : posts[idx].title;
  const nextDesc = body.description !== undefined ? String(body.description).trim() : posts[idx].description;
  if (containsProfanity(nextTitle) || containsProfanity(nextDesc)) {
    throw new Error('Post contains prohibited language.');
  }

  const wasDraft = posts[idx].status === 'draft';
  const nextStatus = body.status === 'published' ? 'published' : body.status === 'draft' ? 'draft' : posts[idx].status;

  posts[idx] = {
    ...posts[idx],
    title: nextTitle,
    description: nextDesc,
    status: nextStatus,
    editedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  await writeJson(POSTS_FILE, posts);
  const safePost = sanitizePostForStudent(posts[idx], reqUser.id, reactions, votes, comments);
  if (nextStatus === 'published') {
    emitRealtime(wasDraft ? 'community:post_created' : 'community:post_updated', safePost);
  }
  return safePost;
}

async function deleteOwnPost(postId, reqUser) {
  const posts = await readJson(POSTS_FILE, []);
  const idx = posts.findIndex((p) => p.id === postId && p.status !== 'removed');
  if (idx === -1) throw new Error('Post not found');
  if (posts[idx].authorId !== reqUser.id) {
    throw new Error('You can only delete your own posts.');
  }
  posts[idx].status = 'removed';
  posts[idx].updatedAt = new Date().toISOString();
  await writeJson(POSTS_FILE, posts);
  emitRealtime('community:post_deleted', { id: postId });
  return { ok: true };
}

async function toggleReaction(postId, userId) {
  const [posts, reactions] = await Promise.all([readJson(POSTS_FILE, []), readJson(REACTIONS_FILE, [])]);
  const post = posts.find((p) => p.id === postId && p.status === 'published');
  if (!post) throw new Error('Post not found');

  const existingIdx = reactions.findIndex((r) => r.postId === postId && r.userId === userId);
  let likedByMe = false;
  if (existingIdx >= 0) {
    reactions.splice(existingIdx, 1);
  } else {
    reactions.push({ postId, userId, type: 'like', createdAt: new Date().toISOString() });
    likedByMe = true;
  }
  await writeJson(REACTIONS_FILE, reactions);
  const likeCount = reactions.filter((r) => r.postId === postId).length;
  emitRealtime('community:reaction_updated', { postId, likeCount });
  return { postId, likeCount, likedByMe };
}

async function toggleFeatureVote(postId, userId) {
  const [posts, votes] = await Promise.all([readJson(POSTS_FILE, []), readJson(VOTES_FILE, [])]);
  const post = posts.find((p) => p.id === postId && p.status === 'published');
  if (!post) throw new Error('Feature request not found');
  if (post.category !== 'feature_request') {
    throw new Error('Voting is only available for Feature Requests.');
  }

  const existingIdx = votes.findIndex((v) => v.postId === postId && v.userId === userId);
  let votedByMe = false;
  if (existingIdx >= 0) {
    votes.splice(existingIdx, 1);
  } else {
    votes.push({ postId, userId, createdAt: new Date().toISOString() });
    votedByMe = true;
  }
  await writeJson(VOTES_FILE, votes);
  const voteCount = votes.filter((v) => v.postId === postId).length;
  emitRealtime('community:vote_updated', { postId, voteCount });
  return { postId, voteCount, votedByMe };
}

async function addComment(postId, reqUser, body = {}) {
  await checkUserCanPost(reqUser.id);
  enforceRateLimit(commentRateMap, reqUser.id, 15, 60 * 1000, 'comment');

  const content = String(body.content || '').trim();
  if (content.length < 1 || content.length > 2000) {
    throw new Error('Comment must be between 1 and 2000 characters.');
  }
  if (containsProfanity(content)) {
    throw new Error('Comment contains prohibited language.');
  }

  const [posts, comments] = await Promise.all([readJson(POSTS_FILE, []), readJson(COMMENTS_FILE, [])]);
  const post = posts.find((p) => p.id === postId && p.status === 'published');
  if (!post) throw new Error('Post not found');

  let parentComment = null;
  let depth = 0;
  if (body.parentId) {
    parentComment = comments.find((c) => c.id === body.parentId && c.postId === postId && !c.removed);
    if (!parentComment) throw new Error('Parent comment not found');
    depth = Math.min(3, (parentComment.depth || 0) + 1);
  }

  const author = await getAuthorSummary(reqUser);
  const comment = {
    id: `cmt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    postId,
    parentId: parentComment ? parentComment.id : null,
    depth,
    authorId: author.id,
    authorName: author.name,
    authorAvatar: author.avatarUrl,
    authorCourse: author.course,
    content,
    likeUserIds: [],
    removed: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  comments.push(comment);
  await writeJson(COMMENTS_FILE, comments);

  const commentCount = comments.filter((c) => c.postId === postId && !c.removed).length;
  emitRealtime('community:comment_created', {
    postId,
    commentCount,
    comment: { ...comment, likeCount: 0, likedByMe: false },
  });

  // Notifications: post author, parent comment author, and @mentions (deduped)
  const notified = new Set([reqUser.id]);
  if (post.authorId && !notified.has(post.authorId)) {
    notified.add(post.authorId);
    notificationService.notifySystemEvent({
      userIds: [post.authorId],
      title: 'New Comment on Your Post',
      message: `${author.name} commented on "${post.title}": ${content.slice(0, 90)}`,
      type: 'announcements',
      actionText: 'View Discussion',
      actionUrl: `/community?post=${postId}`,
      eventKey: `comm_cmt_${comment.id}_post`,
    });
  }
  if (parentComment && parentComment.authorId && !notified.has(parentComment.authorId)) {
    notified.add(parentComment.authorId);
    notificationService.notifySystemEvent({
      userIds: [parentComment.authorId],
      title: 'New Reply to Your Comment',
      message: `${author.name} replied to your comment: ${content.slice(0, 90)}`,
      type: 'announcements',
      actionText: 'View Reply',
      actionUrl: `/community?post=${postId}`,
      eventKey: `comm_reply_${comment.id}`,
    });
  }
  const mentionedIds = (await resolveMentionedUserIds(content, reqUser.id)).filter((id) => !notified.has(id));
  if (mentionedIds.length > 0) {
    notificationService.notifySystemEvent({
      userIds: mentionedIds,
      title: `${author.name} mentioned you`,
      message: `You were mentioned in a comment on "${post.title}".`,
      type: 'announcements',
      actionText: 'View Comment',
      actionUrl: `/community?post=${postId}`,
      eventKey: `comm_cmt_mention_${comment.id}`,
    });
  }

  return { ...comment, likeCount: 0, likedByMe: false };
}

async function updateOwnComment(commentId, userId, content) {
  const clean = String(content || '').trim();
  if (clean.length < 1 || clean.length > 2000) throw new Error('Comment must be 1-2000 characters.');
  if (containsProfanity(clean)) throw new Error('Comment contains prohibited language.');

  const comments = await readJson(COMMENTS_FILE, []);
  const idx = comments.findIndex((c) => c.id === commentId && !c.removed);
  if (idx === -1) throw new Error('Comment not found');
  if (comments[idx].authorId !== userId) throw new Error('You can only edit your own comments.');

  comments[idx].content = clean;
  comments[idx].editedAt = new Date().toISOString();
  comments[idx].updatedAt = new Date().toISOString();
  await writeJson(COMMENTS_FILE, comments);
  emitRealtime('community:comment_updated', {
    postId: comments[idx].postId,
    comment: {
      ...comments[idx],
      likeCount: (comments[idx].likeUserIds || []).length,
    },
  });
  return comments[idx];
}

async function deleteOwnComment(commentId, userId) {
  const comments = await readJson(COMMENTS_FILE, []);
  const idx = comments.findIndex((c) => c.id === commentId && !c.removed);
  if (idx === -1) throw new Error('Comment not found');
  if (comments[idx].authorId !== userId) throw new Error('You can only delete your own comments.');

  comments[idx].removed = true;
  comments[idx].updatedAt = new Date().toISOString();
  await writeJson(COMMENTS_FILE, comments);
  const commentCount = comments.filter((c) => c.postId === comments[idx].postId && !c.removed).length;
  emitRealtime('community:comment_deleted', {
    postId: comments[idx].postId,
    commentId,
    commentCount,
  });
  return { ok: true };
}

async function toggleCommentLike(commentId, userId) {
  const comments = await readJson(COMMENTS_FILE, []);
  const idx = comments.findIndex((c) => c.id === commentId && !c.removed);
  if (idx === -1) throw new Error('Comment not found');

  const list = new Set(comments[idx].likeUserIds || []);
  let likedByMe = false;
  if (list.has(userId)) {
    list.delete(userId);
  } else {
    list.add(userId);
    likedByMe = true;
  }
  comments[idx].likeUserIds = [...list];
  await writeJson(COMMENTS_FILE, comments);
  return { commentId, likeCount: comments[idx].likeUserIds.length, likedByMe };
}

async function submitReport(reqUser, body = {}) {
  const targetType = ['post', 'comment', 'user'].includes(body.targetType) ? body.targetType : 'post';
  const targetId = String(body.targetId || '').trim();
  const reason = String(body.reason || '').trim().slice(0, 500);
  if (!targetId || reason.length < 3) {
    throw new Error('Please provide a valid report reason.');
  }

  const reports = await readJson(REPORTS_FILE, []);
  const dup = reports.find(
    (r) => r.reporterId === reqUser.id && r.targetType === targetType && r.targetId === targetId && r.status === 'open'
  );
  if (dup) throw new Error('You have already reported this item.');

  const reporter = await getAuthorSummary(reqUser);
  const report = {
    id: `rep-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    targetType,
    targetId,
    reason,
    reporterId: reporter.id,
    reporterName: reporter.name,
    status: 'open',
    createdAt: new Date().toISOString(),
  };
  reports.unshift(report);
  await writeJson(REPORTS_FILE, reports);
  return report;
}

async function toggleBlockUser(currentUserId, targetUserId) {
  if (!targetUserId || targetUserId === currentUserId) {
    throw new Error('Invalid user to block.');
  }
  const blocks = await readJson(BLOCKS_FILE, {});
  const list = new Set(blocks[currentUserId] || []);
  let blocked = false;
  if (list.has(targetUserId)) {
    list.delete(targetUserId);
  } else {
    list.add(targetUserId);
    blocked = true;
  }
  blocks[currentUserId] = [...list];
  await writeJson(BLOCKS_FILE, blocks);
  return { blocked, targetUserId };
}

async function getStudentCommunityProfile(targetUserId) {
  const [posts, comments, reactions] = await Promise.all([
    readJson(POSTS_FILE, []),
    readJson(COMMENTS_FILE, []),
    readJson(REACTIONS_FILE, []),
  ]);

  let profile = null;
  try {
    const { data } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, avatar_url, course, group_no, created_at')
      .eq('id', targetUserId)
      .maybeSingle();
    profile = data;
  } catch {}

  const anyPost = posts.find((p) => p.authorId === targetUserId);
  const anyComment = comments.find((c) => c.authorId === targetUserId);
  const rep = computeUserReputation(targetUserId, posts, comments, reactions);

  return {
    id: targetUserId,
    name: profile?.full_name || anyPost?.authorName || anyComment?.authorName || 'SSMU Student',
    avatarUrl: profile?.avatar_url || anyPost?.authorAvatar || anyComment?.authorAvatar || '',
    course: profile?.course || (profile?.group_no ? `Group ${profile.group_no}` : anyPost?.authorCourse || ''),
    joinedAt: profile?.created_at || anyPost?.createdAt || null,
    ...rep,
  };
}

// ── Admin / Moderation Operations ──

async function appendModLog(adminUser, action, targetType, targetId, details = '') {
  const logs = await readJson(MOD_LOGS_FILE, []);
  logs.unshift({
    id: `mod-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    adminId: adminUser.id,
    adminEmail: adminUser.email,
    action,
    targetType,
    targetId,
    details,
    createdAt: new Date().toISOString(),
  });
  await writeJson(MOD_LOGS_FILE, logs.slice(0, 500));
}

async function getAdminOverview() {
  const [posts, comments, reactions, votes, reports, announcements] = await Promise.all([
    readJson(POSTS_FILE, []),
    readJson(COMMENTS_FILE, []),
    readJson(REACTIONS_FILE, []),
    readJson(VOTES_FILE, []),
    readJson(REPORTS_FILE, []),
    readJson(ANNOUNCEMENTS_FILE, []),
  ]);

  let totalMembers = 0;
  try {
    const { count } = await supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true });
    totalMembers = count || 0;
  } catch {}

  const published = posts.filter((p) => p.status === 'published');
  const activeAuthors = new Set([
    ...published.map((p) => p.authorId),
    ...comments.filter((c) => !c.removed).map((c) => c.authorId),
  ]);
  const featureRequests = published.filter((p) => p.category === 'feature_request');
  const bugReports = published.filter((p) => p.category === 'bug_report');
  const resolvedBugs = bugReports.filter((p) => p.bugMeta?.bugStatus === 'Fixed').length;
  const pendingBugs = bugReports.filter(
    (p) => !['Fixed', 'Rejected'].includes(p.bugMeta?.bugStatus || 'Submitted')
  ).length;

  const mostRequestedFeatures = featureRequests
    .map((p) => sanitizePostForStudent(p, null, reactions, votes, comments))
    .sort((a, b) => b.voteCount - a.voteCount)
    .slice(0, 5);

  const mostActiveDiscussions = published
    .map((p) => sanitizePostForStudent(p, null, reactions, votes, comments))
    .sort((a, b) => b.commentCount - a.commentCount)
    .slice(0, 5);

  return {
    totalMembers,
    activeMembers: activeAuthors.size,
    totalPosts: published.length,
    totalComments: comments.filter((c) => !c.removed).length,
    totalFeatureRequests: featureRequests.length,
    totalBugReports: bugReports.length,
    resolvedBugs,
    pendingBugs,
    openReports: reports.filter((r) => r.status === 'open').length,
    totalAnnouncements: announcements.length,
    mostRequestedFeatures,
    mostActiveDiscussions,
  };
}

async function adminListPosts(query = {}) {
  const [posts, comments, reactions, votes] = await Promise.all([
    readJson(POSTS_FILE, []),
    readJson(COMMENTS_FILE, []),
    readJson(REACTIONS_FILE, []),
    readJson(VOTES_FILE, []),
  ]);

  const { category = 'all', search = '', status = 'published' } = query;
  const q = String(search || '').trim().toLowerCase();

  return posts
    .filter((p) => {
      if (status !== 'all' && p.status !== status) return false;
      if (category !== 'all' && p.category !== category) return false;
      if (q) {
        const hit =
          p.title?.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q) ||
          p.authorName?.toLowerCase().includes(q) ||
          p.bugMeta?.reportId?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    })
    .map((p) => ({
      ...p,
      likeCount: reactions.filter((r) => r.postId === p.id).length,
      voteCount: p.category === 'feature_request' ? votes.filter((v) => v.postId === p.id).length : 0,
      commentCount: comments.filter((c) => c.postId === p.id && !c.removed).length,
    }));
}

async function adminUpdatePost(postId, adminUser, body = {}) {
  const [posts, comments, reactions, votes] = await Promise.all([
    readJson(POSTS_FILE, []),
    readJson(COMMENTS_FILE, []),
    readJson(REACTIONS_FILE, []),
    readJson(VOTES_FILE, []),
  ]);
  const idx = posts.findIndex((p) => p.id === postId);
  if (idx === -1) throw new Error('Post not found');

  const post = posts[idx];
  const nowIso = new Date().toISOString();

  if (body.pinned !== undefined) {
    post.pinned = Boolean(body.pinned);
  }
  if (body.officialReply !== undefined) {
    post.officialReply = body.officialReply
      ? {
          message: String(body.officialReply).trim(),
          adminEmail: adminUser.email,
          repliedAt: nowIso,
        }
      : null;
    if (post.officialReply && post.authorId) {
      notificationService.notifySystemEvent({
        userIds: [post.authorId],
        title: 'Official Admin Reply',
        message: `Admin replied to "${post.title}": ${post.officialReply.message.slice(0, 100)}`,
        type: 'announcements',
        actionText: 'View Post',
        actionUrl: `/community?post=${post.id}`,
        eventKey: `comm_admin_reply_${post.id}_${Date.now()}`,
      });
    }
  }

  if (post.category === 'bug_report' && post.bugMeta) {
    const prevStatus = post.bugMeta.bugStatus;
    if (body.bugStatus && BUG_STATUSES.includes(body.bugStatus)) {
      post.bugMeta.bugStatus = body.bugStatus;
    }
    if (body.priority && ['low', 'medium', 'high', 'critical'].includes(body.priority)) {
      post.bugMeta.priority = body.priority;
    }
    if (body.internalNotes !== undefined) {
      post.bugMeta.internalNotes = String(body.internalNotes);
    }
    if (body.resolutionMessage !== undefined) {
      post.bugMeta.resolutionMessage = String(body.resolutionMessage).trim();
    }
    post.bugMeta.updatedAt = nowIso;

    if (post.bugMeta.bugStatus !== prevStatus || body.resolutionMessage) {
      notificationService.notifySystemEvent({
        userIds: [post.authorId],
        title: `Bug ${post.bugMeta.reportId} Status: ${post.bugMeta.bugStatus}`,
        message:
          post.bugMeta.resolutionMessage ||
          `Your bug report "${post.title}" is now marked as ${post.bugMeta.bugStatus}.`,
        type: 'announcements',
        actionText: 'Track Bug',
        actionUrl: `/community?post=${post.id}`,
        eventKey: `comm_bug_${post.id}_${post.bugMeta.bugStatus}_${Date.now()}`,
      });
    }
  }

  if (post.category === 'feature_request' && post.featureMeta) {
    const prevDevStatus = post.featureMeta.devStatus;
    if (body.devStatus && FEATURE_STATUSES.includes(body.devStatus)) {
      post.featureMeta.devStatus = body.devStatus;
    }
    if (body.statusNote !== undefined) {
      post.featureMeta.statusNote = String(body.statusNote).trim();
    }
    post.featureMeta.updatedAt = nowIso;

    if (post.featureMeta.devStatus !== prevDevStatus) {
      notificationService.notifySystemEvent({
        userIds: [post.authorId],
        title: `Feature Request Update: ${post.featureMeta.devStatus}`,
        message: `Your feature request "${post.title}" status changed to ${post.featureMeta.devStatus}.`,
        type: 'announcements',
        actionText: 'View Request',
        actionUrl: `/community?post=${post.id}`,
        eventKey: `comm_feat_${post.id}_${post.featureMeta.devStatus}_${Date.now()}`,
      });
    }
  }

  post.updatedAt = nowIso;
  await writeJson(POSTS_FILE, posts);
  await appendModLog(adminUser, 'POST_UPDATED', 'post', postId, JSON.stringify({ pinned: post.pinned, bugStatus: post.bugMeta?.bugStatus, devStatus: post.featureMeta?.devStatus }));

  const safePost = sanitizePostForStudent(post, null, reactions, votes, comments);
  emitRealtime(post.category === 'bug_report' ? 'community:bug_updated' : 'community:post_updated', safePost);

  return {
    ...post,
    likeCount: safePost.likeCount,
    voteCount: safePost.voteCount,
    commentCount: safePost.commentCount,
  };
}

async function adminRemovePost(postId, adminUser, reason = 'Removed by moderator') {
  const posts = await readJson(POSTS_FILE, []);
  const idx = posts.findIndex((p) => p.id === postId);
  if (idx === -1) throw new Error('Post not found');
  posts[idx].status = 'removed';
  posts[idx].updatedAt = new Date().toISOString();
  await writeJson(POSTS_FILE, posts);
  await appendModLog(adminUser, 'POST_REMOVED', 'post', postId, reason);
  emitRealtime('community:post_deleted', { id: postId });
  return { ok: true };
}

async function adminRemoveComment(commentId, adminUser, reason = 'Removed by moderator') {
  const comments = await readJson(COMMENTS_FILE, []);
  const idx = comments.findIndex((c) => c.id === commentId);
  if (idx === -1) throw new Error('Comment not found');
  comments[idx].removed = true;
  comments[idx].updatedAt = new Date().toISOString();
  await writeJson(COMMENTS_FILE, comments);
  await appendModLog(adminUser, 'COMMENT_REMOVED', 'comment', commentId, reason);
  const commentCount = comments.filter((c) => c.postId === comments[idx].postId && !c.removed).length;
  emitRealtime('community:comment_deleted', {
    postId: comments[idx].postId,
    commentId,
    commentCount,
  });
  return { ok: true };
}

async function listAnnouncements() {
  return readJson(ANNOUNCEMENTS_FILE, []);
}

async function createAnnouncement(adminUser, body = {}) {
  const title = String(body.title || '').trim();
  const message = String(body.message || '').trim();
  if (!title || !message) throw new Error('Title and message are required.');

  const announcements = await readJson(ANNOUNCEMENTS_FILE, []);
  const item = {
    id: `cann-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    title,
    message,
    category: String(body.category || 'Website Update'),
    pinned: Boolean(body.pinned),
    authorEmail: adminUser.email,
    createdAt: new Date().toISOString(),
  };
  announcements.unshift(item);
  await writeJson(ANNOUNCEMENTS_FILE, announcements);
  await appendModLog(adminUser, 'ANNOUNCEMENT_PUBLISHED', 'announcement', item.id, title);

  emitRealtime('community:announcement_created', item);
  notificationService.notifySystemEvent({
    targetAll: true,
    title: `Community Announcement: ${title}`,
    message: message.slice(0, 140),
    type: 'announcements',
    actionText: 'Open Community Hub',
    actionUrl: '/community',
    eventKey: `comm_ann_${item.id}`,
  });

  return item;
}

async function deleteAnnouncement(id, adminUser) {
  const list = await readJson(ANNOUNCEMENTS_FILE, []);
  const next = list.filter((a) => a.id !== id);
  await writeJson(ANNOUNCEMENTS_FILE, next);
  await appendModLog(adminUser, 'ANNOUNCEMENT_DELETED', 'announcement', id);
  return { ok: true };
}

async function listReports() {
  return readJson(REPORTS_FILE, []);
}

async function resolveReport(reportId, adminUser, status = 'resolved') {
  const reports = await readJson(REPORTS_FILE, []);
  const idx = reports.findIndex((r) => r.id === reportId);
  if (idx === -1) throw new Error('Report not found');
  reports[idx].status = ['resolved', 'dismissed', 'open'].includes(status) ? status : 'resolved';
  reports[idx].reviewedBy = adminUser.email;
  reports[idx].reviewedAt = new Date().toISOString();
  await writeJson(REPORTS_FILE, reports);
  await appendModLog(adminUser, `REPORT_${reports[idx].status.toUpperCase()}`, 'report', reportId);
  return reports[idx];
}

async function listRestrictions() {
  return readJson(RESTRICTIONS_FILE, {});
}

async function setUserRestriction(adminUser, { userId, type = 'none', hours = 24, reason = '' }) {
  if (!userId) throw new Error('userId is required');
  const restrictions = await readJson(RESTRICTIONS_FILE, {});
  if (type === 'none') {
    delete restrictions[userId];
    await appendModLog(adminUser, 'RESTRICTION_CLEARED', 'user', userId, reason);
  } else {
    const until =
      type === 'temporary' ? new Date(Date.now() + Math.max(1, Number(hours) || 24) * 3600 * 1000).toISOString() : null;
    restrictions[userId] = {
      userId,
      type: type === 'permanent' ? 'permanent' : 'temporary',
      until,
      reason: String(reason || '').trim(),
      updatedBy: adminUser.email,
      updatedAt: new Date().toISOString(),
    };
    await appendModLog(adminUser, `USER_${type.toUpperCase()}_RESTRICTED`, 'user', userId, reason);
  }
  await writeJson(RESTRICTIONS_FILE, restrictions);
  return restrictions[userId] || { userId, type: 'none' };
}

async function listModerationLogs() {
  return readJson(MOD_LOGS_FILE, []);
}

module.exports = {
  VALID_CATEGORIES,
  BUG_STATUSES,
  FEATURE_STATUSES,
  init,
  getAttachmentStream,
  listFeed,
  getSidebarData,
  getPostDetail,
  createPost,
  updateOwnPost,
  deleteOwnPost,
  toggleReaction,
  toggleFeatureVote,
  addComment,
  updateOwnComment,
  deleteOwnComment,
  toggleCommentLike,
  submitReport,
  toggleBlockUser,
  getStudentCommunityProfile,
  getAdminOverview,
  adminListPosts,
  adminUpdatePost,
  adminRemovePost,
  adminRemoveComment,
  listAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
  listReports,
  resolveReport,
  listRestrictions,
  setUserRestriction,
  listModerationLogs,
};
