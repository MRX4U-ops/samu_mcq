/**
 * resumeStore.js — Persistent per-user Medical Resume & Share Vault.
 *
 * Uses Supabase Postgres (`resumes`, `resume_shares`) when migrated, and
 * seamlessly falls back to per-user JSON files in private Supabase Storage
 * (`system-state/resumes/<userId>.json` + hashed share index) so persistence
 * works identically even before manual SQL migration is run.
 * Every operation enforces JWT-derived `userId` ownership.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { supabaseAdmin } = require('../config/supabase');

const BUCKET = 'system-state';
const MAX_RESUMES_PER_USER = 25;
const SAFE_THEME_RE = /^[a-z0-9-]{2,50}$/;
const SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const LOCAL_FALLBACK_DIR = path.join(__dirname, '..', '..', 'scratch', 'resume_fallback');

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
    const { error: rErr } = await supabaseAdmin.from('resumes').select('id').limit(1);
    const { error: sErr } = await supabaseAdmin.from('resume_shares').select('id').limit(1);
    pgTablesAvailable = !rErr && !sErr;
  } catch {
    pgTablesAvailable = false;
  }
  pgCheckTs = now;
  return pgTablesAvailable;
}

function sanitizeText(val, maxLen = 1000) {
  if (val === null || val === undefined) return '';
  let s = String(val);
  s = s.replace(/<[^>]*>/g, '');
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  s = s.trim();
  if (s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

function sanitizeUrl(val, maxLen = 500) {
  const s = sanitizeText(val, maxLen);
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(s)) return `https://${s}`;
  return '';
}

function sanitizePhotoUrl(val) {
  if (!val || typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) && trimmed.length <= 1000) return trimmed;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed) && trimmed.length <= 650000) {
    return trimmed;
  }
  return '';
}

function sanitizeStringArray(arr, maxItems = 30, itemMaxLen = 400) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => sanitizeText(x, itemMaxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function makeItemId(existingId) {
  const clean = sanitizeText(existingId, 64);
  if (clean && /^[a-zA-Z0-9_-]{4,64}$/.test(clean)) return clean;
  return crypto.randomUUID ? crypto.randomUUID() : `itm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeTemplateId(tid) {
  const t = sanitizeText(tid, 50).toLowerCase();
  return SAFE_THEME_RE.test(t) ? t : 'modern-teal';
}

function sanitizeHex(val, fallback) {
  const s = sanitizeText(val, 16);
  return SAFE_HEX_RE.test(s) ? s.toUpperCase() : fallback;
}

function createDefaultDesignConfig() {
  return {
    resumeTypeId: 'medical-student-cv',
    colors: {
      primary: '#0D9488',
      secondary: '#0A3154',
      accent: '#0E6BA8',
      text: '#1E293B',
      heading: '#0A3154',
      background: '#FFFFFF',
      divider: '#0D9488',
    },
    typography: {
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Plus Jakarta Sans',
      fontSize: 10.5,
      lineHeight: 1.45,
      textAlign: 'left',
    },
    layout: {
      columnLayout: 'single',
      sidebarPosition: 'left',
      margins: 'standard',
      sectionSpacing: 'standard',
      headerAlign: 'left',
      showIcons: false,
      bulletStyle: 'disc',
    },
    page: {
      paperSize: 'A4',
    },
    atsMode: false,
    outputLanguage: 'English',
    hiddenSections: [],
    favoriteThemes: [],
  };
}

function sanitizeDesignConfig(raw) {
  const def = createDefaultDesignConfig();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const rc = raw.colors && typeof raw.colors === 'object' ? raw.colors : {};
  const rt = raw.typography && typeof raw.typography === 'object' ? raw.typography : {};
  const rl = raw.layout && typeof raw.layout === 'object' ? raw.layout : {};
  const rp = raw.page && typeof raw.page === 'object' ? raw.page : {};
  const fSize = Number(rt.fontSize);
  const lHeight = Number(rt.lineHeight);
  return {
    resumeTypeId: sanitizeText(raw.resumeTypeId, 60) || def.resumeTypeId,
    colors: {
      primary: sanitizeHex(rc.primary, def.colors.primary),
      secondary: sanitizeHex(rc.secondary, def.colors.secondary),
      accent: sanitizeHex(rc.accent, def.colors.accent),
      text: sanitizeHex(rc.text, def.colors.text),
      heading: sanitizeHex(rc.heading, def.colors.heading),
      background: sanitizeHex(rc.background, def.colors.background),
      divider: sanitizeHex(rc.divider, def.colors.divider),
    },
    typography: {
      headingFont: sanitizeText(rt.headingFont, 60) || def.typography.headingFont,
      bodyFont: sanitizeText(rt.bodyFont, 60) || def.typography.bodyFont,
      fontSize: Number.isFinite(fSize) ? Math.min(13, Math.max(8.5, fSize)) : def.typography.fontSize,
      lineHeight: Number.isFinite(lHeight) ? Math.min(1.8, Math.max(1.15, lHeight)) : def.typography.lineHeight,
      textAlign: rt.textAlign === 'justify' ? 'justify' : 'left',
    },
    layout: {
      columnLayout: rl.columnLayout === 'two-column' ? 'two-column' : 'single',
      sidebarPosition: rl.sidebarPosition === 'right' ? 'right' : 'left',
      margins: ['compact', 'standard', 'wide'].includes(rl.margins) ? rl.margins : 'standard',
      sectionSpacing: ['compact', 'standard', 'relaxed'].includes(rl.sectionSpacing) ? rl.sectionSpacing : 'standard',
      headerAlign: ['left', 'center'].includes(rl.headerAlign) ? rl.headerAlign : 'left',
      showIcons: Boolean(rl.showIcons),
      bulletStyle: ['disc', 'dash', 'square'].includes(rl.bulletStyle) ? rl.bulletStyle : 'disc',
    },
    page: {
      paperSize: rp.paperSize === 'LETTER' ? 'LETTER' : 'A4',
    },
    atsMode: Boolean(raw.atsMode),
    outputLanguage: sanitizeText(raw.outputLanguage, 40) || 'English',
    hiddenSections: sanitizeStringArray(raw.hiddenSections, 20, 40),
    favoriteThemes: sanitizeStringArray(raw.favoriteThemes, 40, 50),
  };
}

function createEmptyResumeData() {
  return {
    personal: {
      fullName: '',
      professionalTitle: '',
      email: '',
      phone: '',
      location: '',
      nationality: '',
      linkedin: '',
      portfolio: '',
      orcid: '',
      photoUrl: '',
      showPhoto: false,
    },
    summary: '',
    education: [],
    rotations: [],
    experience: [],
    research: [],
    certifications: [],
    licenses: [],
    exams: [],
    teaching: [],
    skills: [],
    languages: [],
    awards: [],
    memberships: [],
    references: [],
    showReferences: true,
    referencesAvailableOnRequest: false,
    designConfig: createDefaultDesignConfig(),
    sectionOrder: [
      'summary',
      'education',
      'rotations',
      'experience',
      'research',
      'exams',
      'certifications',
      'licenses',
      'teaching',
      'skills',
      'languages',
      'awards',
      'memberships',
      'references',
    ],
  };
}

function sanitizeResumeData(raw) {
  const base = createEmptyResumeData();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const p = raw.personal && typeof raw.personal === 'object' ? raw.personal : {};
  base.personal = {
    fullName: sanitizeText(p.fullName, 140),
    professionalTitle: sanitizeText(p.professionalTitle, 160),
    email: sanitizeText(p.email, 160),
    phone: sanitizeText(p.phone, 40),
    location: sanitizeText(p.location, 140),
    nationality: sanitizeText(p.nationality, 80),
    linkedin: sanitizeUrl(p.linkedin, 300),
    portfolio: sanitizeUrl(p.portfolio, 300),
    orcid: sanitizeText(p.orcid, 80),
    photoUrl: sanitizePhotoUrl(p.photoUrl),
    showPhoto: Boolean(p.showPhoto),
  };

  base.summary = sanitizeText(raw.summary, 2500);

  if (Array.isArray(raw.education)) {
    base.education = raw.education.slice(0, 20).map((e) => ({
      id: makeItemId(e?.id),
      degree: sanitizeText(e?.degree, 120),
      university: sanitizeText(e?.university, 180),
      country: sanitizeText(e?.country, 100),
      city: sanitizeText(e?.city, 100),
      startYear: sanitizeText(e?.startYear, 20),
      expectedGraduationYear: sanitizeText(e?.expectedGraduationYear, 20),
      completionYear: sanitizeText(e?.completionYear, 20),
      currentYear: sanitizeText(e?.currentYear, 60),
      isOngoing: Boolean(e?.isOngoing),
      gpa: sanitizeText(e?.gpa, 60),
      honors: sanitizeText(e?.honors, 300),
    }));
  }

  if (Array.isArray(raw.rotations)) {
    base.rotations = raw.rotations.slice(0, 30).map((r) => ({
      id: makeItemId(r?.id),
      department: sanitizeText(r?.department, 140),
      hospital: sanitizeText(r?.hospital, 180),
      location: sanitizeText(r?.location, 140),
      startDate: sanitizeText(r?.startDate, 40),
      endDate: sanitizeText(r?.endDate, 40),
      duration: sanitizeText(r?.duration, 60),
      responsibilities: sanitizeText(r?.responsibilities, 1500),
      clinicalExposure: sanitizeText(r?.clinicalExposure, 1200),
      proceduresObserved: sanitizeText(r?.proceduresObserved, 1000),
      proceduresPerformed: sanitizeText(r?.proceduresPerformed, 1000),
      learningOutcomes: sanitizeText(r?.learningOutcomes, 1000),
      bullets: sanitizeStringArray(r?.bullets, 12, 350),
    }));
  }

  if (Array.isArray(raw.experience)) {
    base.experience = raw.experience.slice(0, 25).map((x) => ({
      id: makeItemId(x?.id),
      jobTitle: sanitizeText(x?.jobTitle, 140),
      organization: sanitizeText(x?.organization, 180),
      department: sanitizeText(x?.department, 140),
      location: sanitizeText(x?.location, 140),
      employmentType: sanitizeText(x?.employmentType, 60),
      startDate: sanitizeText(x?.startDate, 40),
      endDate: sanitizeText(x?.endDate, 40),
      isCurrent: Boolean(x?.isCurrent),
      responsibilities: sanitizeText(x?.responsibilities, 1500),
      achievements: sanitizeText(x?.achievements, 1000),
      bullets: sanitizeStringArray(x?.bullets, 12, 350),
    }));
  }

  if (Array.isArray(raw.research)) {
    const allowedStatuses = new Set([
      'Published',
      'Manuscript Under Review',
      'Research in Progress',
      'Conference Abstract',
      'Poster Presentation',
      'Oral Presentation',
    ]);
    base.research = raw.research.slice(0, 30).map((pub) => ({
      id: makeItemId(pub?.id),
      title: sanitizeText(pub?.title, 350),
      authors: sanitizeText(pub?.authors, 400),
      journal: sanitizeText(pub?.journal, 200),
      publicationDate: sanitizeText(pub?.publicationDate, 50),
      status: allowedStatuses.has(pub?.status) ? pub.status : 'Research in Progress',
      doi: sanitizeText(pub?.doi, 120),
      pmid: sanitizeText(pub?.pmid, 40),
      link: sanitizeUrl(pub?.link, 300),
      role: sanitizeText(pub?.role, 120),
      description: sanitizeText(pub?.description, 1500),
    }));
  }

  if (Array.isArray(raw.certifications)) {
    base.certifications = raw.certifications.slice(0, 30).map((c) => ({
      id: makeItemId(c?.id),
      name: sanitizeText(c?.name, 180),
      issuer: sanitizeText(c?.issuer, 180),
      issueDate: sanitizeText(c?.issueDate, 40),
      expiryDate: sanitizeText(c?.expiryDate, 40),
      certificateId: sanitizeText(c?.certificateId, 100),
      verificationLink: sanitizeUrl(c?.verificationLink, 300),
      isVerified: Boolean(c?.isVerified),
    }));
  }

  if (Array.isArray(raw.licenses)) {
    base.licenses = raw.licenses.slice(0, 20).map((l) => ({
      id: makeItemId(l?.id),
      title: sanitizeText(l?.title, 180),
      authority: sanitizeText(l?.authority, 180),
      licenseNumber: sanitizeText(l?.licenseNumber, 100),
      jurisdiction: sanitizeText(l?.jurisdiction, 120),
      status: sanitizeText(l?.status, 60) || 'Active',
      issueDate: sanitizeText(l?.issueDate, 40),
      expiryDate: sanitizeText(l?.expiryDate, 40),
    }));
  }

  if (Array.isArray(raw.exams)) {
    const allowedExamStatus = new Set(['Passed', 'Scheduled', 'Planned', 'In Preparation', 'Attempted']);
    base.exams = raw.exams.slice(0, 20).map((ex) => ({
      id: makeItemId(ex?.id),
      examName: sanitizeText(ex?.examName, 160),
      status: allowedExamStatus.has(ex?.status) ? ex.status : 'Planned',
      scoreOrResult: sanitizeText(ex?.scoreOrResult, 80),
      date: sanitizeText(ex?.date, 50),
      notes: sanitizeText(ex?.notes, 300),
    }));
  }

  if (Array.isArray(raw.teaching)) {
    base.teaching = raw.teaching.slice(0, 20).map((t) => ({
      id: makeItemId(t?.id),
      role: sanitizeText(t?.role, 160),
      institution: sanitizeText(t?.institution, 180),
      courseOrTopic: sanitizeText(t?.courseOrTopic, 180),
      startDate: sanitizeText(t?.startDate, 40),
      endDate: sanitizeText(t?.endDate, 40),
      description: sanitizeText(t?.description, 1000),
    }));
  }

  if (Array.isArray(raw.skills)) {
    base.skills = raw.skills.slice(0, 60).map((s) => ({
      id: makeItemId(s?.id),
      name: sanitizeText(typeof s === 'string' ? s : s?.name, 100),
      category: sanitizeText(s?.category, 60) || 'Clinical',
      proficiency: sanitizeText(s?.proficiency, 40),
    })).filter((s) => s.name);
  }

  if (Array.isArray(raw.languages)) {
    base.languages = raw.languages.slice(0, 20).map((l) => ({
      id: makeItemId(l?.id),
      language: sanitizeText(l?.language, 60),
      speaking: sanitizeText(l?.speaking, 40),
      reading: sanitizeText(l?.reading, 40),
      writing: sanitizeText(l?.writing, 40),
    })).filter((l) => l.language);
  }

  if (Array.isArray(raw.awards)) {
    base.awards = raw.awards.slice(0, 25).map((a) => ({
      id: makeItemId(a?.id),
      title: sanitizeText(a?.title, 180),
      issuer: sanitizeText(a?.issuer, 180),
      date: sanitizeText(a?.date, 40),
      description: sanitizeText(a?.description, 800),
    }));
  }

  if (Array.isArray(raw.memberships)) {
    base.memberships = raw.memberships.slice(0, 25).map((m) => ({
      id: makeItemId(m?.id),
      organization: sanitizeText(m?.organization, 180),
      role: sanitizeText(m?.role, 120),
      category: sanitizeText(m?.category, 80) || 'Volunteering & Membership',
      startDate: sanitizeText(m?.startDate, 40),
      endDate: sanitizeText(m?.endDate, 40),
      description: sanitizeText(m?.description, 800),
    }));
  }

  if (Array.isArray(raw.references)) {
    base.references = raw.references.slice(0, 10).map((ref) => ({
      id: makeItemId(ref?.id),
      name: sanitizeText(ref?.name, 140),
      designation: sanitizeText(ref?.designation, 140),
      institution: sanitizeText(ref?.institution, 180),
      email: sanitizeText(ref?.email, 160),
      phone: sanitizeText(ref?.phone, 40),
    }));
  }

  base.showReferences = raw.showReferences !== false;
  base.referencesAvailableOnRequest = Boolean(raw.referencesAvailableOnRequest);
  base.designConfig = sanitizeDesignConfig(raw.designConfig);

  if (Array.isArray(raw.sectionOrder)) {
    const validOrder = raw.sectionOrder.filter((k) => base.sectionOrder.includes(k));
    const missing = base.sectionOrder.filter((k) => !validOrder.includes(k));
    base.sectionOrder = [...validOrder, ...missing];
  }

  return base;
}

function computeCompleteness(data) {
  if (!data || typeof data !== 'object') return 0;
  let score = 0;
  if (data.personal?.fullName && data.personal?.email) score += 20;
  else if (data.personal?.fullName) score += 10;
  if (data.personal?.phone || data.personal?.location) score += 10;
  if (data.summary && data.summary.trim().length >= 30) score += 15;
  if (Array.isArray(data.education) && data.education.length > 0) score += 20;
  if ((data.rotations?.length || 0) + (data.experience?.length || 0) > 0) score += 15;
  if ((data.skills?.length || 0) >= 3) score += 10;
  if ((data.certifications?.length || 0) > 0 || (data.research?.length || 0) > 0 || (data.languages?.length || 0) > 0) score += 10;
  return Math.min(100, score);
}

function hashShareToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken || '')).digest('hex');
}

// ── Private Storage / Local Fallback Helpers ─────────────────────────────────
const localWriteCache = new Map();

async function ensureBucket() {
  if (!supabaseAdmin) return;
  try {
    const { data: buckets } = await supabaseAdmin.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET)) {
      await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
    }
  } catch {}
}

async function readJsonBlob(storageKey, defaultVal) {
  if (localWriteCache.has(storageKey)) {
    return JSON.parse(localWriteCache.get(storageKey));
  }
  if (supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(storageKey);
      if (!error && data) {
        const text = await data.text();
        localWriteCache.set(storageKey, text);
        return JSON.parse(text);
      }
    } catch {}
  }
  try {
    const localPath = path.join(LOCAL_FALLBACK_DIR, storageKey.replace(/\//g, '_'));
    if (fs.existsSync(localPath)) {
      const text = fs.readFileSync(localPath, 'utf8');
      localWriteCache.set(storageKey, text);
      return JSON.parse(text);
    }
  } catch {}
  return defaultVal;
}

async function writeJsonBlob(storageKey, value) {
  const payload = JSON.stringify(value, null, 2);
  localWriteCache.set(storageKey, payload);
  if (supabaseAdmin) {
    try {
      await ensureBucket();
      const { error } = await supabaseAdmin.storage
        .from(BUCKET)
        .upload(storageKey, Buffer.from(payload, 'utf8'), {
          contentType: 'application/json',
          cacheControl: '0',
          upsert: true,
        });
      if (!error) return;
    } catch {}
  }
  fs.mkdirSync(LOCAL_FALLBACK_DIR, { recursive: true });
  const localPath = path.join(LOCAL_FALLBACK_DIR, storageKey.replace(/\//g, '_'));
  fs.writeFileSync(localPath, payload, 'utf8');
}

async function removeJsonBlob(storageKey) {
  localWriteCache.delete(storageKey);
  if (supabaseAdmin) {
    try {
      await supabaseAdmin.storage.from(BUCKET).remove([storageKey]);
    } catch {}
  }
  try {
    const localPath = path.join(LOCAL_FALLBACK_DIR, storageKey.replace(/\//g, '_'));
    if (fs.existsSync(localPath)) fs.unlinkSync(localPath);
  } catch {}
}

async function readUserFallbackStore(userId) {
  const data = await readJsonBlob(`resumes/${userId}.json`, { resumes: [], shares: [] });
  return {
    resumes: Array.isArray(data?.resumes) ? data.resumes : [],
    shares: Array.isArray(data?.shares) ? data.shares : [],
  };
}

async function writeUserFallbackStore(userId, store) {
  await writeJsonBlob(`resumes/${userId}.json`, store);
}

function shareTokenKey(tokenHash) {
  return `resumes/share_tokens/${tokenHash}.json`;
}

function formatResumeRow(row, activeShare = null) {
  const resumeData = sanitizeResumeData(row.resume_data || row.resumeData);
  const shareActive = Boolean(
    activeShare &&
    !activeShare.revoked_at &&
    (!activeShare.expires_at || new Date(activeShare.expires_at) > new Date())
  );
  return {
    id: row.id,
    title: sanitizeText(row.title, 120) || 'Untitled Medical CV',
    templateId: sanitizeTemplateId(row.template_id || row.templateId),
    resumeData,
    version: Number(row.version) || 1,
    isDefault: Boolean(row.is_default),
    completeness: computeCompleteness(resumeData),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    share: shareActive
      ? {
          isShared: true,
          token: activeShare.share_token,
          expiresAt: activeShare.expires_at || null,
          createdAt: activeShare.created_at,
        }
      : {
          isShared: false,
          token: null,
          expiresAt: null,
          createdAt: null,
        },
  };
}

// ── Public Service API ───────────────────────────────────────────────────────
async function listResumes(userId) {
  if (await hasPgTables()) {
    const [{ data: rows, error }, { data: shareRows }] = await Promise.all([
      supabaseAdmin.from('resumes').select('*').eq('user_id', userId).order('updated_at', { ascending: false }),
      supabaseAdmin.from('resume_shares').select('*').eq('user_id', userId).is('revoked_at', null),
    ]);
    if (error) throw error;
    const shareByResume = new Map();
    for (const s of shareRows || []) {
      const prev = shareByResume.get(s.resume_id);
      if (!prev || new Date(s.created_at) > new Date(prev.created_at)) {
        shareByResume.set(s.resume_id, s);
      }
    }
    return (rows || []).map((r) => formatResumeRow(r, shareByResume.get(r.id)));
  }

  const store = await readUserFallbackStore(userId);
  const shareByResume = new Map();
  for (const s of store.shares || []) {
    if (!s.revoked_at) shareByResume.set(s.resume_id, s);
  }
  return store.resumes
    .slice()
    .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    .map((r) => formatResumeRow(r, shareByResume.get(r.id)));
}

async function getResumeById(userId, resumeId) {
  const list = await listResumes(userId);
  const found = list.find((r) => r.id === resumeId);
  if (!found) {
    const err = new Error('Resume not found');
    err.status = 404;
    throw err;
  }
  return found;
}

async function createResume(userId, payload = {}) {
  const existing = await listResumes(userId);
  if (existing.length >= MAX_RESUMES_PER_USER) {
    const err = new Error(`Resume limit reached (${MAX_RESUMES_PER_USER} resumes maximum).`);
    err.status = 400;
    throw err;
  }
  const title = sanitizeText(payload.title, 120) || 'Medical Curriculum Vitae';
  const templateId = sanitizeTemplateId(payload.templateId);
  const resumeData = sanitizeResumeData(payload.resumeData);
  const now = new Date().toISOString();

  if (await hasPgTables()) {
    const { data, error } = await supabaseAdmin
      .from('resumes')
      .insert({
        user_id: userId,
        title,
        template_id: templateId,
        resume_data: resumeData,
        version: 1,
        is_default: existing.length === 0 || Boolean(payload.isDefault),
        created_at: now,
        updated_at: now,
      })
      .select()
      .single();
    if (error) throw error;
    return formatResumeRow(data, null);
  }

  const store = await readUserFallbackStore(userId);
  const row = {
    id: crypto.randomUUID(),
    user_id: userId,
    title,
    template_id: templateId,
    resume_data: resumeData,
    version: 1,
    is_default: store.resumes.length === 0 || Boolean(payload.isDefault),
    created_at: now,
    updated_at: now,
  };
  store.resumes.unshift(row);
  await writeUserFallbackStore(userId, store);
  return formatResumeRow(row, null);
}

async function updateResume(userId, resumeId, payload = {}) {
  const existing = await getResumeById(userId, resumeId);
  if (
    payload.expectedVersion !== undefined &&
    Number.isFinite(Number(payload.expectedVersion)) &&
    Number(payload.expectedVersion) !== existing.version
  ) {
    const err = new Error('This resume was updated in another session. Please reload the latest version before saving.');
    err.status = 409;
    err.currentVersion = existing.version;
    throw err;
  }

  const nextTitle = payload.title !== undefined ? (sanitizeText(payload.title, 120) || existing.title) : existing.title;
  const nextTemplate = payload.templateId !== undefined ? sanitizeTemplateId(payload.templateId) : existing.templateId;
  const nextData = payload.resumeData !== undefined ? sanitizeResumeData(payload.resumeData) : existing.resumeData;
  const nextVersion = existing.version + 1;
  const now = new Date().toISOString();

  if (await hasPgTables()) {
    const { data, error } = await supabaseAdmin
      .from('resumes')
      .update({
        title: nextTitle,
        template_id: nextTemplate,
        resume_data: nextData,
        version: nextVersion,
        updated_at: now,
      })
      .eq('id', resumeId)
      .eq('user_id', userId)
      .select()
      .single();
    if (error) throw error;
    const { data: shareRows } = await supabaseAdmin
      .from('resume_shares')
      .select('*')
      .eq('resume_id', resumeId)
      .eq('user_id', userId)
      .is('revoked_at', null)
      .order('created_at', { ascending: false })
      .limit(1);
    return formatResumeRow(data, shareRows?.[0] || null);
  }

  const store = await readUserFallbackStore(userId);
  const idx = store.resumes.findIndex((r) => r.id === resumeId);
  if (idx === -1) {
    const err = new Error('Resume not found');
    err.status = 404;
    throw err;
  }
  store.resumes[idx] = {
    ...store.resumes[idx],
    title: nextTitle,
    template_id: nextTemplate,
    resume_data: nextData,
    version: nextVersion,
    updated_at: now,
  };
  await writeUserFallbackStore(userId, store);
  const activeShare = (store.shares || []).find((s) => s.resume_id === resumeId && !s.revoked_at) || null;
  return formatResumeRow(store.resumes[idx], activeShare);
}

async function duplicateResume(userId, resumeId, customTitle) {
  const source = await getResumeById(userId, resumeId);
  const copyTitle = sanitizeText(customTitle, 120) || `${source.title} (Copy)`.slice(0, 120);
  return createResume(userId, {
    title: copyTitle,
    templateId: source.templateId,
    resumeData: source.resumeData,
  });
}

async function deleteResume(userId, resumeId) {
  await getResumeById(userId, resumeId);
  if (await hasPgTables()) {
    const { error } = await supabaseAdmin.from('resumes').delete().eq('id', resumeId).eq('user_id', userId);
    if (error) throw error;
    return { deleted: true, id: resumeId };
  }

  const store = await readUserFallbackStore(userId);
  const removedShares = (store.shares || []).filter((s) => s.resume_id === resumeId);
  store.resumes = store.resumes.filter((r) => r.id !== resumeId);
  store.shares = (store.shares || []).filter((s) => s.resume_id !== resumeId);
  await writeUserFallbackStore(userId, store);

  if (removedShares.length > 0) {
    await Promise.all(removedShares.map((s) => removeJsonBlob(shareTokenKey(s.token_hash))));
  }
  return { deleted: true, id: resumeId };
}

async function createOrRotateShare(userId, resumeId, { expiresInDays = null } = {}) {
  await getResumeById(userId, resumeId);
  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashShareToken(rawToken);
  const now = new Date().toISOString();
  const daysNum = Number(expiresInDays);
  const expiresAt = Number.isFinite(daysNum) && daysNum > 0
    ? new Date(Date.now() + Math.min(daysNum, 365) * 86400000).toISOString()
    : null;

  if (await hasPgTables()) {
    await supabaseAdmin
      .from('resume_shares')
      .update({ revoked_at: now })
      .eq('resume_id', resumeId)
      .eq('user_id', userId)
      .is('revoked_at', null);

    const { error } = await supabaseAdmin.from('resume_shares').insert({
      resume_id: resumeId,
      user_id: userId,
      token_hash: tokenHash,
      share_token: rawToken,
      expires_at: expiresAt,
      created_at: now,
    });
    if (error) throw error;
  } else {
    const store = await readUserFallbackStore(userId);
    const oldTokens = [];
    for (const s of store.shares || []) {
      if (s.resume_id === resumeId && !s.revoked_at) {
        s.revoked_at = now;
        oldTokens.push(s.token_hash);
      }
    }
    const shareRec = {
      id: crypto.randomUUID(),
      resume_id: resumeId,
      user_id: userId,
      token_hash: tokenHash,
      share_token: rawToken,
      expires_at: expiresAt,
      revoked_at: null,
      created_at: now,
    };
    store.shares.push(shareRec);
    await Promise.all([
      writeUserFallbackStore(userId, store),
      writeJsonBlob(shareTokenKey(tokenHash), { userId, resumeId, expiresAt, createdAt: now }),
      ...oldTokens.map((h) => removeJsonBlob(shareTokenKey(h))),
    ]);
  }

  return getResumeById(userId, resumeId);
}

async function revokeShare(userId, resumeId) {
  await getResumeById(userId, resumeId);
  const now = new Date().toISOString();
  if (await hasPgTables()) {
    const { error } = await supabaseAdmin
      .from('resume_shares')
      .update({ revoked_at: now })
      .eq('resume_id', resumeId)
      .eq('user_id', userId)
      .is('revoked_at', null);
    if (error) throw error;
  } else {
    const store = await readUserFallbackStore(userId);
    const revokedTokens = [];
    for (const s of store.shares || []) {
      if (s.resume_id === resumeId && !s.revoked_at) {
        s.revoked_at = now;
        revokedTokens.push(s.token_hash);
      }
    }
    await Promise.all([
      writeUserFallbackStore(userId, store),
      ...revokedTokens.map((h) => removeJsonBlob(shareTokenKey(h))),
    ]);
  }
  return getResumeById(userId, resumeId);
}

async function getPublicSharedResume(rawToken) {
  const cleanToken = sanitizeText(rawToken, 128);
  if (!cleanToken || cleanToken.length < 16) {
    const err = new Error('Invalid or expired share link');
    err.status = 404;
    throw err;
  }
  const tokenHash = hashShareToken(cleanToken);

  let resumeRow = null;
  let expiresAt = null;

  if (await hasPgTables()) {
    const { data: shareRow, error: sErr } = await supabaseAdmin
      .from('resume_shares')
      .select('resume_id, expires_at, revoked_at')
      .eq('token_hash', tokenHash)
      .is('revoked_at', null)
      .maybeSingle();
    if (sErr || !shareRow) {
      const err = new Error('Shared resume link does not exist or has been revoked');
      err.status = 404;
      throw err;
    }
    if (shareRow.expires_at && new Date(shareRow.expires_at) <= new Date()) {
      const err = new Error('This shared resume link has expired');
      err.status = 410;
      throw err;
    }
    expiresAt = shareRow.expires_at;

    const { data: rRow, error: rErr } = await supabaseAdmin
      .from('resumes')
      .select('id, title, template_id, resume_data, updated_at')
      .eq('id', shareRow.resume_id)
      .maybeSingle();
    if (rErr || !rRow) {
      const err = new Error('Resume no longer exists');
      err.status = 404;
      throw err;
    }
    resumeRow = rRow;
  } else {
    const entry = await readJsonBlob(shareTokenKey(tokenHash), null);
    if (!entry) {
      const err = new Error('Shared resume link does not exist or has been revoked');
      err.status = 404;
      throw err;
    }
    if (entry.expiresAt && new Date(entry.expiresAt) <= new Date()) {
      const err = new Error('This shared resume link has expired');
      err.status = 410;
      throw err;
    }
    expiresAt = entry.expiresAt || null;
    const store = await readUserFallbackStore(entry.userId);
    const shareRec = (store.shares || []).find((s) => s.token_hash === tokenHash && !s.revoked_at);
    const found = (store.resumes || []).find((r) => r.id === entry.resumeId);
    if (!shareRec || !found) {
      const err = new Error('Shared resume link does not exist or has been revoked');
      err.status = 404;
      throw err;
    }
    resumeRow = found;
  }

  return {
    id: resumeRow.id,
    title: sanitizeText(resumeRow.title, 120),
    templateId: sanitizeTemplateId(resumeRow.template_id),
    resumeData: sanitizeResumeData(resumeRow.resume_data),
    updatedAt: resumeRow.updated_at,
    expiresAt,
  };
}

async function getSamuProfileImportPreview(reqUser) {
  const userId = reqUser.id;
  const meta = reqUser.user_metadata || {};
  const prof = reqUser.profile || {};

  let certificates = [];
  if (supabaseAdmin) {
    try {
      const { data: certRows } = await supabaseAdmin
        .from('battle_certificates')
        .select('id, battle_name, subject_title, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(10);
      certificates = (certRows || []).map((c) => ({
        id: c.id,
        name: `${c.battle_name || 'Quiz Battle Champion'} — ${c.subject_title || 'Medical Sciences'}`,
        issuer: 'SAMU MCQs Academic Battle Arena',
        issueDate: c.created_at ? String(c.created_at).slice(0, 10) : '',
        certificateId: c.id,
        isVerified: true,
      }));
    } catch {}
  }

  const courseYear = prof.course_year || meta.course_year || '';
  const semester = prof.semester || meta.semester || '';
  const yearNote = [courseYear, semester].filter(Boolean).join(' · ');

  return {
    personal: {
      fullName: meta.full_name || prof.name || meta.name || '',
      email: prof.email || reqUser.email || '',
      phone: prof.phone || meta.phone || meta.mobile || '',
      location: 'Samarkand, Uzbekistan',
    },
    education: {
      degree: 'MBBS (MD Programme)',
      university: 'Samarkand State Medical University',
      country: 'Uzbekistan',
      city: 'Samarkand',
      isOngoing: true,
      currentYear: yearNote || 'MBBS Student',
    },
    certificates,
  };
}

module.exports = {
  createEmptyResumeData,
  sanitizeResumeData,
  sanitizeTemplateId,
  computeCompleteness,
  listResumes,
  getResumeById,
  createResume,
  updateResume,
  duplicateResume,
  deleteResume,
  createOrRotateShare,
  revokeShare,
  getPublicSharedResume,
  getSamuProfileImportPreview,
};
