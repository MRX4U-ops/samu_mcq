const { PHARMACOLOGY_CATEGORIES: BASE_CATEGORIES, DRUG_CLASSIFICATIONS: BASE_CLASSES } = require('./drugCatalogClassifications');
const { EXTRA_CATEGORIES, EXTRA_CLASSIFICATIONS } = require('./drugCatalogClassificationsExtended');
const { DRUGS_PART_1 } = require('./drugCatalogPart1');
const { DRUGS_PART_2 } = require('./drugCatalogPart2');
const { DRUGS_PART_3 } = require('./drugCatalogPart3');
const { DRUGS_PART_4 } = require('./drugCatalogPart4');
const { DRUGS_EXTENDED_A } = require('./drugCatalogExtendedA');
const { DRUGS_EXTENDED_B } = require('./drugCatalogExtendedB');
const { DRUGS_EXAM_ADDITIONS } = require('./drugCatalogExamAdditions');
const { applyExamEnrichments } = require('./drugCatalogExamEnrichment');
const { PHARMACOLOGY_EXAM_BANK } = require('./pharmacologyExamBank');

const PHARMACOLOGY_CATEGORIES = Array.from(new Set([
  ...BASE_CATEGORIES,
  ...EXTRA_CATEGORIES,
]));

const classMap = new Map();
for (const c of [...BASE_CLASSES, ...EXTRA_CLASSIFICATIONS]) {
  if (c && c.id && !classMap.has(c.id)) {
    classMap.set(c.id, c);
  }
}

const drugMap = new Map();
for (const d of [
  ...DRUGS_PART_1,
  ...DRUGS_PART_2,
  ...DRUGS_PART_3,
  ...DRUGS_PART_4,
  ...DRUGS_EXTENDED_A,
  ...DRUGS_EXTENDED_B,
  ...DRUGS_EXAM_ADDITIONS,
]) {
  if (d && d.id && !drugMap.has(d.id)) {
    drugMap.set(d.id, d);
  }
}

const { drugs: DRUG_SEED, classifications: DRUG_CLASSIFICATIONS } = applyExamEnrichments(
  Array.from(drugMap.values()),
  Array.from(classMap.values())
);

module.exports = {
  PHARMACOLOGY_CATEGORIES,
  DRUG_CLASSIFICATIONS,
  DRUG_SEED,
  PHARMACOLOGY_EXAM_BANK,
};
