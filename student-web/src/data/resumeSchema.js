import {
  DESIGN_THEMES_LIBRARY,
  RESUME_TYPE_CATALOG,
  getResumeTypeById,
  getThemeById,
} from './resumeStudioCatalog.js';

export const RESUME_TEMPLATES = DESIGN_THEMES_LIBRARY;
export const RESUME_TYPES = RESUME_TYPE_CATALOG;

export {
  DESIGN_THEMES_LIBRARY,
  RESUME_TYPE_CATALOG,
  getThemeById,
  getResumeTypeById,
};

export function toTitleCaseName(name) {
  const clean = String(name || '').trim();
  if (!clean) return '';
  return clean
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export const TARGET_TRACKS = [
  'General Medical CV',
  'MBBS Clinical Rotations / Electives',
  'USMLE / ERAS Residency',
  'PLAB / UK NHS Foundation',
  'Hospital Medical Officer / Internship',
  'Medical Research & Academic',
];

export const PUBLICATION_STATUSES = [
  'Published',
  'Manuscript Under Review',
  'Research in Progress',
  'Conference Abstract',
  'Poster Presentation',
  'Oral Presentation',
];

export const SKILL_CATEGORIES = [
  'Clinical',
  'Procedural',
  'Research',
  'Technical',
];

export const SKILL_PROFICIENCY_LEVELS = [
  '',
  'Foundational',
  'Intermediate',
  'Competent (Supervised)',
  'Proficient',
];

export const LANGUAGE_PROFICIENCY_OPTIONS = [
  'Native / Bilingual',
  'Fluent (C1–C2)',
  'Professional Working (B2)',
  'Intermediate (B1)',
  'Basic / Elementary (A1–A2)',
];

export const COPILOT_QUICK_ACTIONS = [
  { id: 'generate_complete', label: '✨ Generate Complete Resume', primary: true },
  { id: 'summary', label: 'Professional Summary' },
  { id: 'improve_experience', label: 'Improve Clinical Experience' },
  { id: 'enhance_rotations', label: 'Enhance Rotation Bullet Points' },
  { id: 'rewrite_english', label: 'Rewrite in Professional English' },
  { id: 'translate_english', label: 'Translate to English' },
  { id: 'ats_optimize', label: 'Make Resume ATS-Friendly' },
  { id: 'shorten', label: 'Shorten Resume' },
  { id: 'expand', label: 'Expand Resume' },
  { id: 'grammar', label: 'Check Grammar' },
  { id: 'medical_terms', label: 'Improve Medical Terminology' },
  { id: 'usmle', label: 'Tailor Resume for USMLE' },
  { id: 'plab', label: 'Tailor Resume for PLAB' },
  { id: 'hospital', label: 'Tailor Resume for Hospital Applications' },
  { id: 'review', label: 'Review My Resume', isReview: true },
];

export const SECTION_LABELS = {
  personal: '1. Personal Information',
  summary: '2. Professional Summary',
  education: '3. Medical Education',
  rotations: '4. Clinical Rotations & Electives',
  experience: '5. Clinical / Work Experience & Internships',
  research: '6. Research, Publications & Presentations',
  exams: '7. Medical Examinations & USMLE Progress',
  certifications: '8. Medical Certifications & Courses',
  licenses: '9. Licenses & Registrations',
  teaching: '10. Teaching Experience',
  skills: '11. Clinical, Software & Technical Skills',
  languages: '12. Languages',
  awards: '13. Awards & Achievements',
  memberships: '14. Memberships & Volunteering',
  references: '15. References',
};

export const EXAM_STATUS_OPTIONS = [
  'Planned',
  'In Preparation',
  'Scheduled',
  'Passed',
  'Attempted',
];

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'education',
  'rotations',
  'experience',
  'exams',
  'research',
  'certifications',
  'licenses',
  'teaching',
  'skills',
  'languages',
  'awards',
  'memberships',
  'references',
];

export function createDefaultDesignConfig(themeId = 'modern-teal') {
  const theme = getThemeById(themeId);
  return {
    resumeTypeId: 'medical-student-cv',
    colors: { ...theme.colors },
    typography: {
      headingFont: theme.headingFont,
      bodyFont: theme.bodyFont,
      fontSize: theme.fontSize,
      lineHeight: theme.lineHeight,
      textAlign: 'left',
    },
    layout: {
      columnLayout: theme.columnLayout,
      sidebarPosition: theme.sidebarPosition,
      margins: 'standard',
      sectionSpacing: 'standard',
      headerAlign: theme.headerAlign,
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

export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyResumeData() {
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
    sectionOrder: [...DEFAULT_SECTION_ORDER],
  };
}

export function normalizeResumeData(raw) {
  const base = createEmptyResumeData();
  if (!raw || typeof raw !== 'object') return base;
  const rawDesign = raw.designConfig && typeof raw.designConfig === 'object' ? raw.designConfig : {};
  return {
    ...base,
    ...raw,
    personal: { ...base.personal, ...(raw.personal || {}) },
    education: Array.isArray(raw.education) ? raw.education.map((e) => ({ id: e.id || uid('edu'), ...e })) : [],
    rotations: Array.isArray(raw.rotations) ? raw.rotations.map((r) => ({ id: r.id || uid('rot'), bullets: [], ...r })) : [],
    experience: Array.isArray(raw.experience) ? raw.experience.map((x) => ({ id: x.id || uid('exp'), bullets: [], ...x })) : [],
    research: Array.isArray(raw.research) ? raw.research.map((p) => ({ id: p.id || uid('pub'), ...p })) : [],
    certifications: Array.isArray(raw.certifications) ? raw.certifications.map((c) => ({ id: c.id || uid('crt'), ...c })) : [],
    licenses: Array.isArray(raw.licenses) ? raw.licenses.map((l) => ({ id: l.id || uid('lic'), ...l })) : [],
    exams: Array.isArray(raw.exams) ? raw.exams.map((ex) => ({ id: ex.id || uid('exm'), ...ex })) : [],
    teaching: Array.isArray(raw.teaching) ? raw.teaching.map((t) => ({ id: t.id || uid('tch'), ...t })) : [],
    skills: Array.isArray(raw.skills) ? raw.skills.map((s) => (typeof s === 'string' ? { id: uid('sk'), name: s, category: 'Clinical', proficiency: '' } : { id: s.id || uid('sk'), ...s })) : [],
    languages: Array.isArray(raw.languages) ? raw.languages.map((l) => ({ id: l.id || uid('lng'), ...l })) : [],
    awards: Array.isArray(raw.awards) ? raw.awards.map((a) => ({ id: a.id || uid('awd'), ...a })) : [],
    memberships: Array.isArray(raw.memberships) ? raw.memberships.map((m) => ({ id: m.id || uid('mem'), ...m })) : [],
    references: Array.isArray(raw.references) ? raw.references.map((r) => ({ id: r.id || uid('ref'), ...r })) : [],
    designConfig: {
      ...base.designConfig,
      ...rawDesign,
      colors: { ...base.designConfig.colors, ...(rawDesign.colors || {}) },
      typography: { ...base.designConfig.typography, ...(rawDesign.typography || {}) },
      layout: { ...base.designConfig.layout, ...(rawDesign.layout || {}) },
      page: { ...base.designConfig.page, ...(rawDesign.page || {}) },
      hiddenSections: Array.isArray(rawDesign.hiddenSections) ? rawDesign.hiddenSections : [],
      favoriteThemes: Array.isArray(rawDesign.favoriteThemes) ? rawDesign.favoriteThemes : [],
    },
    sectionOrder: Array.isArray(raw.sectionOrder) && raw.sectionOrder.length > 0
      ? [...raw.sectionOrder, ...DEFAULT_SECTION_ORDER.filter((k) => !raw.sectionOrder.includes(k))]
      : [...DEFAULT_SECTION_ORDER],
  };
}

export function computeResumeCompleteness(data) {
  if (!data) return 0;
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

/**
 * Safely merges an AI-generated `patch` into `currentData` without destroying
 * unrelated sections. Array sections either merge new items (preserving existing
 * non-duplicate entries) or replace only when `replaceExisting === true` or
 * when the existing entries were rewritten in-place by count/title match.
 */
export function applyCopilotPatchToResume(currentData, patch, replaceExisting = false) {
  const next = normalizeResumeData(currentData);
  if (!patch || typeof patch !== 'object') return next;

  if (patch.personal && typeof patch.personal === 'object') {
    next.personal = {
      ...next.personal,
      ...Object.fromEntries(
        Object.entries(patch.personal).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
      ),
    };
  }

  if (typeof patch.summary === 'string' && patch.summary.trim()) {
    next.summary = patch.summary.trim();
  }

  if (typeof patch.referencesAvailableOnRequest === 'boolean') {
    next.referencesAvailableOnRequest = patch.referencesAvailableOnRequest;
  }
  if (typeof patch.showReferences === 'boolean') {
    next.showReferences = patch.showReferences;
  }

  const arrayKeys = [
    { key: 'education', matchKey: (item) => `${(item.degree || '').toLowerCase()}|${(item.university || '').toLowerCase()}` },
    { key: 'rotations', matchKey: (item) => `${(item.department || '').toLowerCase()}|${(item.hospital || '').toLowerCase()}` },
    { key: 'experience', matchKey: (item) => `${(item.jobTitle || '').toLowerCase()}|${(item.organization || '').toLowerCase()}` },
    { key: 'research', matchKey: (item) => (item.title || '').toLowerCase() },
    { key: 'certifications', matchKey: (item) => (item.name || '').toLowerCase() },
    { key: 'licenses', matchKey: (item) => (item.title || '').toLowerCase() },
    { key: 'exams', matchKey: (item) => (item.examName || '').toLowerCase() },
    { key: 'teaching', matchKey: (item) => `${(item.role || '').toLowerCase()}|${(item.institution || '').toLowerCase()}` },
    { key: 'skills', matchKey: (item) => (item.name || '').toLowerCase() },
    { key: 'languages', matchKey: (item) => (item.language || '').toLowerCase() },
    { key: 'awards', matchKey: (item) => (item.title || '').toLowerCase() },
    { key: 'memberships', matchKey: (item) => `${(item.organization || '').toLowerCase()}|${(item.role || '').toLowerCase()}` },
    { key: 'references', matchKey: (item) => (item.name || '').toLowerCase() },
  ];

  for (const { key, matchKey } of arrayKeys) {
    if (!Array.isArray(patch[key])) continue;
    const incoming = patch[key].map((item) => ({ ...item, id: item?.id || uid(key.slice(0, 3)) }));
    if (replaceExisting || next[key].length === 0) {
      next[key] = incoming;
    } else {
      const merged = [...next[key]];
      for (const inc of incoming) {
        const sig = matchKey(inc);
        const existingIdx = sig && sig !== '|' ? merged.findIndex((m) => matchKey(m) === sig) : -1;
        if (existingIdx !== -1) {
          merged[existingIdx] = { ...merged[existingIdx], ...inc, id: merged[existingIdx].id };
        } else {
          merged.push(inc);
        }
      }
      next[key] = merged;
    }
  }

  return next;
}

/**
 * Non-destructive Smart Resume Type Converter:
 * Preserves ALL existing user data, reorders sections cleanly for the target type,
 * detects sections with data that are less common for non-medical/corporate types
 * (never deleting them automatically), and returns actionable guidance.
 */
export function convertResumeType(currentData, targetTypeId) {
  const normalized = normalizeResumeData(currentData);
  const targetType = getResumeTypeById(targetTypeId);
  const nextOrder = [
    ...targetType.sectionOrder,
    ...DEFAULT_SECTION_ORDER.filter((k) => !targetType.sectionOrder.includes(k)),
  ];

  const isMedicalTarget = targetType.category === 'Medical & Healthcare' || targetType.category === 'Academic & Research';
  const nonFittingSections = [];
  if (!isMedicalTarget) {
    if ((normalized.rotations?.length || 0) > 0) nonFittingSections.push({ key: 'rotations', label: 'Clinical Rotations', count: normalized.rotations.length });
    if ((normalized.exams?.length || 0) > 0) nonFittingSections.push({ key: 'exams', label: 'Medical Examinations', count: normalized.exams.length });
    if ((normalized.licenses?.length || 0) > 0) nonFittingSections.push({ key: 'licenses', label: 'Medical Licenses', count: normalized.licenses.length });
  }

  const missingSuggested = (targetType.suggestedSections || []).filter((sec) => {
    const val = normalized[sec];
    return Array.isArray(val) ? val.length === 0 : !val;
  });

  const nextData = {
    ...normalized,
    sectionOrder: nextOrder,
    designConfig: {
      ...normalized.designConfig,
      resumeTypeId: targetType.id,
    },
  };

  return {
    nextData,
    targetType,
    nonFittingSections,
    missingSuggested,
  };
}

/**
 * Transparent, verifiable ATS readiness audit (never invents an arbitrary score).
 */
export function evaluateAtsReadiness(rawData) {
  const data = normalizeResumeData(rawData);
  const cfg = data.designConfig || createDefaultDesignConfig();
  const isSingleCol = cfg.atsMode || cfg.layout?.columnLayout === 'single';
  const hasPhoto = Boolean(data.personal?.showPhoto && data.personal?.photoUrl && !cfg.atsMode);

  const checks = [
    {
      id: 'single-col',
      label: 'Single-column reading order',
      passed: isSingleCol,
      detail: isSingleCol ? 'Linear single-column flow ensures clean ATS text extraction.' : 'Two-column sidebars can confuse older ATS parsers; enable ATS Mode or switch to Single Column.',
    },
    {
      id: 'contact',
      label: 'Essential contact details (Name, Email, Phone)',
      passed: Boolean(data.personal?.fullName && data.personal?.email && data.personal?.phone),
      detail: (data.personal?.fullName && data.personal?.email) ? 'Core contact fields present in document header.' : 'Add full name, email, and phone number in Section 1.',
    },
    {
      id: 'no-photo',
      label: 'No embedded portrait image in ATS stream',
      passed: !hasPhoto,
      detail: !hasPhoto ? 'Clean text-only header.' : 'Profile photo is visible; ATS Mode automatically hides photos on export.',
    },
    {
      id: 'dates',
      label: 'Chronological dates on Education & Experience',
      passed: [...(data.education || []), ...(data.rotations || []), ...(data.experience || [])].every((x) => Boolean(x.startDate || x.startYear || x.completionYear || x.expectedGraduationYear || x.duration)),
      detail: 'Dates help ATS parsers compute experience duration.',
    },
    {
      id: 'selectable-text',
      label: 'Selectable vector PDF & OpenXML DOCX',
      passed: true,
      detail: 'Both PDF and DOCX exports generate real selectable text (not flattened images).',
    },
  ];

  return {
    checks,
    limitationNote: 'ATS parsers vary across hospitals and ERAS/NHS portals; these transparent structural checks verify readability rather than claiming an unverified percentage score.',
  };
}

// Local temporary cache helpers (resilience only — backend is primary storage)
export function getLocalDraftKey(userId) {
  return `samu_resume_draft_${userId || 'anon'}`;
}

export function saveLocalDraft(userId, payload) {
  try {
    localStorage.setItem(getLocalDraftKey(userId), JSON.stringify({ ...payload, cachedAt: Date.now() }));
  } catch {
    /* ignore storage quota errors */
  }
}

export function loadLocalDraft(userId) {
  try {
    const raw = localStorage.getItem(getLocalDraftKey(userId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLocalDraft(userId) {
  try {
    localStorage.removeItem(getLocalDraftKey(userId));
  } catch {
    /* ignore storage errors */
  }
}
