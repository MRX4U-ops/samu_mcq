import seedData from './drugSeed.json';

export const PHARMACOLOGY_CATEGORIES = seedData.PHARMACOLOGY_CATEGORIES || [];
export const DRUG_CLASSIFICATIONS = seedData.DRUG_CLASSIFICATIONS || [];
export const DRUG_DATABASE = seedData.DRUG_SEED || [];
export const PHARMACOLOGY_EXAM_BANK = seedData.PHARMACOLOGY_EXAM_BANK || { examItems: [], vivaItems: [] };

function norm(v) {
  return String(v || '').toLowerCase().trim();
}

function extractTerms(rawQ) {
  const c = norm(rawQ)
    .replace(/\b(medicine|medicines|drug|drugs|treatment|used|for|in|of|the|to|treat|therapy)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return c || norm(rawQ);
}

function buildBlob(d) {
  return [
    d.genericName,
    ...(d.synonyms || []),
    ...(d.brandNames || []),
    d.pharmacologicalClass,
    d.therapeuticClass,
    d.category,
    d.system,
    d.moa,
    ...(d.moaSteps || []),
    d.pharmacodynamics?.effects,
    ...(d.indications?.approved || []),
    ...(d.indications?.offLabel || []),
    ...(d.indications?.conditions || []),
    d.mbbsCorner?.highYield,
    ...(d.mbbsCorner?.examPoints || []),
    ...(d.mbbsCorner?.docFor || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function searchLocalDrugs({
  q = '',
  category = 'All',
  route = 'All',
  rxStatus = 'All',
  letter = '',
  classId = '',
} = {}) {
  let list = [...DRUG_DATABASE];
  if (category && category !== 'All') {
    const cl = norm(category);
    list = list.filter((d) => norm(d.category) === cl || norm(d.pharmacologicalClass).includes(cl));
  }
  if (route && route !== 'All') {
    const rl = norm(route);
    list = list.filter((d) => (d.routes || []).some((r) => norm(r).includes(rl)));
  }
  if (rxStatus && rxStatus !== 'All') {
    const rxl = norm(rxStatus);
    list = list.filter((d) => norm(d.rxStatus).includes(rxl));
  }
  if (letter && /^[A-Z]$/i.test(letter)) {
    const lu = letter.toUpperCase();
    list = list.filter((d) => (d.genericName || '').toUpperCase().startsWith(lu));
  }
  if (classId) {
    list = list.filter((d) => d.classificationId === classId);
  }
  const rq = norm(q);
  if (rq) {
    const eff = extractTerms(rq);
    const tokens = eff.split(' ').filter(Boolean);
    list = list.filter((d) => {
      const blob = buildBlob(d);
      return tokens.every((t) => blob.includes(t));
    });
  } else {
    list.sort((a, b) => a.genericName.localeCompare(b.genericName));
  }
  return list;
}

export function findDrugMentionInText(text) {
  if (!text) return null;
  const lower = String(text).toLowerCase();
  return (
    DRUG_DATABASE.find((d) => {
      const base = d.genericName.split('(')[0].trim().toLowerCase();
      return base.length >= 4 && lower.includes(base);
    }) || null
  );
}
