const { PHARMACOLOGY_CATEGORIES, DRUG_CLASSIFICATIONS } = require('./drugCatalogClassifications');
const { DRUGS_PART_1 } = require('./drugCatalogPart1');
const { DRUGS_PART_2 } = require('./drugCatalogPart2');
const { DRUGS_PART_3 } = require('./drugCatalogPart3');
const { DRUGS_PART_4 } = require('./drugCatalogPart4');

const DRUG_SEED = [
  ...DRUGS_PART_1,
  ...DRUGS_PART_2,
  ...DRUGS_PART_3,
  ...DRUGS_PART_4,
];

module.exports = {
  PHARMACOLOGY_CATEGORIES,
  DRUG_CLASSIFICATIONS,
  DRUG_SEED,
};
