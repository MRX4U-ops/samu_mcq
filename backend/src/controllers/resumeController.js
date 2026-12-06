const resumeStore = require('../services/resumeStore');
const resumeAiService = require('../services/resumeAiService');

function sendErr(res, err) {
  const status = err.status || 500;
  return res.status(status).json({
    error: err.message || 'Resume service error',
    ...(err.currentVersion !== undefined ? { currentVersion: err.currentVersion } : {}),
  });
}

exports.listResumes = async (req, res) => {
  try {
    const items = await resumeStore.listResumes(req.user.id);
    res.json({ items });
  } catch (err) {
    sendErr(res, err);
  }
};

exports.getProfileImportPreview = async (req, res) => {
  try {
    const preview = await resumeStore.getSamuProfileImportPreview(req.user);
    res.json(preview);
  } catch (err) {
    sendErr(res, err);
  }
};

exports.getResume = async (req, res) => {
  try {
    const resume = await resumeStore.getResumeById(req.user.id, req.params.id);
    res.json({ resume });
  } catch (err) {
    sendErr(res, err);
  }
};

exports.createResume = async (req, res) => {
  try {
    const resume = await resumeStore.createResume(req.user.id, req.body || {});
    res.status(201).json({ resume });
  } catch (err) {
    sendErr(res, err);
  }
};

exports.updateResume = async (req, res) => {
  try {
    const resume = await resumeStore.updateResume(req.user.id, req.params.id, req.body || {});
    res.json({ resume });
  } catch (err) {
    sendErr(res, err);
  }
};

exports.duplicateResume = async (req, res) => {
  try {
    const resume = await resumeStore.duplicateResume(req.user.id, req.params.id, req.body?.title);
    res.status(201).json({ resume });
  } catch (err) {
    sendErr(res, err);
  }
};

exports.deleteResume = async (req, res) => {
  try {
    const result = await resumeStore.deleteResume(req.user.id, req.params.id);
    res.json(result);
  } catch (err) {
    sendErr(res, err);
  }
};

exports.createShareLink = async (req, res) => {
  try {
    const resume = await resumeStore.createOrRotateShare(req.user.id, req.params.id, {
      expiresInDays: req.body?.expiresInDays ?? null,
    });
    res.json({ resume });
  } catch (err) {
    sendErr(res, err);
  }
};

exports.revokeShareLink = async (req, res) => {
  try {
    const resume = await resumeStore.revokeShare(req.user.id, req.params.id);
    res.json({ resume });
  } catch (err) {
    sendErr(res, err);
  }
};

exports.getPublicSharedResume = async (req, res) => {
  try {
    const shared = await resumeStore.getPublicSharedResume(req.params.token);
    res.json({ resume: shared });
  } catch (err) {
    sendErr(res, err);
  }
};

exports.runAiCopilot = async (req, res) => {
  try {
    const { prompt, action, targetSection, targetRole, outputLanguage, jobDescription, resumeData } = req.body || {};
    const result = await resumeAiService.runCopilot({
      prompt,
      action,
      targetSection,
      targetRole,
      outputLanguage,
      jobDescription,
      resumeData,
    });
    res.json(result);
  } catch (err) {
    sendErr(res, err);
  }
};

exports.runAiReview = async (req, res) => {
  try {
    const { resumeData, targetRole } = req.body || {};
    const result = await resumeAiService.reviewResume({
      resumeData,
      targetRole,
    });
    res.json(result);
  } catch (err) {
    sendErr(res, err);
  }
};
