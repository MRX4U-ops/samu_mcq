const express = require('express');
const rateLimit = require('express-rate-limit');
const { protect } = require('../middleware/authMiddleware');
const { aiLimiter } = require('../middleware/securityMiddleware');
const resumeController = require('../controllers/resumeController');

const router = express.Router();

const publicShareLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many shared link requests. Please try again shortly.' },
});

// Public read-only shared resume route (tokenized + unguessable + revocable)
router.get('/public/:token', publicShareLimiter, resumeController.getPublicSharedResume);

// All private resume routes strictly require verified Supabase JWT
router.use(protect);

// SAMU Profile verified facts import preview
router.get('/import-preview', resumeController.getProfileImportPreview);

// AI Resume Copilot & Quality Review (rate-limited + authenticated)
router.post('/ai/copilot', aiLimiter, resumeController.runAiCopilot);
router.post('/ai/review', aiLimiter, resumeController.runAiReview);

// CRUD, Duplicate & Share management (all scoped to req.user.id inside store)
router.get('/', resumeController.listResumes);
router.post('/', resumeController.createResume);
router.get('/:id', resumeController.getResume);
router.put('/:id', resumeController.updateResume);
router.post('/:id/duplicate', resumeController.duplicateResume);
router.delete('/:id', resumeController.deleteResume);
router.post('/:id/share', resumeController.createShareLink);
router.delete('/:id/share', resumeController.revokeShareLink);

module.exports = router;
