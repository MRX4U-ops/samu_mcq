/**
 * bookmarkStore.js — Persistent per-user Saved Vault service.
 *
 * Uses Supabase Postgres tables (`bookmarks`, `bookmark_folders`) when available,
 * and seamlessly falls back to per-user JSON files in the private Supabase Storage
 * bucket (`system-state/bookmarks/<userId>.json`) if the SQL tables are not yet
 * created. Every operation is strictly scoped to `userId` derived from the
 * verified JWT (`req.user.id`).
 */
const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');

const BUCKET = 'system-state';
const ALLOWED_TYPES = new Set([
  'mcq',
  'situational_task',
  'topic',
  'master_topic',
  'drug',
  'drug_classification',
  'pharmacology_note',
  'clinical_case',
  'video',
  'study_note',
  'explanation',
  'ai_response',
  'resource',
]);

const DEFAULT_FOLDERS = [
  'General',
  'Important MCQs',
  'Pharmacology',
  'Pathology',
  'Clinical Cases',
  'Revision',
];

const MAX_BOOKMARKS_PER_USER = 2000;
const MAX_FOLDERS_PER_USER = 30;

// Cached check for whether Postgres tables exist
let pgTablesAvailable = null;
let pgCheckTs = 0;
const PG_CHECK_TTL_MS = 5 * 60 * 1000;

async function hasPgTables() {
  const now = Date.now();
  if (pgTablesAvailable !== null && now - pgCheckTs < PG_CHECK_TTL_MS) {
    return pgTablesAvailable;
  }
  if (!supabaseAdmin) {
    pgTablesAvailable = false;
    pgCheckTs = now;
    return false;
  }
  try {
    const { error: fErr } = await supabaseAdmin
      .from('bookmark_folders')
      .select('id')
      .limit(1);
    const { error: bErr } = await supabaseAdmin
      .from('bookmarks')
      .select('id')
      .limit(1);
    pgTablesAvailable = !fErr && !bErr;
  } catch {
    pgTablesAvailable = false;
  }
  pgCheckTs = now;
  return pgTablesAvailable;
}

// ── Sanitization Helpers ─────────────────────────────────────────────────────
function sanitizePlainText(val, maxLen = 500) {
  if (val === null || val === undefined) return '';
  let s = String(val);
  // Strip HTML tags & control chars (preserve newlines/tabs)
  s = s.replace(/<[^>]*>/g, '');
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  s = s.trim();
  if (s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

function sanitizeRoute(route) {
  const s = sanitizePlainText(route, 300);
  if (!s || !s.startsWith('/')) return '/home';
  if (s.startsWith('//') || s.toLowerCase().includes('javascript:')) return '/home';
  return s;
}

function sanitizeMetadata(meta) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return {};
  const clean = {};
  const keys = Object.keys(meta).slice(0, 20);
  for (const k of keys) {
    const key = sanitizePlainText(k, 40);
    if (!key) continue;
    const v = meta[k];
    if (v === null || v === undefined) continue;
    if (typeof v === 'string') clean[key] = sanitizePlainText(v, 300);
    else if (typeof v === 'number' && Number.isFinite(v)) clean[key] = v;
    else if (typeof v === 'boolean') clean[key] = v;
  }
  try {
    if (JSON.stringify(clean).length > 4096) return {};
  } catch {
    return {};
  }
  return clean;
}

function validateContentType(type) {
  const t = sanitizePlainText(type, 40).toLowerCase();
  if (!ALLOWED_TYPES.has(t)) {
    const err = new Error(`Unsupported content_type: ${t || '(empty)'}`);
    err.status = 400;
    throw err;
  }
  return t;
}

// ── Storage Fallback Helpers (private system-state bucket) ───────────────────
function storagePath(userId) {
  return `bookmarks/${userId}.json`;
}

async function ensureBucket() {
  if (!supabaseAdmin) return;
  try {
    const { data: buckets } = await supabaseAdmin.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET)) {
      await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
    }
  } catch {
    // Non-fatal
  }
}

function createDefaultVault(userId) {
  const now = new Date().toISOString();
  const folders = DEFAULT_FOLDERS.map((name, idx) => ({
    id: crypto.randomUUID(),
    user_id: userId,
    name,
    is_default: idx === 0,
    created_at: now,
    updated_at: now,
  }));
  return { folders, bookmarks: [] };
}

async function readStorageVault(userId) {
  if (!supabaseAdmin) return createDefaultVault(userId);
  try {
    const { data, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .download(storagePath(userId));
    if (error || !data) {
      const fresh = createDefaultVault(userId);
      await writeStorageVault(userId, fresh);
      return fresh;
    }
    const text = await data.text();
    const parsed = JSON.parse(text);
    const folders = Array.isArray(parsed.folders) && parsed.folders.length > 0
      ? parsed.folders
      : createDefaultVault(userId).folders;
    const bookmarks = Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [];
    return { folders, bookmarks };
  } catch {
    return createDefaultVault(userId);
  }
}

async function writeStorageVault(userId, vault) {
  if (!supabaseAdmin) return;
  await ensureBucket();
  const payload = JSON.stringify({
    folders: vault.folders || [],
    bookmarks: vault.bookmarks || [],
  });
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(storagePath(userId), Buffer.from(payload, 'utf8'), {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) throw new Error(`Failed to persist bookmarks: ${error.message}`);
}

// ── Postgres Helpers ─────────────────────────────────────────────────────────
async function ensurePgDefaultFolders(userId) {
  const { data: existing, error } = await supabaseAdmin
    .from('bookmark_folders')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  if (existing && existing.length > 0) return existing;

  const rows = DEFAULT_FOLDERS.map((name, idx) => ({
    user_id: userId,
    name,
    is_default: idx === 0,
  }));
  const { data: inserted, error: insErr } = await supabaseAdmin
    .from('bookmark_folders')
    .insert(rows)
    .select('*');
  if (insErr) throw insErr;
  return inserted || [];
}

async function readUserVaultRaw(userId) {
  if (await hasPgTables()) {
    const folders = await ensurePgDefaultFolders(userId);
    const { data: bookmarks, error } = await supabaseAdmin
      .from('bookmarks')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return { mode: 'pg', folders, bookmarks: bookmarks || [] };
  }
  const vault = await readStorageVault(userId);
  return { mode: 'storage', folders: vault.folders, bookmarks: vault.bookmarks };
}

function getDefaultFolderId(folders) {
  const def = folders.find((f) => f.is_default || f.name.toLowerCase() === 'general');
  return def ? def.id : (folders[0]?.id || null);
}

function resolveFolderId(folders, requestedFolderId, requestedFolderName) {
  if (requestedFolderId) {
    const byId = folders.find((f) => f.id === requestedFolderId);
    if (byId) return byId.id;
  }
  if (requestedFolderName) {
    const target = String(requestedFolderName).trim().toLowerCase();
    const byName = folders.find((f) => f.name.toLowerCase() === target);
    if (byName) return byName.id;
  }
  return getDefaultFolderId(folders);
}

// ── Query & Filtering ────────────────────────────────────────────────────────
function filterAndSortBookmarks(bookmarks, folders, query = {}) {
  const folderMap = new Map(folders.map((f) => [f.id, f.name]));
  const defaultFolderId = getDefaultFolderId(folders);

  const enriched = bookmarks.map((b) => {
    const fId = b.folder_id && folderMap.has(b.folder_id) ? b.folder_id : defaultFolderId;
    return {
      ...b,
      folder_id: fId,
      folder_name: folderMap.get(fId) || 'General',
    };
  });

  // Counts before filtering
  const countsByType = {};
  const countsByFolder = {};
  for (const b of enriched) {
    countsByType[b.content_type] = (countsByType[b.content_type] || 0) + 1;
    if (b.folder_id) {
      countsByFolder[b.folder_id] = (countsByFolder[b.folder_id] || 0) + 1;
    }
  }

  let list = enriched;

  if (query.category && query.category !== 'all') {
    const cats = String(query.category)
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (cats.length > 0) {
      list = list.filter((b) => cats.includes(b.content_type));
    }
  }

  if (query.folderId && query.folderId !== 'all') {
    list = list.filter((b) => b.folder_id === query.folderId);
  }

  if (query.priorityOnly === 'true' || query.priorityOnly === true) {
    list = list.filter((b) => Boolean(b.is_priority));
  }

  if (query.search && String(query.search).trim()) {
    const q = String(query.search).trim().toLowerCase();
    list = list.filter((b) =>
      (b.title && b.title.toLowerCase().includes(q)) ||
      (b.description && b.description.toLowerCase().includes(q)) ||
      (b.subject && b.subject.toLowerCase().includes(q)) ||
      (b.topic && b.topic.toLowerCase().includes(q)) ||
      (b.personal_note && b.personal_note.toLowerCase().includes(q)) ||
      (b.folder_name && b.folder_name.toLowerCase().includes(q))
    );
  }

  const sort = query.sort || 'newest';
  list.sort((a, b) => {
    if (sort === 'priority') {
      if (Boolean(b.is_priority) !== Boolean(a.is_priority)) {
        return b.is_priority ? 1 : -1;
      }
      return new Date(b.created_at) - new Date(a.created_at);
    }
    if (sort === 'oldest') {
      return new Date(a.created_at) - new Date(b.created_at);
    }
    if (sort === 'az') {
      return (a.title || '').localeCompare(b.title || '');
    }
    if (sort === 'subject') {
      const sCmp = (a.subject || 'zzz').localeCompare(b.subject || 'zzz');
      if (sCmp !== 0) return sCmp;
      return (a.title || '').localeCompare(b.title || '');
    }
    // newest default
    return new Date(b.created_at) - new Date(a.created_at);
  });

  return {
    bookmarks: list,
    folders,
    totalCount: enriched.length,
    filteredCount: list.length,
    countsByType,
    countsByFolder,
  };
}

// ── Public Service API ───────────────────────────────────────────────────────
async function getVault(userId, query = {}) {
  const { folders, bookmarks } = await readUserVaultRaw(userId);
  return filterAndSortBookmarks(bookmarks, folders, query);
}

async function addBookmark(userId, payload = {}) {
  const contentType = validateContentType(payload.content_type);
  const contentId = sanitizePlainText(payload.content_id, 200);
  if (!contentId) {
    const err = new Error('content_id is required');
    err.status = 400;
    throw err;
  }

  const title = sanitizePlainText(payload.title, 300) || 'Saved Item';
  const description = sanitizePlainText(payload.description, 600);
  const subject = sanitizePlainText(payload.subject, 150);
  const topic = sanitizePlainText(payload.topic, 150);
  const personalNote = sanitizePlainText(payload.personal_note, 1500);
  const isPriority = Boolean(payload.is_priority);
  const targetRoute = sanitizeRoute(payload.target_route);
  const metadata = sanitizeMetadata(payload.metadata);

  const raw = await readUserVaultRaw(userId);
  const existing = raw.bookmarks.find(
    (b) => b.content_type === contentType && b.content_id === contentId
  );
  if (existing) {
    const folderName = raw.folders.find((f) => f.id === existing.folder_id)?.name || 'General';
    return { created: false, duplicate: true, bookmark: { ...existing, folder_name: folderName } };
  }

  if (raw.bookmarks.length >= MAX_BOOKMARKS_PER_USER) {
    const err = new Error(`Bookmark limit (${MAX_BOOKMARKS_PER_USER}) reached`);
    err.status = 400;
    throw err;
  }

  const folderId = resolveFolderId(raw.folders, payload.folder_id, payload.folder_name);
  const folderName = raw.folders.find((f) => f.id === folderId)?.name || 'General';
  const now = new Date().toISOString();

  if (raw.mode === 'pg') {
    const { data, error } = await supabaseAdmin
      .from('bookmarks')
      .insert({
        user_id: userId,
        content_type: contentType,
        content_id: contentId,
        title,
        description,
        subject,
        topic,
        folder_id: folderId,
        personal_note: personalNote,
        is_priority: isPriority,
        target_route: targetRoute,
        metadata,
      })
      .select('*')
      .single();
    if (error) {
      if (error.code === '23505') {
        // Race condition duplicate
        const { data: dup } = await supabaseAdmin
          .from('bookmarks')
          .select('*')
          .eq('user_id', userId)
          .eq('content_type', contentType)
          .eq('content_id', contentId)
          .maybeSingle();
        return { created: false, duplicate: true, bookmark: { ...dup, folder_name: folderName } };
      }
      throw error;
    }
    return { created: true, duplicate: false, bookmark: { ...data, folder_name: folderName } };
  }

  const record = {
    id: crypto.randomUUID(),
    user_id: userId,
    content_type: contentType,
    content_id: contentId,
    title,
    description,
    subject,
    topic,
    folder_id: folderId,
    personal_note: personalNote,
    is_priority: isPriority,
    target_route: targetRoute,
    metadata,
    created_at: now,
    updated_at: now,
  };
  const nextVault = {
    folders: raw.folders,
    bookmarks: [record, ...raw.bookmarks],
  };
  await writeStorageVault(userId, nextVault);
  return { created: true, duplicate: false, bookmark: { ...record, folder_name: folderName } };
}

async function toggleBookmark(userId, payload = {}) {
  const contentType = validateContentType(payload.content_type);
  const contentId = sanitizePlainText(payload.content_id, 200);
  if (!contentId) {
    const err = new Error('content_id is required');
    err.status = 400;
    throw err;
  }

  const raw = await readUserVaultRaw(userId);
  const existing = raw.bookmarks.find(
    (b) => b.content_type === contentType && b.content_id === contentId
  );

  if (existing) {
    if (raw.mode === 'pg') {
      const { error } = await supabaseAdmin
        .from('bookmarks')
        .delete()
        .eq('id', existing.id)
        .eq('user_id', userId);
      if (error) throw error;
    } else {
      await writeStorageVault(userId, {
        folders: raw.folders,
        bookmarks: raw.bookmarks.filter((b) => b.id !== existing.id),
      });
    }
    return { bookmarked: false, removedId: existing.id };
  }

  const { bookmark } = await addBookmark(userId, payload);
  return { bookmarked: true, bookmark };
}

async function updateBookmark(userId, bookmarkId, patch = {}) {
  const id = sanitizePlainText(bookmarkId, 100);
  if (!id) {
    const err = new Error('Bookmark ID is required');
    err.status = 400;
    throw err;
  }

  const raw = await readUserVaultRaw(userId);
  const existing = raw.bookmarks.find((b) => b.id === id);
  if (!existing) {
    const err = new Error('Bookmark not found');
    err.status = 404;
    throw err;
  }

  const updates = { updated_at: new Date().toISOString() };
  if (patch.folder_id !== undefined || patch.folder_name !== undefined) {
    updates.folder_id = resolveFolderId(raw.folders, patch.folder_id, patch.folder_name);
  }
  if (patch.personal_note !== undefined) {
    updates.personal_note = sanitizePlainText(patch.personal_note, 1500);
  }
  if (patch.is_priority !== undefined) {
    updates.is_priority = Boolean(patch.is_priority);
  }

  if (raw.mode === 'pg') {
    const { data, error } = await supabaseAdmin
      .from('bookmarks')
      .update(updates)
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw error;
    const folderName = raw.folders.find((f) => f.id === data.folder_id)?.name || 'General';
    return { ...data, folder_name: folderName };
  }

  const updated = { ...existing, ...updates };
  const nextBookmarks = raw.bookmarks.map((b) => (b.id === id ? updated : b));
  await writeStorageVault(userId, { folders: raw.folders, bookmarks: nextBookmarks });
  const folderName = raw.folders.find((f) => f.id === updated.folder_id)?.name || 'General';
  return { ...updated, folder_name: folderName };
}

async function deleteBookmark(userId, bookmarkId) {
  const id = sanitizePlainText(bookmarkId, 100);
  const raw = await readUserVaultRaw(userId);
  const existing = raw.bookmarks.find((b) => b.id === id);
  if (!existing) {
    const err = new Error('Bookmark not found');
    err.status = 404;
    throw err;
  }

  if (raw.mode === 'pg') {
    const { error } = await supabaseAdmin
      .from('bookmarks')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
  } else {
    await writeStorageVault(userId, {
      folders: raw.folders,
      bookmarks: raw.bookmarks.filter((b) => b.id !== id),
    });
  }
  return { deleted: true, id };
}

async function bulkAction(userId, { action, ids = [], folderId } = {}) {
  const raw = await readUserVaultRaw(userId);
  const validIds = Array.isArray(ids)
    ? ids.map((x) => sanitizePlainText(x, 100)).filter(Boolean)
    : [];

  if (action === 'clear_all') {
    if (raw.mode === 'pg') {
      const { error } = await supabaseAdmin
        .from('bookmarks')
        .delete()
        .eq('user_id', userId);
      if (error) throw error;
    } else {
      await writeStorageVault(userId, { folders: raw.folders, bookmarks: [] });
    }
    return { success: true, affected: raw.bookmarks.length };
  }

  if (validIds.length === 0) {
    const err = new Error('No bookmark IDs provided');
    err.status = 400;
    throw err;
  }

  if (action === 'delete') {
    if (raw.mode === 'pg') {
      const { error } = await supabaseAdmin
        .from('bookmarks')
        .delete()
        .eq('user_id', userId)
        .in('id', validIds);
      if (error) throw error;
    } else {
      const idSet = new Set(validIds);
      await writeStorageVault(userId, {
        folders: raw.folders,
        bookmarks: raw.bookmarks.filter((b) => !idSet.has(b.id)),
      });
    }
    return { success: true, affected: validIds.length };
  }

  if (action === 'move') {
    const targetFolderId = resolveFolderId(raw.folders, folderId, null);
    const now = new Date().toISOString();
    if (raw.mode === 'pg') {
      const { error } = await supabaseAdmin
        .from('bookmarks')
        .update({ folder_id: targetFolderId, updated_at: now })
        .eq('user_id', userId)
        .in('id', validIds);
      if (error) throw error;
    } else {
      const idSet = new Set(validIds);
      await writeStorageVault(userId, {
        folders: raw.folders,
        bookmarks: raw.bookmarks.map((b) =>
          idSet.has(b.id) ? { ...b, folder_id: targetFolderId, updated_at: now } : b
        ),
      });
    }
    return { success: true, affected: validIds.length, folder_id: targetFolderId };
  }

  const err = new Error('Invalid bulk action');
  err.status = 400;
  throw err;
}

// ── Folder CRUD ──────────────────────────────────────────────────────────────
async function createFolder(userId, nameInput) {
  const name = sanitizePlainText(nameInput, 50);
  if (!name) {
    const err = new Error('Folder name is required');
    err.status = 400;
    throw err;
  }

  const raw = await readUserVaultRaw(userId);
  if (raw.folders.length >= MAX_FOLDERS_PER_USER) {
    const err = new Error(`Folder limit (${MAX_FOLDERS_PER_USER}) reached`);
    err.status = 400;
    throw err;
  }
  if (raw.folders.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
    const err = new Error('A folder with this name already exists');
    err.status = 409;
    throw err;
  }

  const now = new Date().toISOString();
  if (raw.mode === 'pg') {
    const { data, error } = await supabaseAdmin
      .from('bookmark_folders')
      .insert({ user_id: userId, name, is_default: false })
      .select('*')
      .single();
    if (error) throw error;
    return data;
  }

  const folder = {
    id: crypto.randomUUID(),
    user_id: userId,
    name,
    is_default: false,
    created_at: now,
    updated_at: now,
  };
  await writeStorageVault(userId, {
    folders: [...raw.folders, folder],
    bookmarks: raw.bookmarks,
  });
  return folder;
}

async function renameFolder(userId, folderId, nameInput) {
  const id = sanitizePlainText(folderId, 100);
  const name = sanitizePlainText(nameInput, 50);
  if (!name) {
    const err = new Error('Folder name is required');
    err.status = 400;
    throw err;
  }

  const raw = await readUserVaultRaw(userId);
  const existing = raw.folders.find((f) => f.id === id);
  if (!existing) {
    const err = new Error('Folder not found');
    err.status = 404;
    throw err;
  }
  if (existing.is_default || existing.name.toLowerCase() === 'general') {
    const err = new Error('The General folder cannot be renamed');
    err.status = 400;
    throw err;
  }
  if (raw.folders.some((f) => f.id !== id && f.name.toLowerCase() === name.toLowerCase())) {
    const err = new Error('A folder with this name already exists');
    err.status = 409;
    throw err;
  }

  const now = new Date().toISOString();
  if (raw.mode === 'pg') {
    const { data, error } = await supabaseAdmin
      .from('bookmark_folders')
      .update({ name, updated_at: now })
      .eq('id', id)
      .eq('user_id', userId)
      .select('*')
      .single();
    if (error) throw error;
    return data;
  }

  const updated = { ...existing, name, updated_at: now };
  await writeStorageVault(userId, {
    folders: raw.folders.map((f) => (f.id === id ? updated : f)),
    bookmarks: raw.bookmarks,
  });
  return updated;
}

async function deleteFolder(userId, folderId) {
  const id = sanitizePlainText(folderId, 100);
  const raw = await readUserVaultRaw(userId);
  const existing = raw.folders.find((f) => f.id === id);
  if (!existing) {
    const err = new Error('Folder not found');
    err.status = 404;
    throw err;
  }
  if (existing.is_default || existing.name.toLowerCase() === 'general') {
    const err = new Error('The General folder cannot be deleted');
    err.status = 400;
    throw err;
  }

  const generalId = getDefaultFolderId(raw.folders);
  const now = new Date().toISOString();

  // Move any bookmarks in this folder to General so nothing is silently lost
  if (raw.mode === 'pg') {
    if (generalId) {
      await supabaseAdmin
        .from('bookmarks')
        .update({ folder_id: generalId, updated_at: now })
        .eq('user_id', userId)
        .eq('folder_id', id);
    }
    const { error } = await supabaseAdmin
      .from('bookmark_folders')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (error) throw error;
  } else {
    const nextBookmarks = raw.bookmarks.map((b) =>
      b.folder_id === id ? { ...b, folder_id: generalId, updated_at: now } : b
    );
    await writeStorageVault(userId, {
      folders: raw.folders.filter((f) => f.id !== id),
      bookmarks: nextBookmarks,
    });
  }
  return { deleted: true, id, movedToFolderId: generalId };
}

module.exports = {
  ALLOWED_TYPES,
  getVault,
  addBookmark,
  toggleBookmark,
  updateBookmark,
  deleteBookmark,
  bulkAction,
  createFolder,
  renameFolder,
  deleteFolder,
};
