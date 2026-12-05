const express = require('express');
const router = express.Router();
const { rateLimit } = require('express-rate-limit');
const drugStore = require('../services/drugStore');

const drugLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many drug reference requests. Please wait a moment.' },
});

router.use(drugLimiter);

// GET /api/drugs?q=&category=&system=&route=&rxStatus=&letter=&classId=&page=1&limit=24
router.get('/', async (req, res) => {
  try {
    const result = await drugStore.searchPublishedDrugs(req.query);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to search drugs' });
  }
});

// GET /api/drugs/classifications
router.get('/classifications', async (req, res) => {
  try {
    const classifications = await drugStore.listClassifications();
    res.json({ classifications });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load classifications' });
  }
});

// GET /api/drugs/classifications/:id
router.get('/classifications/:id', async (req, res) => {
  try {
    const item = await drugStore.getClassificationDetail(req.params.id);
    if (!item) return res.status(404).json({ error: 'Classification not found' });
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load classification' });
  }
});

// GET /api/drugs/compare?ids=metformin,glimepiride
router.get('/compare', async (req, res) => {
  try {
    const ids = String(req.query.ids || '').split(',').filter(Boolean);
    const drugs = await drugStore.comparePublishedDrugs(ids);
    res.json({ drugs });
  } catch (err) {
    res.status(500).json({ error: 'Failed to compare drugs' });
  }
});

// GET /api/drugs/exam-bank
router.get('/exam-bank', (req, res) => {
  try {
    const examBank = drugStore.getExamBank();
    res.json({ examBank });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load pharmacology exam & viva bank' });
  }
});

// GET /api/drugs/:id
router.get('/:id', async (req, res) => {
  try {
    const drug = await drugStore.getPublishedDrugById(req.params.id);
    if (!drug) return res.status(404).json({ error: 'Drug not found' });
    res.json(drug);
  } catch (err) {
    res.status(500).json({ error: 'Failed to load drug details' });
  }
});

module.exports = router;
