const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const {
  PHARMACOLOGY_CATEGORIES,
  DRUG_CLASSIFICATIONS,
  DRUG_SEED,
  PHARMACOLOGY_EXAM_BANK,
} = require('../data/drugCatalogSeed');
const { applyExamEnrichments } = require('../data/drugCatalogExamEnrichment');

const STATE_BUCKET = 'system-state';
const DRUGS_FILE = 'drugs/drugs.json';
const CLASSES_FILE = 'drugs/classifications.json';
const REVISIONS_FILE = 'drugs/revisions.json';

const VALID_STATUSES = ['draft', 'under_review', 'verified', 'published', 'archived'];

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
            fileSizeLimit: 20971520,
          });
        }
      } catch (err) {
        console.warn('[drugStore] bucket init warning:', err.message);
      }
    })();
  }
  return bucketReady;
}

async function readJson(filePath, fallback) {
  await ensureBucket();
  try {
    const { data, error } = await supabaseAdmin.storage.from(STATE_BUCKET).download(filePath);
    if (error || !data) return fallback;
    const text = await data.text();
    if (!text) return fallback;
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, payload) {
  await ensureBucket();
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  const { error } = await supabaseAdmin.storage
    .from(STATE_BUCKET)
    .upload(filePath, body, { upsert: true, contentType: 'application/json' });
  if (error) throw new Error(`Storage write failed for ${filePath}: ${error.message}`);
}

let cachedDrugs = null;
let cachedClasses = null;
let cacheAt = 0;
const CACHE_TTL_MS = 60 * 1000;

async function getAllDrugs(force = false) {
  if (!force && cachedDrugs && Date.now() - cacheAt < CACHE_TTL_MS) {
    return cachedDrugs;
  }
  let stored = await readJson(DRUGS_FILE, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    stored = DRUG_SEED.map((d) => ({
      ...d,
      createdAt: d.createdAt || '2025-11-01T00:00:00.000Z',
      updatedAt: d.updatedAt || '2025-11-01T00:00:00.000Z',
    }));
    await writeJson(DRUGS_FILE, stored).catch((err) => {
      console.warn('[drugStore] seed drugs sync skipped:', err.message);
    });
  } else {
    // Merge any newly added seed drugs without overwriting existing admin edits
    const existingIds = new Set(stored.map((d) => d.id));
    const additions = DRUG_SEED.filter((d) => d && d.id && !existingIds.has(d.id)).map((d) => ({
      ...d,
      createdAt: d.createdAt || '2026-12-06T00:00:00.000Z',
      updatedAt: d.updatedAt || '2026-12-06T00:00:00.000Z',
    }));
    const { drugs: enrichedExisting } = applyExamEnrichments(stored, []);
    const needsEnrichSync = additions.length > 0 || enrichedExisting.some((d, i) => d !== stored[i]);
    if (needsEnrichSync) {
      stored = [...enrichedExisting, ...additions];
      await writeJson(DRUGS_FILE, stored).catch((err) => {
        console.warn('[drugStore] seed drugs merge skipped:', err.message);
      });
    }
  }
  cachedDrugs = stored;
  cacheAt = Date.now();
  return stored;
}

async function getAllClassifications(force = false) {
  if (!force && cachedClasses && Date.now() - cacheAt < CACHE_TTL_MS) {
    return cachedClasses;
  }
  let stored = await readJson(CLASSES_FILE, null);
  if (!Array.isArray(stored) || stored.length === 0) {
    stored = DRUG_CLASSIFICATIONS;
    await writeJson(CLASSES_FILE, stored).catch((err) => {
      console.warn('[drugStore] seed classes sync skipped:', err.message);
    });
  } else {
    const existingIds = new Set(stored.map((c) => c.id));
    const additions = DRUG_CLASSIFICATIONS.filter((c) => c && c.id && !existingIds.has(c.id));
    const seedClassById = new Map(DRUG_CLASSIFICATIONS.map((c) => [c.id, c]));
    let changed = additions.length > 0;
    const synced = stored.map((c) => {
      const seedCls = seedClassById.get(c.id);
      if (!seedCls) return c;
      const mergedIds = Array.from(new Set([...(c.drugIds || []), ...(seedCls.drugIds || [])]));
      const mergedPts = Array.from(new Set([...(c.mbbsPoints || []), ...(seedCls.mbbsPoints || [])]));
      const needsTreeSync = seedCls.tree && JSON.stringify(c.tree || null) !== JSON.stringify(seedCls.tree);
      const needsSubSync = seedCls.subclasses && JSON.stringify(c.subclasses || []) !== JSON.stringify(seedCls.subclasses);
      if (
        mergedIds.length !== (c.drugIds || []).length ||
        mergedPts.length !== (c.mbbsPoints || []).length ||
        needsTreeSync ||
        needsSubSync ||
        (seedCls.name && c.name !== seedCls.name)
      ) {
        changed = true;
        return {
          ...c,
          name: seedCls.name || c.name,
          subclasses: seedCls.subclasses || c.subclasses,
          tree: seedCls.tree || c.tree,
          drugIds: mergedIds,
          mbbsPoints: mergedPts,
        };
      }
      return c;
    });
    if (changed) {
      stored = [...synced, ...additions];
      await writeJson(CLASSES_FILE, stored).catch((err) => {
        console.warn('[drugStore] seed classes merge skipped:', err.message);
      });
    }
  }
  cachedClasses = stored;
  return stored;
}

async function appendRevision({ drugId, drugName, action, prevStatus, nextStatus, admin }) {
  const logs = (await readJson(REVISIONS_FILE, [])) || [];
  logs.unshift({
    id: crypto.randomUUID(),
    drugId,
    drugName,
    action,
    prevStatus: prevStatus || null,
    nextStatus: nextStatus || null,
    adminId: admin?.id || null,
    adminEmail: admin?.email || 'system',
    timestamp: new Date().toISOString(),
  });
  await writeJson(REVISIONS_FILE, logs.slice(0, 500));
}

function normalizeText(val) {
  return String(val || '').toLowerCase().trim();
}

function buildSearchBlob(drug) {
  const parts = [
    drug.genericName,
    ...(drug.synonyms || []),
    ...(drug.brandNames || []),
    drug.pharmacologicalClass,
    drug.therapeuticClass,
    drug.category,
    drug.system,
    drug.moa,
    ...(drug.moaSteps || []),
    drug.pharmacodynamics?.effects,
    ...(drug.indications?.approved || []),
    ...(drug.indications?.offLabel || []),
    ...(drug.indications?.conditions || []),
    drug.mbbsCorner?.highYield,
    ...(drug.mbbsCorner?.examPoints || []),
    ...(drug.mbbsCorner?.docFor || []),
  ];
  return parts.filter(Boolean).join(' ').toLowerCase();
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

// Natural-language disease query expansion (e.g. "medicine for hypertension" -> "hypertension")
function extractQueryTerms(rawQ) {
  const cleaned = normalizeText(rawQ)
    .replace(/\b(medicine|medicines|drug|drugs|treatment|used|for|in|of|the|to|treat|therapy)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || normalizeText(rawQ);
}

async function searchPublishedDrugs({
  q = '',
  category = '',
  system = '',
  route = '',
  rxStatus = '',
  letter = '',
  classId = '',
  page = 1,
  limit = 24,
} = {}) {
  const all = await getAllDrugs();
  let list = all.filter((d) => d.verificationStatus === 'published');

  if (category && category !== 'All') {
    const catLower = normalizeText(category);
    list = list.filter((d) => normalizeText(d.category) === catLower || normalizeText(d.pharmacologicalClass).includes(catLower));
  }
  if (system && system !== 'All') {
    const sysLower = normalizeText(system);
    list = list.filter((d) => normalizeText(d.system).includes(sysLower));
  }
  if (route && route !== 'All') {
    const rLower = normalizeText(route);
    list = list.filter((d) => (d.routes || []).some((r) => normalizeText(r).includes(rLower)));
  }
  if (rxStatus && rxStatus !== 'All') {
    const rxLower = normalizeText(rxStatus);
    list = list.filter((d) => normalizeText(d.rxStatus).includes(rxLower));
  }
  if (letter && /^[A-Z]$/i.test(letter)) {
    const lUpper = letter.toUpperCase();
    list = list.filter((d) => (d.genericName || '').toUpperCase().startsWith(lUpper));
  }
  if (classId) {
    list = list.filter((d) => d.classificationId === classId);
  }

  let suggestions = [];
  const rawQuery = normalizeText(q);
  if (rawQuery) {
    const effective = extractQueryTerms(rawQuery);
    const tokens = effective.split(' ').filter(Boolean);
    const scored = [];
    for (const d of list) {
      const blob = buildSearchBlob(d);
      const matchesAll = tokens.every((tok) => blob.includes(tok));
      if (matchesAll) {
        let score = 0;
        const gLower = normalizeText(d.genericName);
        if (gLower === effective) score += 100;
        else if (gLower.startsWith(effective)) score += 60;
        else if (gLower.includes(effective)) score += 40;
        if ((d.brandNames || []).some((b) => normalizeText(b).includes(effective))) score += 30;
        if (normalizeText(d.pharmacologicalClass).includes(effective)) score += 20;
        scored.push({ drug: d, score });
      }
    }
    scored.sort((a, b) => b.score - a.score || a.drug.genericName.localeCompare(b.drug.genericName));
    list = scored.map((s) => s.drug);

    // Fuzzy spelling suggestions if 0 matches
    if (list.length === 0 && effective.length >= 3) {
      const published = all.filter((d) => d.verificationStatus === 'published');
      const cand = [];
      for (const d of published) {
        const gWord = normalizeText(d.genericName).split(/[\s(]/)[0];
        const dist = levenshtein(effective, gWord);
        if (dist <= Math.max(2, Math.floor(effective.length / 3))) {
          cand.push({ id: d.id, genericName: d.genericName, dist });
        }
      }
      cand.sort((a, b) => a.dist - b.dist);
      suggestions = cand.slice(0, 5).map((c) => ({ id: c.id, genericName: c.genericName }));
    }
  } else {
    list.sort((a, b) => a.genericName.localeCompare(b.genericName));
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 24));
  const total = list.length;
  const start = (pageNum - 1) * limitNum;
  const items = list.slice(start, start + limitNum).map((d) => ({
    id: d.id,
    genericName: d.genericName,
    brandNames: d.brandNames || [],
    pharmacologicalClass: d.pharmacologicalClass,
    therapeuticClass: d.therapeuticClass,
    category: d.category,
    system: d.system,
    classificationId: d.classificationId || null,
    routes: d.routes || [],
    rxStatus: d.rxStatus || 'Prescription Only',
    shortMoa: (d.moa || '').slice(0, 150) + ((d.moa || '').length > 150 ? '…' : ''),
    indicationsSummary: (d.indications?.conditions || d.indications?.approved || []).slice(0, 4),
    highYield: d.mbbsCorner?.highYield || '',
    pregnancy: d.contraindications?.pregnancy || '',
  }));

  return {
    items,
    total,
    page: pageNum,
    limit: limitNum,
    hasMore: start + items.length < total,
    suggestions,
    categories: PHARMACOLOGY_CATEGORIES,
  };
}

async function getPublishedDrugById(id) {
  const all = await getAllDrugs();
  const drug = all.find((d) => d.id === id && d.verificationStatus === 'published');
  if (!drug) return null;
  const related = (drug.similarDrugs || [])
    .map((sid) => all.find((x) => x.id === sid && x.verificationStatus === 'published'))
    .filter(Boolean)
    .map((x) => ({
      id: x.id,
      genericName: x.genericName,
      pharmacologicalClass: x.pharmacologicalClass,
    }));
  return { ...drug, relatedDrugs: related };
}

async function comparePublishedDrugs(ids = []) {
  const all = await getAllDrugs();
  const cleanIds = [...new Set(ids.map((s) => String(s).trim()).filter(Boolean))].slice(0, 3);
  return cleanIds
    .map((id) => all.find((d) => d.id === id && d.verificationStatus === 'published'))
    .filter(Boolean);
}

async function listClassifications() {
  const [classes, drugs] = await Promise.all([getAllClassifications(), getAllDrugs()]);
  const published = drugs.filter((d) => d.verificationStatus === 'published');
  return classes.map((c) => {
    const linked = published.filter((d) => d.classificationId === c.id || (c.drugIds || []).includes(d.id));
    return {
      ...c,
      linkedDrugCount: linked.length,
      linkedDrugs: linked.map((d) => ({
        id: d.id,
        genericName: d.genericName,
        pharmacologicalClass: d.pharmacologicalClass,
      })),
    };
  });
}

async function getClassificationDetail(id) {
  const all = await listClassifications();
  return all.find((c) => c.id === id) || null;
}

// ── Admin Operations ──
async function listAllDrugsAdmin({ status = 'all', q = '', category = '', page = 1, limit = 50 } = {}) {
  const all = await getAllDrugs(true);
  let list = [...all];
  if (status && status !== 'all') {
    list = list.filter((d) => d.verificationStatus === status);
  }
  if (category && category !== 'all') {
    list = list.filter((d) => d.category === category);
  }
  if (q && q.trim()) {
    const ql = normalizeText(q);
    list = list.filter((d) => buildSearchBlob(d).includes(ql));
  }
  list.sort((a, b) => a.genericName.localeCompare(b.genericName));
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const start = (pageNum - 1) * limitNum;
  return {
    items: list.slice(start, start + limitNum),
    total: list.length,
    page: pageNum,
    limit: limitNum,
    countsByStatus: {
      all: all.length,
      draft: all.filter((d) => d.verificationStatus === 'draft').length,
      under_review: all.filter((d) => d.verificationStatus === 'under_review').length,
      verified: all.filter((d) => d.verificationStatus === 'verified').length,
      published: all.filter((d) => d.verificationStatus === 'published').length,
      archived: all.filter((d) => d.verificationStatus === 'archived').length,
    },
  };
}

function slugifyId(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function createDrugAdmin(payload, admin) {
  if (!payload || !payload.genericName || !String(payload.genericName).trim()) {
    throw new Error('genericName is required');
  }
  const all = await getAllDrugs(true);
  const baseId = slugifyId(payload.id || payload.genericName);
  if (!baseId) throw new Error('Invalid drug identifier');
  if (all.some((d) => d.id === baseId)) {
    throw new Error(`Drug with id '${baseId}' already exists`);
  }
  const status = VALID_STATUSES.includes(payload.verificationStatus) ? payload.verificationStatus : 'draft';
  const now = new Date().toISOString();
  const record = {
    ...payload,
    id: baseId,
    genericName: String(payload.genericName).trim(),
    verificationStatus: status,
    lastVerifiedAt: status === 'verified' || status === 'published' ? now.slice(0, 10) : payload.lastVerifiedAt || null,
    createdAt: now,
    updatedAt: now,
  };
  all.push(record);
  await writeJson(DRUGS_FILE, all);
  cachedDrugs = all;
  cacheAt = Date.now();
  await appendRevision({ drugId: record.id, drugName: record.genericName, action: 'CREATE', nextStatus: status, admin });
  return record;
}

async function updateDrugAdmin(id, payload, admin) {
  const all = await getAllDrugs(true);
  const idx = all.findIndex((d) => d.id === id);
  if (idx === -1) throw new Error('Drug not found');
  const prev = all[idx];
  const nextStatus = VALID_STATUSES.includes(payload.verificationStatus) ? payload.verificationStatus : prev.verificationStatus;
  const now = new Date().toISOString();
  const updated = {
    ...prev,
    ...payload,
    id: prev.id,
    verificationStatus: nextStatus,
    updatedAt: now,
  };
  all[idx] = updated;
  await writeJson(DRUGS_FILE, all);
  cachedDrugs = all;
  cacheAt = Date.now();
  await appendRevision({
    drugId: updated.id,
    drugName: updated.genericName,
    action: 'UPDATE',
    prevStatus: prev.verificationStatus,
    nextStatus,
    admin,
  });
  return updated;
}

async function updateDrugStatusAdmin(id, status, admin) {
  if (!VALID_STATUSES.includes(status)) {
    throw new Error(`Invalid verificationStatus. Allowed: ${VALID_STATUSES.join(', ')}`);
  }
  const all = await getAllDrugs(true);
  const idx = all.findIndex((d) => d.id === id);
  if (idx === -1) throw new Error('Drug not found');
  const prevStatus = all[idx].verificationStatus;
  const now = new Date().toISOString();
  all[idx].verificationStatus = status;
  all[idx].updatedAt = now;
  if (status === 'verified' || status === 'published') {
    all[idx].lastVerifiedAt = now.slice(0, 10);
  }
  await writeJson(DRUGS_FILE, all);
  cachedDrugs = all;
  cacheAt = Date.now();
  await appendRevision({
    drugId: all[idx].id,
    drugName: all[idx].genericName,
    action: 'STATUS_CHANGE',
    prevStatus,
    nextStatus: status,
    admin,
  });
  return all[idx];
}

async function deleteOrArchiveDrugAdmin(id, hardDelete, admin) {
  const all = await getAllDrugs(true);
  const idx = all.findIndex((d) => d.id === id);
  if (idx === -1) throw new Error('Drug not found');
  const target = all[idx];
  if (hardDelete) {
    all.splice(idx, 1);
  } else {
    all[idx].verificationStatus = 'archived';
    all[idx].updatedAt = new Date().toISOString();
  }
  await writeJson(DRUGS_FILE, all);
  cachedDrugs = all;
  cacheAt = Date.now();
  await appendRevision({
    drugId: target.id,
    drugName: target.genericName,
    action: hardDelete ? 'DELETE' : 'ARCHIVE',
    prevStatus: target.verificationStatus,
    nextStatus: hardDelete ? 'deleted' : 'archived',
    admin,
  });
  return { ok: true };
}

async function bulkImportDrugsAdmin(items, admin) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Import array must be non-empty');
  }
  if (items.length > 200) {
    throw new Error('Maximum 200 drug records allowed per import batch');
  }
  const all = await getAllDrugs(true);
  const existingIds = new Set(all.map((d) => d.id));
  const imported = [];
  const rejected = [];
  const now = new Date().toISOString();

  for (let i = 0; i < items.length; i++) {
    const raw = items[i];
    if (!raw || typeof raw !== 'object' || !raw.genericName || !String(raw.genericName).trim() || !raw.pharmacologicalClass || !raw.moa) {
      rejected.push({ index: i, reason: 'Missing required fields (genericName, pharmacologicalClass, moa)' });
      continue;
    }
    const id = slugifyId(raw.id || raw.genericName);
    if (!id || existingIds.has(id)) {
      rejected.push({ index: i, genericName: raw.genericName, reason: 'Duplicate or invalid id' });
      continue;
    }
    existingIds.add(id);
    // Security & medical safety: NEVER auto-publish bulk imports
    const record = {
      ...raw,
      id,
      genericName: String(raw.genericName).trim(),
      verificationStatus: 'draft',
      createdAt: now,
      updatedAt: now,
    };
    all.push(record);
    imported.push(record);
  }

  if (imported.length > 0) {
    await writeJson(DRUGS_FILE, all);
    cachedDrugs = all;
    cacheAt = Date.now();
    await appendRevision({
      drugId: 'BULK_IMPORT',
      drugName: `${imported.length} drugs`,
      action: 'BULK_IMPORT_DRAFT',
      nextStatus: 'draft',
      admin,
    });
  }
  return { importedCount: imported.length, rejectedCount: rejected.length, rejected };
}

async function exportDrugsAdmin() {
  return getAllDrugs(true);
}

async function upsertClassificationAdmin(payload, admin) {
  if (!payload || !payload.name) throw new Error('Classification name is required');
  const all = await getAllClassifications(true);
  const id = payload.id || slugifyId(payload.name);
  const idx = all.findIndex((c) => c.id === id);
  const record = { ...payload, id };
  if (idx === -1) all.push(record);
  else all[idx] = { ...all[idx], ...record };
  await writeJson(CLASSES_FILE, all);
  cachedClasses = all;
  await appendRevision({ drugId: id, drugName: record.name, action: 'UPSERT_CLASSIFICATION', admin });
  return record;
}

async function listRevisionsAdmin(limit = 50) {
  const logs = (await readJson(REVISIONS_FILE, [])) || [];
  return logs.slice(0, Math.min(200, Math.max(1, parseInt(limit, 10) || 50)));
}

function getExamBank() {
  return PHARMACOLOGY_EXAM_BANK;
}

module.exports = {
  PHARMACOLOGY_CATEGORIES,
  VALID_STATUSES,
  searchPublishedDrugs,
  getPublishedDrugById,
  comparePublishedDrugs,
  listClassifications,
  getClassificationDetail,
  getExamBank,
  listAllDrugsAdmin,
  createDrugAdmin,
  updateDrugAdmin,
  updateDrugStatusAdmin,
  deleteOrArchiveDrugAdmin,
  bulkImportDrugsAdmin,
  exportDrugsAdmin,
  upsertClassificationAdmin,
  listRevisionsAdmin,
};
