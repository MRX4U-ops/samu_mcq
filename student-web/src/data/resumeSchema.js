export const RESUME_TEMPLATES = [
  {
    id: 'classic',
    name: 'Clinical Classic',
    tagline: 'Traditional ATS-clean hospital & clinical CV',
    accent: '#0A3154',
    accentSoft: '#EBF5FB',
  },
  {
    id: 'modern-teal',
    name: 'Modern Teal Academic',
    tagline: 'SAMU clinical teal-blue layout for MBBS & research',
    accent: '#0D9488',
    accentSoft: '#F0FDFA',
  },
  {
    id: 'usmle-compact',
    name: 'USMLE / Residency Compact',
    tagline: 'High-density layout prioritizing rotations & research',
    accent: '#0D3B66',
    accentSoft: '#EFF6FF',
  },
  {
    id: 'royal-academic',
    name: 'Academic Burgundy',
    tagline: 'Scholarly serif & crimson accent for research/fellowships',
    accent: '#881337',
    accentSoft: '#FFF1F2',
  },
  {
    id: 'minimal-slate',
    name: 'Minimalist Clinical',
    tagline: 'Crisp monochrome ATS-first layout for strict parsers',
    accent: '#1E293B',
    accentSoft: '#F8FAFC',
  },
  {
    id: 'emerald-nhs',
    name: 'NHS / PLAB Emerald',
    tagline: 'UK NHS Foundation & SHO clinical portfolio theme',
    accent: '#047857',
    accentSoft: '#ECFDF5',
  },
  {
    id: 'executive-navy',
    name: 'Physician Executive',
    tagline: 'Deep navy & warm gold trim for senior clinical roles',
    accent: '#B45309',
    accentSoft: '#FFFBEB',
  },
];

export const RESUME_TYPES = [
  {
    id: 'mbbs-student',
    label: 'MBBS Clinical Student CV',
    defaultTitle: 'MBBS Clinical CV',
    templateId: 'modern-teal',
    targetTrack: 'MBBS Clinical Rotations / Electives',
    sectionOrder: ['summary', 'education', 'rotations', 'certifications', 'skills', 'research', 'languages', 'awards', 'memberships', 'experience', 'references'],
  },
  {
    id: 'usmle-eras',
    label: 'USMLE / ERAS Residency',
    defaultTitle: 'USMLE Residency CV',
    templateId: 'usmle-compact',
    targetTrack: 'USMLE / ERAS Residency',
    sectionOrder: ['summary', 'education', 'rotations', 'research', 'experience', 'certifications', 'awards', 'memberships', 'skills', 'languages', 'references'],
  },
  {
    id: 'plab-nhs',
    label: 'PLAB / UK NHS Doctor',
    defaultTitle: 'NHS Clinical CV',
    templateId: 'emerald-nhs',
    targetTrack: 'PLAB / UK NHS Foundation',
    sectionOrder: ['summary', 'education', 'experience', 'rotations', 'certifications', 'skills', 'research', 'memberships', 'awards', 'languages', 'references'],
  },
  {
    id: 'medical-intern',
    label: 'Medical Intern / House Officer',
    defaultTitle: 'Medical Internship CV',
    templateId: 'classic',
    targetTrack: 'Hospital Medical Officer / Internship',
    sectionOrder: ['summary', 'education', 'rotations', 'experience', 'certifications', 'skills', 'languages', 'awards', 'research', 'memberships', 'references'],
  },
  {
    id: 'research-academic',
    label: 'Research & Academic CV',
    defaultTitle: 'Academic Research CV',
    templateId: 'royal-academic',
    targetTrack: 'Medical Research & Academic',
    sectionOrder: ['summary', 'education', 'research', 'awards', 'rotations', 'experience', 'skills', 'certifications', 'memberships', 'languages', 'references'],
  },
  {
    id: 'hospital-physician',
    label: 'Hospital Medical Officer / GP',
    defaultTitle: 'Hospital Physician CV',
    templateId: 'executive-navy',
    targetTrack: 'Hospital Medical Officer / Internship',
    sectionOrder: ['summary', 'experience', 'education', 'certifications', 'rotations', 'skills', 'research', 'memberships', 'awards', 'languages', 'references'],
  },
];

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
  experience: '5. Work Experience',
  research: '6. Research & Publications',
  certifications: '7. Certifications & Courses',
  skills: '8. Clinical & Technical Skills',
  languages: '9. Languages',
  awards: '10. Awards & Achievements',
  memberships: '11. Memberships & Volunteering',
  references: '12. References',
};

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'education',
  'rotations',
  'experience',
  'research',
  'certifications',
  'skills',
  'languages',
  'awards',
  'memberships',
  'references',
];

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
    skills: [],
    languages: [],
    awards: [],
    memberships: [],
    references: [],
    showReferences: true,
    referencesAvailableOnRequest: false,
    sectionOrder: [...DEFAULT_SECTION_ORDER],
  };
}

export function normalizeResumeData(raw) {
  const base = createEmptyResumeData();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    personal: { ...base.personal, ...(raw.personal || {}) },
    education: Array.isArray(raw.education) ? raw.education.map((e) => ({ id: e.id || uid('edu'), ...e })) : [],
    rotations: Array.isArray(raw.rotations) ? raw.rotations.map((r) => ({ id: r.id || uid('rot'), bullets: [], ...r })) : [],
    experience: Array.isArray(raw.experience) ? raw.experience.map((x) => ({ id: x.id || uid('exp'), bullets: [], ...x })) : [],
    research: Array.isArray(raw.research) ? raw.research.map((p) => ({ id: p.id || uid('pub'), ...p })) : [],
    certifications: Array.isArray(raw.certifications) ? raw.certifications.map((c) => ({ id: c.id || uid('crt'), ...c })) : [],
    skills: Array.isArray(raw.skills) ? raw.skills.map((s) => (typeof s === 'string' ? { id: uid('sk'), name: s, category: 'Clinical', proficiency: '' } : { id: s.id || uid('sk'), ...s })) : [],
    languages: Array.isArray(raw.languages) ? raw.languages.map((l) => ({ id: l.id || uid('lng'), ...l })) : [],
    awards: Array.isArray(raw.awards) ? raw.awards.map((a) => ({ id: a.id || uid('awd'), ...a })) : [],
    memberships: Array.isArray(raw.memberships) ? raw.memberships.map((m) => ({ id: m.id || uid('mem'), ...m })) : [],
    references: Array.isArray(raw.references) ? raw.references.map((r) => ({ id: r.id || uid('ref'), ...r })) : [],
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
