/**
 * libraryStore.js — Medical Learning Library, Dynamic Categories,
 * Integrated Relationships & Per-User Learning Progress Store.
 *
 * Persisted in private Supabase Storage (`system-state/library/...`) for
 * zero-migration reliability on Render, and dynamically resolves real
 * relationships against Supabase `courses`, `subjects`, `topics`, `mcqs`,
 * and `clinicalCaseStore`.
 */
const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const clinicalCaseStore = require('./clinicalCaseStore');

const BUCKET = 'system-state';
const CATEGORIES_FILE = 'library/categories.json';
const RESOURCES_FILE = 'library/resources.json';

const VALID_TYPES = new Set(['video', 'pdf', 'book', 'ppt', 'document', 'note', 'image']);

const DEFAULT_CATEGORIES = [
  { id: 'cat-marrow', name: 'Marrow Lectures', slug: 'marrow-lectures', provider: 'Marrow', icon: 'video', sortOrder: 1, isActive: true },
  { id: 'cat-prepladder', name: 'PrepLadder Lectures', slug: 'prepladder-lectures', provider: 'PrepLadder', icon: 'video', sortOrder: 2, isActive: true },
  { id: 'cat-najeeb-vid', name: 'Dr. Najeeb Videos', slug: 'dr-najeeb-videos', provider: 'Dr. Najeeb', icon: 'video', sortOrder: 3, isActive: true },
  { id: 'cat-najeeb-notes', name: 'Dr. Najeeb Notes', slug: 'dr-najeeb-notes', provider: 'Dr. Najeeb', icon: 'book', sortOrder: 4, isActive: true },
  { id: 'cat-osmosis', name: 'Osmosis Videos', slug: 'osmosis-videos', provider: 'Osmosis', icon: 'video', sortOrder: 5, isActive: true },
  { id: 'cat-versionx', name: 'Version X Lectures', slug: 'version-x-lectures', provider: 'Version X', icon: 'video', sortOrder: 6, isActive: true },
  { id: 'cat-clinical-edge', name: 'Clinical Edge Lectures', slug: 'clinical-edge-lectures', provider: 'Clinical Edge', icon: 'video', sortOrder: 7, isActive: true },
  { id: 'cat-pdf-books', name: 'PDF Books and Notes', slug: 'pdf-books-notes', provider: 'Medical Books', icon: 'book', sortOrder: 8, isActive: true },
  { id: 'cat-ppt-docs', name: 'PPT and Documents', slug: 'ppt-documents', provider: 'Presentations', icon: 'file', sortOrder: 9, isActive: true },
  { id: 'cat-other', name: 'Other Medical Resources', slug: 'other-resources', provider: 'Other', icon: 'layers', sortOrder: 10, isActive: true },
];

let bucketReady = null;
async function ensureBucket() {
  if (!bucketReady && supabaseAdmin) {
    bucketReady = (async () => {
      try {
        const { data } = await supabaseAdmin.storage.listBuckets();
        if (!data?.some((b) => b.name === BUCKET)) {
          await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
        }
      } catch {}
    })();
  }
  return bucketReady;
}

async function readJson(filePath, fallback) {
  if (!supabaseAdmin) return fallback;
  await ensureBucket();
  try {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(filePath);
    if (error || !data) return fallback;
    const text = await data.text();
    if (!text) return fallback;
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, payload) {
  if (!supabaseAdmin) return;
  await ensureBucket();
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(filePath, Buffer.from(JSON.stringify(payload, null, 2), 'utf8'), {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) throw new Error(`Library storage write failed: ${error.message}`);
}

function sanitizeText(v, max = 500) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/<[^>]*>/g, '').trim().slice(0, max);
}

function sanitizeUrl(v) {
  const s = sanitizeText(v, 1000);
  if (!s) return '';
  const lower = s.toLowerCase();
  if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('telegram://') || s.startsWith('/')) {
    return s;
  }
  return '';
}

function sanitizeIdArray(arr) {
  if (!Array.isArray(arr)) return [];
  return Array.from(new Set(arr.map((x) => sanitizeText(x, 120)).filter(Boolean)));
}

// ── Categories ───────────────────────────────────────────────────────────────
async function getCategories({ includeInactive = false } = {}) {
  let cats = await readJson(CATEGORIES_FILE, null);
  if (!Array.isArray(cats) || cats.length === 0) {
    cats = DEFAULT_CATEGORIES.map((c) => ({
      ...c,
      createdAt: '2026-12-03T00:00:00.000Z',
      updatedAt: '2026-12-03T00:00:00.000Z',
    }));
    await writeJson(CATEGORIES_FILE, cats);
  }
  const sorted = [...cats].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  return includeInactive ? sorted : sorted.filter((c) => c.isActive !== false);
}

async function createCategory(payload = {}) {
  const name = sanitizeText(payload.name, 80);
  if (!name) throw Object.assign(new Error('Category name is required'), { status: 400 });
  const cats = await getCategories({ includeInactive: true });
  const slug = sanitizeText(payload.slug, 80) || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (cats.some((c) => c.slug === slug || c.name.toLowerCase() === name.toLowerCase())) {
    throw Object.assign(new Error('Category already exists'), { status: 409 });
  }
  const now = new Date().toISOString();
  const item = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    name,
    slug,
    provider: sanitizeText(payload.provider, 80) || name,
    description: sanitizeText(payload.description, 300),
    icon: sanitizeText(payload.icon, 40) || 'video',
    sortOrder: Number.isFinite(Number(payload.sortOrder)) ? Number(payload.sortOrder) : cats.length + 1,
    isActive: payload.isActive !== false,
    createdAt: now,
    updatedAt: now,
  };
  await writeJson(CATEGORIES_FILE, [...cats, item]);
  return item;
}

async function updateCategory(id, patch = {}) {
  const cats = await getCategories({ includeInactive: true });
  const idx = cats.findIndex((c) => c.id === id);
  if (idx === -1) throw Object.assign(new Error('Category not found'), { status: 404 });
  const updated = {
    ...cats[idx],
    ...(patch.name !== undefined ? { name: sanitizeText(patch.name, 80) } : {}),
    ...(patch.provider !== undefined ? { provider: sanitizeText(patch.provider, 80) } : {}),
    ...(patch.description !== undefined ? { description: sanitizeText(patch.description, 300) } : {}),
    ...(patch.icon !== undefined ? { icon: sanitizeText(patch.icon, 40) } : {}),
    ...(patch.sortOrder !== undefined ? { sortOrder: Number(patch.sortOrder) } : {}),
    ...(patch.isActive !== undefined ? { isActive: Boolean(patch.isActive) } : {}),
    updatedAt: new Date().toISOString(),
  };
  cats[idx] = updated;
  await writeJson(CATEGORIES_FILE, cats);
  return updated;
}

async function reorderCategories(orderedIds = []) {
  const cats = await getCategories({ includeInactive: true });
  const orderMap = new Map(orderedIds.map((id, i) => [id, i + 1]));
  const next = cats.map((c) => ({
    ...c,
    sortOrder: orderMap.has(c.id) ? orderMap.get(c.id) : c.sortOrder,
  }));
  await writeJson(CATEGORIES_FILE, next);
  return next.sort((a, b) => a.sortOrder - b.sortOrder);
}

async function deleteCategory(id) {
  const cats = await getCategories({ includeInactive: true });
  const next = cats.filter((c) => c.id !== id);
  if (next.length === cats.length) throw Object.assign(new Error('Category not found'), { status: 404 });
  await writeJson(CATEGORIES_FILE, next);
  return { deleted: true, id };
}

// ── Resources ────────────────────────────────────────────────────────────────
async function getAllResources({ includeUnpublished = false } = {}) {
  let items = await readJson(RESOURCES_FILE, []);
  if (!Array.isArray(items)) items = [];
  items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return includeUnpublished ? items : items.filter((r) => r.isPublished !== false);
}

async function queryResources(query = {}, { includeUnpublished = false } = {}) {
  let list = await getAllResources({ includeUnpublished });

  if (query.categoryId && query.categoryId !== 'all') {
    list = list.filter((r) => r.categoryId === query.categoryId || r.provider === query.categoryId);
  }
  if (query.resourceType && query.resourceType !== 'all') {
    const types = String(query.resourceType).split(',').map((s) => s.trim().toLowerCase());
    list = list.filter((r) => types.includes(String(r.resourceType || '').toLowerCase()));
  }
  if (query.year && query.year !== 'all') {
    const yq = String(query.year).toLowerCase();
    list = list.filter((r) => String(r.year || '').toLowerCase().includes(yq));
  }
  if (query.subjectId && query.subjectId !== 'all') {
    list = list.filter(
      (r) => r.subjectId === query.subjectId ||
        String(r.subjectName || '').toLowerCase() === String(query.subjectId).toLowerCase()
    );
  }
  if (query.topicId) {
    list = list.filter((r) => Array.isArray(r.topicIds) && r.topicIds.includes(query.topicId));
  }
  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim().toLowerCase();
    list = list.filter((r) =>
      (r.title && r.title.toLowerCase().includes(q)) ||
      (r.description && r.description.toLowerCase().includes(q)) ||
      (r.faculty && r.faculty.toLowerCase().includes(q)) ||
      (r.provider && r.provider.toLowerCase().includes(q)) ||
      (r.subjectName && r.subjectName.toLowerCase().includes(q)) ||
      (Array.isArray(r.topicNames) && r.topicNames.some((t) => t.toLowerCase().includes(q)))
    );
  }

  const total = list.length;
  const page = Math.max(1, parseInt(query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '24', 10)));
  const start = (page - 1) * limit;
  return {
    items: list.slice(start, start + limit),
    total,
    page,
    limit,
    hasMore: start + limit < total,
  };
}

async function createResource(payload = {}) {
  const title = sanitizeText(payload.title, 250);
  if (!title) throw Object.assign(new Error('Resource title is required'), { status: 400 });
  const resourceType = VALID_TYPES.has(String(payload.resourceType || '').toLowerCase())
    ? String(payload.resourceType).toLowerCase()
    : 'video';
  const sourceUrl = sanitizeUrl(payload.sourceUrl);
  if (!sourceUrl) throw Object.assign(new Error('Valid sourceUrl is required'), { status: 400 });

  const all = await getAllResources({ includeUnpublished: true });
  const now = new Date().toISOString();
  const item = {
    id: `lib-${crypto.randomUUID().slice(0, 12)}`,
    title,
    description: sanitizeText(payload.description, 2000),
    resourceType,
    provider: sanitizeText(payload.provider, 80) || 'Other',
    categoryId: sanitizeText(payload.categoryId, 80),
    faculty: sanitizeText(payload.faculty, 120),
    sourceUrl,
    subtitleUrl: sanitizeUrl(payload.subtitleUrl),
    thumbnail: sanitizeUrl(payload.thumbnail),
    duration: sanitizeText(payload.duration, 40),
    fileSize: sanitizeText(payload.fileSize, 40),
    year: sanitizeText(payload.year, 40) || 'All Years',
    courseId: sanitizeText(payload.courseId, 80),
    subjectId: sanitizeText(payload.subjectId, 80),
    subjectName: sanitizeText(payload.subjectName, 140),
    topicIds: sanitizeIdArray(payload.topicIds),
    topicNames: sanitizeIdArray(payload.topicNames),
    relatedMcqIds: sanitizeIdArray(payload.relatedMcqIds),
    relatedResourceIds: sanitizeIdArray(payload.relatedResourceIds),
    relatedClinicalCaseIds: sanitizeIdArray(payload.relatedClinicalCaseIds),
    isPremium: Boolean(payload.isPremium),
    isPublished: payload.isPublished !== false,
    createdAt: now,
    updatedAt: now,
  };
  await writeJson(RESOURCES_FILE, [item, ...all]);
  return item;
}

async function updateResource(id, patch = {}) {
  const all = await getAllResources({ includeUnpublished: true });
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) throw Object.assign(new Error('Resource not found'), { status: 404 });
  const cur = all[idx];
  const updated = {
    ...cur,
    ...(patch.title !== undefined ? { title: sanitizeText(patch.title, 250) } : {}),
    ...(patch.description !== undefined ? { description: sanitizeText(patch.description, 2000) } : {}),
    ...(patch.resourceType !== undefined && VALID_TYPES.has(String(patch.resourceType).toLowerCase())
      ? { resourceType: String(patch.resourceType).toLowerCase() } : {}),
    ...(patch.provider !== undefined ? { provider: sanitizeText(patch.provider, 80) } : {}),
    ...(patch.categoryId !== undefined ? { categoryId: sanitizeText(patch.categoryId, 80) } : {}),
    ...(patch.faculty !== undefined ? { faculty: sanitizeText(patch.faculty, 120) } : {}),
    ...(patch.sourceUrl !== undefined ? { sourceUrl: sanitizeUrl(patch.sourceUrl) } : {}),
    ...(patch.subtitleUrl !== undefined ? { subtitleUrl: sanitizeUrl(patch.subtitleUrl) } : {}),
    ...(patch.thumbnail !== undefined ? { thumbnail: sanitizeUrl(patch.thumbnail) } : {}),
    ...(patch.duration !== undefined ? { duration: sanitizeText(patch.duration, 40) } : {}),
    ...(patch.fileSize !== undefined ? { fileSize: sanitizeText(patch.fileSize, 40) } : {}),
    ...(patch.year !== undefined ? { year: sanitizeText(patch.year, 40) } : {}),
    ...(patch.courseId !== undefined ? { courseId: sanitizeText(patch.courseId, 80) } : {}),
    ...(patch.subjectId !== undefined ? { subjectId: sanitizeText(patch.subjectId, 80) } : {}),
    ...(patch.subjectName !== undefined ? { subjectName: sanitizeText(patch.subjectName, 140) } : {}),
    ...(patch.topicIds !== undefined ? { topicIds: sanitizeIdArray(patch.topicIds) } : {}),
    ...(patch.topicNames !== undefined ? { topicNames: sanitizeIdArray(patch.topicNames) } : {}),
    ...(patch.relatedMcqIds !== undefined ? { relatedMcqIds: sanitizeIdArray(patch.relatedMcqIds) } : {}),
    ...(patch.relatedResourceIds !== undefined ? { relatedResourceIds: sanitizeIdArray(patch.relatedResourceIds) } : {}),
    ...(patch.relatedClinicalCaseIds !== undefined ? { relatedClinicalCaseIds: sanitizeIdArray(patch.relatedClinicalCaseIds) } : {}),
    ...(patch.isPremium !== undefined ? { isPremium: Boolean(patch.isPremium) } : {}),
    ...(patch.isPublished !== undefined ? { isPublished: Boolean(patch.isPublished) } : {}),
    updatedAt: new Date().toISOString(),
  };
  all[idx] = updated;
  await writeJson(RESOURCES_FILE, all);
  return updated;
}

async function deleteResource(id) {
  const all = await getAllResources({ includeUnpublished: true });
  const next = all.filter((r) => r.id !== id);
  if (next.length === all.length) throw Object.assign(new Error('Resource not found'), { status: 404 });
  await writeJson(RESOURCES_FILE, next);
  return { deleted: true, id };
}

// ── Dynamic Integrated Relationship Resolver ─────────────────────────────────
// Never invents fake relationships; omits empty sections cleanly.
async function resolveRelatedContent(resource, { isSubscribed = false } = {}) {
  const allResources = await getAllResources({ includeUnpublished: false });

  // 1. Related Resources (explicitly linked + same topicIds)
  const explicitIds = new Set(resource.relatedResourceIds || []);
  const topicSet = new Set(resource.topicIds || []);

  const linkedResources = allResources.filter((r) => {
    if (r.id === resource.id) return false;
    if (explicitIds.has(r.id)) return true;
    if (topicSet.size > 0 && Array.isArray(r.topicIds)) {
      return r.topicIds.some((tid) => topicSet.has(tid));
    }
    return false;
  });

  const relatedVideos = linkedResources.filter((r) => r.resourceType === 'video');
  const relatedBooksAndPdfs = linkedResources.filter((r) => ['pdf', 'book', 'ppt', 'document'].includes(r.resourceType));
  const relatedNotes = linkedResources.filter((r) => ['note', 'image'].includes(r.resourceType));

  // 2. Related MCQs (by explicit relatedMcqIds AND linked topicIds from Supabase)
  const relatedMcqTopics = [];
  let relatedMcqItems = [];
  if (supabaseAdmin) {
    try {
      if (topicSet.size > 0) {
        const tIds = Array.from(topicSet);
        const { data: tRows } = await supabaseAdmin
          .from('topics')
          .select('id, title, subject_id, mcqs(id, question, options, task_type)')
          .in('id', tIds);
        if (Array.isArray(tRows)) {
          for (const t of tRows) {
            const list = Array.isArray(t.mcqs) ? t.mcqs : [];
            if (list.length > 0) {
              relatedMcqTopics.push({
                topicId: t.id,
                topicTitle: t.title,
                count: list.length,
              });
              if (isSubscribed) {
                for (const m of list.slice(0, 15)) {
                  relatedMcqItems.push({
                    id: m.id,
                    topicId: t.id,
                    topicTitle: t.title,
                    question: m.question,
                    options: m.options,
                    taskType: m.task_type || 'test_question',
                  });
                }
              }
            }
          }
        }
      }

      if (Array.isArray(resource.relatedMcqIds) && resource.relatedMcqIds.length > 0 && isSubscribed) {
        const { data: mRows } = await supabaseAdmin
          .from('mcqs')
          .select('id, topic_id, question, options, task_type')
          .in('id', resource.relatedMcqIds);
        if (Array.isArray(mRows)) {
          const seen = new Set(relatedMcqItems.map((m) => m.id));
          for (const m of mRows) {
            if (!seen.has(m.id)) {
              relatedMcqItems.push({
                id: m.id,
                topicId: m.topic_id,
                question: m.question,
                options: m.options,
                taskType: m.task_type || 'test_question',
              });
            }
          }
        }
      }
    } catch {}
  }

  // 3. Related Clinical Cases (explicitly linked)
  let relatedClinicalCases = [];
  if (Array.isArray(resource.relatedClinicalCaseIds) && resource.relatedClinicalCaseIds.length > 0) {
    try {
      const allCases = await clinicalCaseStore.getAllCases();
      const cSet = new Set(resource.relatedClinicalCaseIds);
      relatedClinicalCases = (allCases || [])
        .filter((c) => cSet.has(c.id) && c.status !== 'scheduled')
        .map((c) => ({
          id: c.id,
          title: c.title,
          specialty: c.specialty,
          difficulty: c.difficulty,
          totalQuestions: c.totalQuestions,
        }));
    } catch {}
  }

  return {
    relatedMcqTopics,
    relatedMcqItems,
    relatedBooksAndPdfs,
    relatedNotes,
    relatedVideos,
    relatedClinicalCases,
  };
}

async function getResourceWithRelated(id, { isSubscribed = false, includeUnpublished = false } = {}) {
  const all = await getAllResources({ includeUnpublished });
  const resource = all.find((r) => r.id === id);
  if (!resource) return null;
  const related = await resolveRelatedContent(resource, { isSubscribed });
  return { resource, related };
}

async function getResourcesByTopic(topicId) {
  const all = await getAllResources({ includeUnpublished: false });
  const matched = all.filter((r) => Array.isArray(r.topicIds) && r.topicIds.includes(topicId));
  return {
    videos: matched.filter((r) => r.resourceType === 'video'),
    booksAndPdfs: matched.filter((r) => ['pdf', 'book', 'ppt', 'document'].includes(r.resourceType)),
    notes: matched.filter((r) => ['note', 'image'].includes(r.resourceType)),
    all: matched,
  };
}

// ── Per-User Learning Progress ───────────────────────────────────────────────
function progressPath(userId) {
  return `library/progress/${userId}.json`;
}

async function getUserProgress(userId) {
  const list = await readJson(progressPath(userId), []);
  return Array.isArray(list) ? list : [];
}

async function saveUserProgress(userId, payload = {}) {
  const resourceId = sanitizeText(payload.resourceId, 120);
  if (!resourceId) throw Object.assign(new Error('resourceId is required'), { status: 400 });

  const list = await getUserProgress(userId);
  const now = new Date().toISOString();
  const idx = list.findIndex((p) => p.resourceId === resourceId);
  const prev = idx >= 0 ? list[idx] : {};

  const lastPosition = Math.max(0, Number(payload.lastPosition ?? prev.lastPosition ?? 0));
  const totalDuration = Math.max(0, Number(payload.totalDuration ?? prev.totalDuration ?? 0));
  const watchedDelta = Math.max(0, Number(payload.watchedDelta ?? 0));
  const watchedDuration = Math.max(
    Number(prev.watchedDuration || 0) + watchedDelta,
    Number(payload.watchedDuration ?? 0)
  );
  const completed = Boolean(
    payload.completed ||
    prev.completed ||
    (totalDuration > 30 && lastPosition / totalDuration >= 0.9)
  );

  const entry = {
    userId,
    resourceId,
    title: sanitizeText(payload.title || prev.title, 250),
    resourceType: sanitizeText(payload.resourceType || prev.resourceType, 30) || 'video',
    provider: sanitizeText(payload.provider || prev.provider, 80),
    subjectName: sanitizeText(payload.subjectName || prev.subjectName, 140),
    thumbnail: sanitizeUrl(payload.thumbnail || prev.thumbnail),
    sourceUrl: sanitizeUrl(payload.sourceUrl || prev.sourceUrl),
    lastPosition,
    totalDuration,
    watchedDuration,
    completed,
    lastTopicId: sanitizeText(payload.lastTopicId || prev.lastTopicId, 120),
    lastAccessedAt: now,
  };

  const next = [entry, ...list.filter((p) => p.resourceId !== resourceId)].slice(0, 150);
  await writeJson(progressPath(userId), next);
  return entry;
}

module.exports = {
  getCategories,
  createCategory,
  updateCategory,
  reorderCategories,
  deleteCategory,
  queryResources,
  getAllResources,
  createResource,
  updateResource,
  deleteResource,
  getResourceWithRelated,
  getResourcesByTopic,
  getUserProgress,
  saveUserProgress,
};
