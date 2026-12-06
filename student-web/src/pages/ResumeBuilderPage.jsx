import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import ResumeCopilotPanel from '../components/resume/ResumeCopilotPanel';
import ResumeSectionEditor from '../components/resume/ResumeSectionEditor';
import ResumeDocumentPreview from '../components/resume/ResumeDocumentPreview';
import ResumeDesignStudio from '../components/resume/ResumeDesignStudio';
import { useAuth } from '../context/AuthContext';
import {
  RESUME_TEMPLATES,
  RESUME_TYPES,
  TARGET_TRACKS,
  applyCopilotPatchToResume,
  clearLocalDraft,
  computeResumeCompleteness,
  convertResumeType,
  createDefaultDesignConfig,
  createEmptyResumeData,
  getResumeTypeById,
  getThemeById,
  loadLocalDraft,
  normalizeResumeData,
  saveLocalDraft,
  toTitleCaseName,
} from '../data/resumeSchema';
import { resumeApi } from '../utils/resumeApi';
import { exportResumeToDocx, exportResumeToPdf } from '../utils/resumeExport';
import {
  ChevronLeft, Save, FileText, Printer, Share2, Download, Plus, Copy,
  Trash2, Edit3, CheckCircle2, AlertCircle, Zap, Sparkles, Lock, Globe,
  RefreshCw, Eye, ShieldCheck, X, Check, Loader2, ExternalLink, FolderOpen,
  Undo2, Redo2, Palette, ZoomIn, ZoomOut, Monitor, Smartphone,
} from 'lucide-react';
import styles from './ResumeBuilderPage.module.css';

export default function ResumeBuilderPage() {
  const { user } = useAuth();
  const userId = user?.id || '';

  const [resumes, setResumes] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeId, setActiveId] = useState(null);
  const [title, setTitle] = useState('General Medical CV');
  const [templateId, setTemplateId] = useState('modern-teal');
  const [resumeData, setResumeData] = useState(() => createEmptyResumeData());
  const [version, setVersion] = useState(1);
  const [activeShare, setActiveShare] = useState({ isShared: false, token: null, expiresAt: null });

  const [mobileTab, setMobileTab] = useState('editor'); // 'editor' | 'design' | 'preview' | 'resumes' | 'review'
  const [targetTrack, setTargetTrack] = useState(TARGET_TRACKS[0]);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [previewViewport, setPreviewViewport] = useState('desktop');

  const [saveState, setSaveState] = useState('idle'); // 'idle' | 'dirty' | 'saving' | 'saved' | 'error'
  const [saveError, setSaveError] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState(null);

  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiProposal, setAiProposal] = useState(null);
  const [undoSnapshot, setUndoSnapshot] = useState(null);
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);
  const [conversionNotice, setConversionNotice] = useState(null);
  const [reviewReport, setReviewReport] = useState(null);
  const [resumeTypeId, setResumeTypeId] = useState(RESUME_TYPES[0].id);

  const [exportBusy, setExportBusy] = useState('');
  const [toast, setToast] = useState(null);

  // Modals
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareExpiryDays, setShareExpiryDays] = useState('30');
  const [shareBusy, setShareBusy] = useState(false);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importPreview, setImportPreview] = useState(null);
  const [importChecks, setImportChecks] = useState({ personal: true, education: true, certificates: true });
  const [importLoading, setImportLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameText, setRenameText] = useState('');

  const autosaveTimerRef = useRef(null);
  const skipNextAutosaveRef = useRef(true);
  const dirtyRef = useRef(false);

  const showToast = useCallback((type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast((curr) => (curr?.msg === msg ? null : curr)), 4500);
  }, []);

  const hydrateFromRecord = useCallback((rec) => {
    if (!rec) return;
    skipNextAutosaveRef.current = true;
    dirtyRef.current = false;
    setActiveId(rec.id);
    setTitle(rec.title || 'General Medical CV');
    setTemplateId(rec.templateId || 'modern-teal');
    const normalized = normalizeResumeData(rec.resumeData);
    setResumeData(normalized);
    if (normalized.designConfig?.resumeTypeId) {
      setResumeTypeId(normalized.designConfig.resumeTypeId);
    }
    setUndoStack([]);
    setRedoStack([]);
    setConversionNotice(null);
    setVersion(rec.version || 1);
    setActiveShare(rec.share || { isShared: false, token: null, expiresAt: null });
    setSaveState('saved');
    setSaveError('');
    setLastSavedAt(rec.updatedAt || new Date().toISOString());
  }, []);

  const loadResumesList = useCallback(async () => {
    if (!userId) return;
    setLoadingList(true);
    try {
      const { items } = await resumeApi.listResumes();
      const list = Array.isArray(items) ? items : [];
      setResumes(list);

      const draft = loadLocalDraft(userId);
      if (list.length > 0) {
        const chosen = (draft?.id && list.find((r) => r.id === draft.id)) || list[0];
        hydrateFromRecord(chosen);
      } else {
        skipNextAutosaveRef.current = true;
        setActiveId(null);
        if (draft?.resumeData) {
          setTitle(draft.title || 'General Medical CV');
          setTemplateId(draft.templateId || 'modern-teal');
          setResumeData(normalizeResumeData(draft.resumeData));
        }
        setSaveState('idle');
      }
    } catch (err) {
      const draft = loadLocalDraft(userId);
      if (draft?.resumeData) {
        skipNextAutosaveRef.current = true;
        setTitle(draft.title || 'General Medical CV');
        setTemplateId(draft.templateId || 'modern-teal');
        setResumeData(normalizeResumeData(draft.resumeData));
      }
      setSaveState('error');
      setSaveError(err.message || 'Could not load saved resumes from server.');
    } finally {
      setLoadingList(false);
    }
  }, [userId, hydrateFromRecord]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadResumesList();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadResumesList]);

  const persistResume = useCallback(
    async ({ explicit = false, overrideTitle, overrideTemplate, overrideData } = {}) => {
      const nextTitle = (overrideTitle !== undefined ? overrideTitle : title).trim() || 'General Medical CV';
      const nextTemplate = overrideTemplate || templateId;
      const nextData = overrideData || resumeData;

      setSaveState('saving');
      setSaveError('');
      try {
        let savedRecord;
        if (activeId) {
          const res = await resumeApi.updateResume(activeId, {
            title: nextTitle,
            templateId: nextTemplate,
            resumeData: nextData,
            expectedVersion: version,
          });
          savedRecord = res.resume;
        } else {
          const res = await resumeApi.createResume({
            title: nextTitle,
            templateId: nextTemplate,
            resumeData: nextData,
            isDefault: resumes.length === 0,
          });
          savedRecord = res.resume;
        }

        dirtyRef.current = false;
        skipNextAutosaveRef.current = true;
        setActiveId(savedRecord.id);
        setVersion(savedRecord.version);
        setActiveShare(savedRecord.share || { isShared: false, token: null, expiresAt: null });
        setLastSavedAt(savedRecord.updatedAt);
        setSaveState('saved');
        clearLocalDraft(userId);

        setResumes((prev) => {
          const exists = prev.some((r) => r.id === savedRecord.id);
          return exists ? prev.map((r) => (r.id === savedRecord.id ? savedRecord : r)) : [savedRecord, ...prev];
        });
        if (explicit) showToast('success', 'Resume saved securely.');
        return savedRecord;
      } catch (err) {
        saveLocalDraft(userId, { id: activeId, title: nextTitle, templateId: nextTemplate, resumeData: nextData });
        setSaveState('error');
        setSaveError(err.message || 'Save failed. Your draft is cached locally.');
        if (explicit) showToast('error', err.message || 'Could not save to server. Local draft preserved.');
        return null;
      }
    },
    [activeId, title, templateId, resumeData, version, resumes.length, userId, showToast]
  );

  // Track edits & debounce autosave (never claims Saved unless API succeeds)
  useEffect(() => {
    if (loadingList) return;
    if (skipNextAutosaveRef.current) {
      skipNextAutosaveRef.current = false;
      return;
    }
    dirtyRef.current = true;
    setSaveState('dirty');
    saveLocalDraft(userId, { id: activeId, title, templateId, resumeData });

    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      if (dirtyRef.current && activeId) {
        persistResume({ explicit: false });
      }
    }, 1800);

    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [title, templateId, resumeData, activeId, loadingList, userId, persistResume]);

  const handleCreateNew = async () => {
    const newData = createEmptyResumeData();
    try {
      const { resume } = await resumeApi.createResume({
        title: `Medical CV #${resumes.length + 1}`,
        templateId: 'modern-teal',
        resumeData: newData,
      });
      setResumes((prev) => [resume, ...prev]);
      hydrateFromRecord(resume);
      setMobileTab('editor');
      showToast('success', 'Created a new resume workspace.');
    } catch (err) {
      showToast('error', err.message || 'Could not create new resume.');
    }
  };

  const handleDuplicate = async (targetId = activeId) => {
    if (!targetId) return;
    try {
      const { resume } = await resumeApi.duplicateResume(targetId);
      setResumes((prev) => [resume, ...prev]);
      hydrateFromRecord(resume);
      showToast('success', `Duplicated "${resume.title}".`);
    } catch (err) {
      showToast('error', err.message || 'Duplicate failed.');
    }
  };

  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!renameTarget || !renameText.trim()) return;
    try {
      const { resume } = await resumeApi.updateResume(renameTarget.id, { title: renameText.trim() });
      setResumes((prev) => prev.map((r) => (r.id === resume.id ? resume : r)));
      if (activeId === resume.id) setTitle(resume.title);
      setRenameTarget(null);
      showToast('success', 'Resume renamed.');
    } catch (err) {
      showToast('error', err.message || 'Rename failed.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await resumeApi.deleteResume(deleteTarget.id);
      const remaining = resumes.filter((r) => r.id !== deleteTarget.id);
      setResumes(remaining);
      if (activeId === deleteTarget.id) {
        if (remaining.length > 0) hydrateFromRecord(remaining[0]);
        else {
          skipNextAutosaveRef.current = true;
          setActiveId(null);
          setTitle('General Medical CV');
          setResumeData(createEmptyResumeData());
          setActiveShare({ isShared: false, token: null, expiresAt: null });
          setSaveState('idle');
        }
      }
      setDeleteTarget(null);
      showToast('success', 'Resume deleted permanently.');
    } catch (err) {
      showToast('error', err.message || 'Delete failed.');
    }
  };

  // AI Copilot actions
  const pushHistory = useCallback((snapshotData = resumeData, snapshotTpl = templateId, snapshotType = resumeTypeId) => {
    setUndoStack((prev) => [...prev.slice(-24), { resumeData: snapshotData, templateId: snapshotTpl, resumeTypeId: snapshotType }]);
    setRedoStack([]);
  }, [resumeData, templateId, resumeTypeId]);

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prevEntry = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r.slice(-24), { resumeData, templateId, resumeTypeId }]);
    setUndoStack((u) => u.slice(0, -1));
    setResumeData(prevEntry.resumeData);
    setTemplateId(prevEntry.templateId);
    setResumeTypeId(prevEntry.resumeTypeId);
    showToast('success', 'Undid last change.');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextEntry = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u.slice(-24), { resumeData, templateId, resumeTypeId }]);
    setRedoStack((r) => r.slice(0, -1));
    setResumeData(nextEntry.resumeData);
    setTemplateId(nextEntry.templateId);
    setResumeTypeId(nextEntry.resumeTypeId);
    showToast('success', 'Redid change.');
  };

  const handleRunCopilot = async ({ prompt = '', action = 'copilot', targetSection = '', jobDescription = '' }) => {
    setAiBusy(true);
    setAiError('');
    try {
      const res = await resumeApi.runCopilot({
        prompt,
        action,
        targetSection,
        targetRole: targetTrack,
        outputLanguage: resumeData.designConfig?.outputLanguage || 'english',
        jobDescription,
        resumeData,
      });
      setAiProposal(res);
    } catch (err) {
      setAiError(err.message || 'AI Copilot request failed. You can continue editing manually.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleApplyProposal = () => {
    if (!aiProposal) return;
    setUndoSnapshot(resumeData);
    pushHistory();
    let nextTemplate = templateId;
    let nextTypeId = resumeTypeId;
    setResumeData((prev) => {
      let next = aiProposal.patch
        ? applyCopilotPatchToResume(prev, aiProposal.patch, Boolean(aiProposal.replaceExisting))
        : normalizeResumeData(prev);
      if (aiProposal.designPatch && typeof aiProposal.designPatch === 'object') {
        const dp = aiProposal.designPatch;
        if (dp.resumeTypeId) {
          const conv = convertResumeType(next, dp.resumeTypeId);
          next = conv.nextData;
          nextTypeId = conv.targetType.id;
        }
        const mergedDesign = {
          ...(next.designConfig || createDefaultDesignConfig()),
          ...dp,
          colors: { ...(next.designConfig?.colors || {}), ...(dp.colors || {}) },
        };
        next = { ...next, designConfig: mergedDesign };
        if (dp.themeId) nextTemplate = dp.themeId;
        if (Array.isArray(dp.sectionOrder) && dp.sectionOrder.length > 0) {
          next = { ...next, sectionOrder: dp.sectionOrder };
        }
      }
      return next;
    });
    if (nextTemplate !== templateId) setTemplateId(nextTemplate);
    if (nextTypeId !== resumeTypeId) setResumeTypeId(nextTypeId);
    setAiProposal(null);
    showToast('success', 'AI suggestions applied to your resume.');
  };

  const handleUndoAi = () => {
    if (!undoSnapshot) return;
    setResumeData(undoSnapshot);
    setUndoSnapshot(null);
    showToast('success', 'Reverted last AI change.');
  };

  const handleSelectTheme = (newThemeId) => {
    const theme = getThemeById(newThemeId);
    pushHistory();
    setTemplateId(theme.id);
    setResumeData((prev) => {
      const curr = prev.designConfig || createDefaultDesignConfig();
      return {
        ...prev,
        designConfig: {
          ...curr,
          colors: { ...theme.colors },
          typography: {
            ...(curr.typography || {}),
            headingFont: theme.headingFont,
            bodyFont: theme.bodyFont,
          },
          layout: {
            ...(curr.layout || {}),
            columnLayout: theme.columnLayout,
            sidebarPosition: theme.sidebarPosition || 'left',
            headerAlign: theme.headerAlign || 'left',
          },
        },
      };
    });
    showToast('success', `Applied "${theme.name}" theme.`);
  };

  const handleSelectResumeType = (typeId, { applyRecommendedTheme = false } = {}) => {
    const { nextData, targetType, nonFittingSections, missingSuggested } = convertResumeType(resumeData, typeId);
    pushHistory();
    setResumeTypeId(targetType.id);
    setTargetTrack(targetType.label);
    setResumeData(nextData);
    if (applyRecommendedTheme && targetType.recommendedThemeId) {
      const recTheme = getThemeById(targetType.recommendedThemeId);
      setTemplateId(recTheme.id);
    }
    if (!title || RESUME_TYPES.some((t) => t.defaultTitle === title) || title === 'General Medical CV') {
      setTitle(targetType.defaultTitle || targetType.label);
    }
    if (nonFittingSections.length > 0 || missingSuggested.length > 0) {
      setConversionNotice({ targetType, nonFittingSections, missingSuggested });
    } else {
      setConversionNotice(null);
    }
    showToast('success', `Converted structure to ${targetType.label}. All data preserved.`);
  };

  const handleUpdateDesignConfig = (patch) => {
    pushHistory();
    if (patch.themeId) setTemplateId(patch.themeId);
    setResumeData((prev) => ({
      ...prev,
      designConfig: {
        ...(prev.designConfig || createDefaultDesignConfig()),
        ...patch,
        colors: {
          ...(prev.designConfig?.colors || {}),
          ...(patch.colors || {}),
        },
      },
    }));
  };

  const handleApplyAiDesignPrompt = (preset) => {
    if (!preset?.designPatch) return;
    pushHistory();
    const dp = preset.designPatch;
    let nextTpl = templateId;
    setResumeData((prev) => {
      const curr = prev.designConfig || createDefaultDesignConfig();
      const baseTheme = dp.themeId ? getThemeById(dp.themeId) : getThemeById(templateId);
      if (dp.themeId) nextTpl = baseTheme.id;
      return {
        ...prev,
        designConfig: {
          ...curr,
          colors: dp.themeId ? { ...baseTheme.colors, ...(dp.colors || {}) } : { ...(curr.colors || {}), ...(dp.colors || {}) },
          typography: {
            ...(curr.typography || {}),
            headingFont: dp.headingFont || (dp.themeId ? baseTheme.headingFont : curr.typography?.headingFont),
            bodyFont: dp.bodyFont || (dp.themeId ? baseTheme.bodyFont : curr.typography?.bodyFont),
          },
          layout: {
            ...(curr.layout || {}),
            columnLayout: dp.columnLayout || (dp.themeId ? baseTheme.columnLayout : curr.layout?.columnLayout),
            headerAlign: dp.headerAlign || (dp.themeId ? baseTheme.headerAlign : curr.layout?.headerAlign),
          },
          page: {
            ...(curr.page || {}),
            paperSize: dp.paperSize || curr.page?.paperSize || 'A4',
          },
          atsMode: typeof dp.atsMode === 'boolean' ? dp.atsMode : curr.atsMode,
        },
      };
    });
    if (nextTpl !== templateId) setTemplateId(nextTpl);
    showToast('success', `Applied AI design preset: ${preset.label}`);
  };

  const handleRunReview = async () => {
    setAiBusy(true);
    setAiError('');
    try {
      const report = await resumeApi.runReview({ resumeData, targetRole: targetTrack });
      setReviewReport(report);
      setMobileTab('review');
    } catch (err) {
      setAiError(err.message || 'AI Review unavailable right now.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleApplyReviewSuggestion = (finding) => {
    if (!finding?.applicablePatch) return;
    setUndoSnapshot(resumeData);
    setResumeData((prev) => applyCopilotPatchToResume(prev, finding.applicablePatch, false));
    setReviewReport((prev) =>
      prev
        ? { ...prev, findings: prev.findings.map((f) => (f.id === finding.id ? { ...f, applied: true } : f)) }
        : prev
    );
    showToast('success', 'Applied review improvement.');
  };

  // SAMU Profile Import
  const handleOpenImport = async () => {
    setImportModalOpen(true);
    setImportLoading(true);
    try {
      const data = await resumeApi.getImportPreview();
      setImportPreview(data);
    } catch (err) {
      showToast('error', err.message || 'Could not load SAMU profile details.');
      setImportModalOpen(false);
    } finally {
      setImportLoading(false);
    }
  };

  const handleConfirmImport = () => {
    if (!importPreview) return;
    setResumeData((prev) => {
      const next = normalizeResumeData(prev);
      if (importChecks.personal && importPreview.personal) {
        const formattedName = toTitleCaseName(importPreview.personal.fullName);
        next.personal = {
          ...next.personal,
          fullName: toTitleCaseName(next.personal.fullName) || formattedName || '',
          email: next.personal.email || importPreview.personal.email || '',
          phone: next.personal.phone || importPreview.personal.phone || '',
          location: next.personal.location || importPreview.personal.location || '',
        };
      }
      if (importChecks.education && importPreview.education) {
        const exists = next.education.some((e) =>
          String(e.university || '').toLowerCase().includes('samarkand state medical')
        );
        if (!exists) {
          next.education = [
            {
              id: `samu_${Date.now()}`,
              ...importPreview.education,
              startYear: '',
              expectedGraduationYear: '',
              completionYear: '',
              gpa: '',
              honors: '',
            },
            ...next.education,
          ];
        }
      }
      if (importChecks.certificates && Array.isArray(importPreview.certificates) && importPreview.certificates.length > 0) {
        const existingNames = new Set(next.certifications.map((c) => c.name.toLowerCase()));
        const additions = importPreview.certificates
          .filter((c) => !existingNames.has(c.name.toLowerCase()))
          .map((c) => ({
            id: `samucert_${c.id}`,
            name: c.name,
            issuer: c.issuer,
            issueDate: c.issueDate,
            expiryDate: '',
            certificateId: c.certificateId,
            verificationLink: '',
            isVerified: true,
          }));
        next.certifications = [...next.certifications, ...additions];
      }
      return next;
    });
    setImportModalOpen(false);
    showToast('success', 'Selected SAMU profile details imported for review.');
  };

  // Exports
  const handleDownloadPdf = async (rec = null) => {
    const useTitle = rec?.title ?? title;
    const useTpl = rec?.templateId ?? templateId;
    const useData = rec?.resumeData ?? resumeData;
    setExportBusy('pdf');
    try {
      const { filename, pageCount } = await exportResumeToPdf(useTitle, useTpl, useData);
      showToast('success', `Downloaded ${filename} (${pageCount} A4 page${pageCount > 1 ? 's' : ''}).`);
    } catch (err) {
      showToast('error', `PDF export failed: ${err.message}`);
    } finally {
      setExportBusy('');
    }
  };

  const handleDownloadDocx = async (rec = null) => {
    const useTitle = rec?.title ?? title;
    const useTpl = rec?.templateId ?? templateId;
    const useData = rec?.resumeData ?? resumeData;
    setExportBusy('docx');
    try {
      const { filename } = await exportResumeToDocx(useTitle, useTpl, useData);
      showToast('success', `Downloaded editable Word document (${filename}).`);
    } catch (err) {
      showToast('error', `DOCX export failed: ${err.message}`);
    } finally {
      setExportBusy('');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Share actions
  const ensureSavedBeforeShare = async () => {
    if (activeId && !dirtyRef.current) return activeId;
    const saved = await persistResume({ explicit: false });
    return saved?.id || null;
  };

  const handleGenerateShareLink = async () => {
    setShareBusy(true);
    try {
      const idToShare = await ensureSavedBeforeShare();
      if (!idToShare) throw new Error('Please save your resume before generating a share link.');
      const exp = shareExpiryDays === 'never' ? null : Number(shareExpiryDays);
      const { resume } = await resumeApi.createShare(idToShare, exp);
      setActiveShare(resume.share);
      setResumes((prev) => prev.map((r) => (r.id === resume.id ? resume : r)));
      showToast('success', 'Secure read-only share link created.');
    } catch (err) {
      showToast('error', err.message || 'Could not generate share link.');
    } finally {
      setShareBusy(false);
    }
  };

  const handleRevokeShareLink = async () => {
    if (!activeId) return;
    setShareBusy(true);
    try {
      const { resume } = await resumeApi.revokeShare(activeId);
      setActiveShare(resume.share);
      setResumes((prev) => prev.map((r) => (r.id === resume.id ? resume : r)));
      showToast('success', 'Share link revoked. Public access is now disabled.');
    } catch (err) {
      showToast('error', err.message || 'Could not revoke share link.');
    } finally {
      setShareBusy(false);
    }
  };

  const shareUrl = activeShare?.isShared && activeShare?.token && typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}#/resume/share/${activeShare.token}`
    : '';

  const copyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('success', 'Share link copied to clipboard.');
    } catch {
      showToast('error', 'Clipboard unavailable — copy the link manually.');
    }
  };

  const completeness = computeResumeCompleteness(resumeData);
  const hasResumeData = Boolean(
    resumeData.personal?.fullName ||
    resumeData.summary ||
    (resumeData.education?.length || 0) > 0 ||
    (resumeData.rotations?.length || 0) > 0 ||
    (resumeData.experience?.length || 0) > 0
  );

  return (
    <div className={styles.page}>
      <div className={styles.noPrint}>
        <Navbar />
      </div>

      {/* Hero Header (matches Clinical Teal-Blue Grid) */}
      <header className={`${styles.heroBanner} ${styles.noPrint}`}>
        <div className={styles.heroGridBg} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.heroTopRow}>
            <Link to="/profile" className={styles.backToProfileBtn}>
              <ChevronLeft size={16} /> Back to Profile
            </Link>
            <span className={styles.heroAiTag}>
              <Sparkles size={13} /> AI Medical CV Studio
            </span>
          </div>

          <div className={styles.heroMainRow}>
            <div>
              <h1 className={styles.heroTitle}>AI Medical CV &amp; Resume Builder</h1>
              <p className={styles.heroSubtitle}>
                Create a professional medical resume for clinical rotations, MBBS applications, research opportunities, USMLE, PLAB, residency, internships, and hospital positions.
              </p>
            </div>

            <div className={styles.heroRightStats}>
              <div className={styles.completenessBox}>
                <div className={styles.completenessRow}>
                  <span>Section Completeness</span>
                  <strong>{completeness}%</strong>
                </div>
                <div className={styles.completenessTrack}>
                  <div className={styles.completenessFill} style={{ width: `${completeness}%` }} />
                </div>
                <span className={styles.completenessNote}>Structure guide only; does not guarantee admission</span>
              </div>

              <button type="button" onClick={handleOpenImport} className={styles.importProfileBtn}>
                ⚡ Import from My SAMU Profile
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Action Toolbar */}
      <div className={`${styles.toolbarWrap} ${styles.noPrint}`}>
        <div className={styles.toolbarInner}>
          <div className={styles.toolbarLeft}>
            <input
              type="text"
              aria-label="Resume Version Name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Resume Name (e.g. USMLE CV)"
              className={styles.titleInput}
            />

            <select
              aria-label="Resume Type"
              value={resumeTypeId}
              onChange={(e) => handleSelectResumeType(e.target.value)}
              className={styles.trackSelect}
              title="Choose from 37 CV & resume types"
            >
              {RESUME_TYPES.map((rt) => (
                <option key={rt.id} value={rt.id}>{rt.label}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMobileTab('design')}
              className={`${styles.secondaryToolBtn} ${mobileTab === 'design' ? styles.shareBtnActive : ''}`}
              title="Open 22+ Theme Gallery & Design Studio"
            >
              <span
                className={styles.tplDot}
                style={{ background: resumeData.designConfig?.colors?.primary || getThemeById(templateId).accent }}
                aria-hidden="true"
              />
              <Palette size={14} />
              <span>{getThemeById(templateId).name}</span>
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className={styles.secondaryToolBtn}
              title="Undo"
              aria-label="Undo"
            >
              <Undo2 size={14} />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className={styles.secondaryToolBtn}
              title="Redo"
              aria-label="Redo"
            >
              <Redo2 size={14} />
            </button>
          </div>

          <div className={styles.toolbarRight}>
            <div className={styles.saveStatusPill} title={saveError || (lastSavedAt ? `Last saved: ${new Date(lastSavedAt).toLocaleTimeString()}` : '')}>
              {saveState === 'saving' && <><Loader2 size={13} className={styles.spin} /> Saving…</>}
              {saveState === 'saved' && <><CheckCircle2 size={13} color="#059669" /> Saved</>}
              {saveState === 'dirty' && <><Edit3 size={13} color="#D97706" /> Unsaved</>}
              {saveState === 'error' && <><AlertCircle size={13} color="#DC2626" /> Sync Failed (Draft Safe)</>}
              {saveState === 'idle' && <><FileText size={13} /> Draft</>}
            </div>

            <button type="button" onClick={() => persistResume({ explicit: true })} disabled={saveState === 'saving'} className={styles.primaryToolBtn}>
              <Save size={15} /> Save
            </button>
            <button type="button" onClick={handleCreateNew} className={styles.secondaryToolBtn} title="New blank resume">
              <Plus size={15} /> New
            </button>
            <button type="button" onClick={() => handleDuplicate(activeId)} disabled={!activeId} className={styles.secondaryToolBtn} title="Duplicate current resume">
              <Copy size={15} /> Duplicate
            </button>
            <button type="button" onClick={() => handleDownloadPdf()} disabled={Boolean(exportBusy)} className={styles.secondaryToolBtn}>
              {exportBusy === 'pdf' ? <Loader2 size={15} className={styles.spin} /> : <Download size={15} />} PDF
            </button>
            <button type="button" onClick={() => handleDownloadDocx()} disabled={Boolean(exportBusy)} className={styles.secondaryToolBtn}>
              {exportBusy === 'docx' ? <Loader2 size={15} className={styles.spin} /> : <FileText size={15} />} DOCX
            </button>
            <button type="button" onClick={handlePrint} className={styles.secondaryToolBtn}>
              <Printer size={15} /> Print
            </button>
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className={`${styles.secondaryToolBtn} ${activeShare?.isShared ? styles.shareBtnActive : ''}`}
            >
              {activeShare?.isShared ? <Globe size={15} /> : <Share2 size={15} />}
              <span>{activeShare?.isShared ? 'Shared' : 'Share'}</span>
            </button>
          </div>
        </div>

        {/* Workspace View Sub-Tabs */}
        <div className={styles.subTabsBar}>
          <button
            type="button"
            onClick={() => setMobileTab('editor')}
            className={`${styles.subTabBtn} ${mobileTab === 'editor' ? styles.subTabActive : ''}`}
          >
            <Edit3 size={14} /> Editor &amp; AI Copilot
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('design')}
            className={`${styles.subTabBtn} ${mobileTab === 'design' ? styles.subTabActive : ''}`}
          >
            <Palette size={14} /> Design &amp; Themes (22)
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('preview')}
            className={`${styles.subTabBtn} ${mobileTab === 'preview' ? styles.subTabActive : ''} ${styles.mobileOnlyTab}`}
          >
            <Eye size={14} /> Live Preview
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('resumes')}
            className={`${styles.subTabBtn} ${mobileTab === 'resumes' ? styles.subTabActive : ''}`}
          >
            <FolderOpen size={14} /> My Resumes ({resumes.length})
          </button>
          <button
            type="button"
            onClick={() => {
              if (!reviewReport) handleRunReview();
              else setMobileTab('review');
            }}
            className={`${styles.subTabBtn} ${mobileTab === 'review' ? styles.subTabActive : ''}`}
          >
            <ShieldCheck size={14} /> AI Review &amp; ATS Check
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className={`${styles.toastBanner} ${toast.type === 'error' ? styles.toastError : styles.toastSuccess} ${styles.noPrint}`} role="status" aria-live="polite">
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Main Content */}
      <main className={styles.workspaceMain}>
        {mobileTab === 'resumes' ? (
          <section className={`${styles.dashboardCard} ${styles.noPrint}`}>
            <div className={styles.dashboardTop}>
              <div>
                <h2 className={styles.dashboardTitle}>My Saved Medical Resumes</h2>
                <p className={styles.dashboardSub}>Manage multiple tailored CVs (General MBBS, USMLE, PLAB, Research, Hospital Applications).</p>
              </div>
              <div className={styles.dashboardActions}>
                <button type="button" onClick={loadResumesList} className={styles.secondaryToolBtn}>
                  <RefreshCw size={14} /> Refresh
                </button>
                <button type="button" onClick={handleCreateNew} className={styles.primaryToolBtn}>
                  <Plus size={15} /> Create New Resume
                </button>
              </div>
            </div>

            {loadingList ? (
              <div className={styles.emptyDashState}>
                <Loader2 size={26} className={styles.spin} />
                <p>Loading your resumes…</p>
              </div>
            ) : resumes.length === 0 ? (
              <div className={styles.emptyDashState}>
                <FileText size={36} color="#0D9488" />
                <h3>No saved resumes yet</h3>
                <p>Start with AI Copilot by explaining your MBBS year and rotations in any language, or fill out sections manually and save multiple CV versions.</p>
                <button type="button" onClick={() => setMobileTab('editor')} className={styles.primaryToolBtn}>
                  <Sparkles size={15} /> Open Resume Studio
                </button>
              </div>
            ) : (
              <div className={styles.resumesGrid}>
                {resumes.map((rec) => (
                  <div key={rec.id} className={`${styles.resumeListCard} ${rec.id === activeId ? styles.resumeListCardActive : ''}`}>
                    <div className={styles.resumeListHead}>
                      <div>
                        <h3 className={styles.resumeListTitle}>{rec.title}</h3>
                        <span className={styles.resumeTplPill}>
                          {RESUME_TEMPLATES.find((t) => t.id === rec.templateId)?.name || rec.templateId}
                        </span>
                      </div>
                      <span className={rec.share?.isShared ? styles.sharedPillOn : styles.sharedPillOff}>
                        {rec.share?.isShared ? <><Globe size={11} /> Shared</> : <><Lock size={11} /> Private</>}
                      </span>
                    </div>

                    <div className={styles.resumeListMeta}>
                      <span>Completeness: <strong>{rec.completeness}%</strong></span>
                      <span>Updated: {new Date(rec.updatedAt).toLocaleDateString()}</span>
                      <span>Created: {new Date(rec.createdAt).toLocaleDateString()}</span>
                    </div>

                    <div className={styles.resumeCardBtns}>
                      <button type="button" onClick={() => { hydrateFromRecord(rec); setMobileTab('editor'); }} className={styles.cardActionPrimary}>
                        <Edit3 size={13} /> Open &amp; Edit
                      </button>
                      <button type="button" onClick={() => { hydrateFromRecord(rec); setMobileTab('preview'); }} className={styles.cardActionBtn}>
                        <Eye size={13} /> Preview
                      </button>
                      <button type="button" onClick={() => handleDuplicate(rec.id)} className={styles.cardActionBtn}>
                        <Copy size={13} /> Duplicate
                      </button>
                      <button type="button" onClick={() => { setRenameTarget(rec); setRenameText(rec.title); }} className={styles.cardActionBtn}>
                        Rename
                      </button>
                      <button type="button" onClick={() => handleDownloadPdf(rec)} className={styles.cardActionBtn}>
                        PDF
                      </button>
                      <button type="button" onClick={() => handleDownloadDocx(rec)} className={styles.cardActionBtn}>
                        DOCX
                      </button>
                      <button type="button" onClick={() => { hydrateFromRecord(rec); setShareModalOpen(true); }} className={styles.cardActionBtn}>
                        Share
                      </button>
                      <button type="button" onClick={() => setDeleteTarget(rec)} className={styles.cardActionDanger}>
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : mobileTab === 'review' ? (
          <section className={`${styles.dashboardCard} ${styles.noPrint}`}>
            <div className={styles.dashboardTop}>
              <div>
                <h2 className={styles.dashboardTitle}>AI Resume Quality &amp; ATS Review</h2>
                <p className={styles.dashboardSub}>Target focus: <strong>{targetTrack}</strong></p>
              </div>
              <button type="button" disabled={aiBusy} onClick={handleRunReview} className={styles.primaryToolBtn}>
                {aiBusy ? <Loader2 size={15} className={styles.spin} /> : <RefreshCw size={15} />}
                <span>{aiBusy ? 'Analyzing…' : 'Run Quality Check'}</span>
              </button>
            </div>

            {aiError && (
              <div className={styles.copilotError}>
                <AlertCircle size={16} /> <span>{aiError}</span>
              </div>
            )}

            {reviewReport && (
              <div className={styles.reviewBody}>
                <div className={styles.reviewMetricsRow}>
                  <div className={styles.reviewMetricCard}>
                    <span>Completeness</span>
                    <strong>{reviewReport.completeness ?? completeness}%</strong>
                  </div>
                  <div className={styles.reviewMetricCard}>
                    <span>ATS Readability</span>
                    <strong>{reviewReport.atsReadability}</strong>
                  </div>
                </div>

                <div className={styles.reviewAssessmentBox}>
                  <p>{reviewReport.overallAssessment}</p>
                  {reviewReport.targetRelevance && <p className={styles.reviewRelNote}>{reviewReport.targetRelevance}</p>}
                  <p className={styles.reviewDisclaimer}>{reviewReport.disclaimer}</p>
                </div>

                {reviewReport.strengths?.length > 0 && (
                  <div className={styles.reviewStrengths}>
                    <h4>Strengths</h4>
                    <ul>
                      {reviewReport.strengths.map((s, i) => <li key={i}>{s}</li>)}
                    </ul>
                  </div>
                )}

                <div className={styles.findingsList}>
                  {(reviewReport.findings || []).map((f) => (
                    <div key={f.id} className={styles.findingCard}>
                      <div className={styles.findingHead}>
                        <span className={`${styles.sevBadge} ${styles[`sev_${f.severity}`] || ''}`}>{f.severity}</span>
                        <span className={styles.findingCat}>{f.category} • {f.section}</span>
                      </div>
                      <p className={styles.findingIssue}><strong>Issue:</strong> {f.issue}</p>
                      <p className={styles.findingSug}><strong>Suggestion:</strong> {f.suggestion}</p>
                      {f.applicablePatch && !f.applied && (
                        <button type="button" onClick={() => handleApplyReviewSuggestion(f)} className={styles.applyFindingBtn}>
                          <Check size={13} /> Apply Wording Improvement
                        </button>
                      )}
                      {f.applied && <span className={styles.appliedTag}><CheckCircle2 size={13} /> Applied</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          /* Desktop Split-Screen / Mobile Tab Switch */
          <div className={styles.splitGrid}>
            <div className={`${styles.editorCol} ${styles.noPrint} ${mobileTab === 'preview' ? styles.hideOnMobile : ''}`}>
              {conversionNotice && (
                <div className={styles.conversionBanner}>
                  <div className={styles.conversionHead}>
                    <strong>Converted to {conversionNotice.targetType.label}</strong>
                    <button type="button" onClick={() => setConversionNotice(null)} aria-label="Dismiss conversion notice">
                      <X size={14} />
                    </button>
                  </div>
                  {conversionNotice.nonFittingSections.length > 0 && (
                    <p>
                      Kept your data in: <em>{conversionNotice.nonFittingSections.map((s) => `${s.label} (${s.count})`).join(', ')}</em>. You can keep them visible or hide them from Design Studio / Section Editor.
                    </p>
                  )}
                  {conversionNotice.missingSuggested.length > 0 && (
                    <p>
                      Suggested sections to fill for this type: <em>{conversionNotice.missingSuggested.join(', ')}</em>.
                    </p>
                  )}
                </div>
              )}

              {mobileTab === 'design' ? (
                <ResumeDesignStudio
                  templateId={templateId}
                  resumeData={resumeData}
                  onSelectTheme={handleSelectTheme}
                  onConvertResumeType={(typeId) => handleSelectResumeType(typeId, { applyRecommendedTheme: false })}
                  onUpdateDesignConfig={handleUpdateDesignConfig}
                  onApplyAiDesignPrompt={handleApplyAiDesignPrompt}
                  onPreviewSwitch={() => setMobileTab('preview')}
                />
              ) : (
                <>
                  <ResumeCopilotPanel
                    targetTrack={targetTrack}
                    onTargetTrackChange={setTargetTrack}
                    outputLanguage={resumeData.designConfig?.outputLanguage || 'english'}
                    onOutputLanguageChange={(lang) => handleUpdateDesignConfig({ outputLanguage: lang })}
                    hasResumeData={hasResumeData}
                    canUndoAi={Boolean(undoSnapshot)}
                    onUndoAi={handleUndoAi}
                    busy={aiBusy}
                    error={aiError}
                    proposal={aiProposal}
                    onRunCopilot={handleRunCopilot}
                    onRunReview={handleRunReview}
                    onApplyProposal={handleApplyProposal}
                    onRejectProposal={() => setAiProposal(null)}
                    onUpdateProposalSummary={(text) =>
                      setAiProposal((prev) => (prev ? { ...prev, patch: { ...(prev.patch || {}), summary: text } } : prev))
                    }
                  />

                  <ResumeSectionEditor
                    resumeData={resumeData}
                    onChange={setResumeData}
                    onSectionAiAssist={(action, targetSection) =>
                      handleRunCopilot({ prompt: '', action, targetSection })
                    }
                    aiBusy={aiBusy}
                    onSaveNow={() => persistResume({ explicit: true })}
                  />
                </>
              )}
            </div>

            <div className={`${styles.previewCol} ${mobileTab !== 'preview' ? styles.hideOnMobilePreview : ''}`}>
              <div className={`${styles.previewHeaderBar} ${styles.noPrint}`}>
                <span>
                  {getThemeById(templateId).name} • {getResumeTypeById(resumeTypeId).label}
                </span>
                <div className={styles.previewControlsBar}>
                  <div className={styles.zoomGroup}>
                    <button
                      type="button"
                      onClick={() => setZoomPercent((z) => Math.max(65, z - 10))}
                      title="Zoom out"
                      aria-label="Zoom out"
                    >
                      <ZoomOut size={13} />
                    </button>
                    <span>{zoomPercent}%</span>
                    <button
                      type="button"
                      onClick={() => setZoomPercent((z) => Math.min(115, z + 10))}
                      title="Zoom in"
                      aria-label="Zoom in"
                    >
                      <ZoomIn size={13} />
                    </button>
                  </div>
                  <div className={styles.viewportGroup}>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('desktop')}
                      className={previewViewport === 'desktop' ? styles.vpActive : ''}
                      title="Desktop / Full Page View"
                      aria-label="Desktop view"
                    >
                      <Monitor size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewViewport('mobile')}
                      className={previewViewport === 'mobile' ? styles.vpActive : ''}
                      title="Mobile Narrow View"
                      aria-label="Mobile view"
                    >
                      <Smartphone size={13} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpdateDesignConfig({ atsMode: !resumeData.designConfig?.atsMode })}
                    className={`${styles.atsQuickToggle} ${resumeData.designConfig?.atsMode ? styles.atsQuickActive : ''}`}
                    title="Toggle ATS-Friendly Linear Mode"
                  >
                    {resumeData.designConfig?.atsMode ? 'ATS: ON' : (resumeData.designConfig?.page?.paperSize === 'LETTER' ? 'US Letter' : 'A4')}
                  </button>
                </div>
              </div>
              <ResumeDocumentPreview
                title={title}
                templateId={templateId}
                resumeData={resumeData}
                zoomPercent={zoomPercent}
                previewViewport={previewViewport}
              />
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      {shareModalOpen && (
        <div className={`${styles.modalBackdrop} ${styles.noPrint}`} onClick={() => setShareModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3><Share2 size={17} /> Secure Resume Sharing</h3>
              <button type="button" onClick={() => setShareModalOpen(false)} className={styles.iconCloseBtn}><X size={16} /></button>
            </div>
            <p className={styles.modalDesc}>
              Resumes are private by default. Generate an unguessable read-only link for recruiters, clinical supervisors, or residency coordinators. You can revoke access anytime.
            </p>

            {activeShare?.isShared && shareUrl ? (
              <div className={styles.shareActiveBox}>
                <div className={styles.shareUrlRow}>
                  <input type="text" readOnly value={shareUrl} className={styles.shareUrlInput} />
                  <button type="button" onClick={copyShareUrl} className={styles.primaryToolBtn}>
                    <Copy size={14} /> Copy
                  </button>
                </div>
                {activeShare.expiresAt && (
                  <p className={styles.shareExpiryNote}>Expires: {new Date(activeShare.expiresAt).toLocaleDateString()}</p>
                )}
                <div className={styles.modalActions}>
                  <a href={shareUrl} target="_blank" rel="noreferrer" className={styles.secondaryToolBtn}>
                    <ExternalLink size={14} /> Open Public View
                  </a>
                  <button type="button" disabled={shareBusy} onClick={handleRevokeShareLink} className={styles.cardActionDanger}>
                    Revoke Share Link
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.shareSetupBox}>
                <label className={styles.formField}>
                  <span className={styles.fieldLabel}>Link Expiry</span>
                  <select value={shareExpiryDays} onChange={(e) => setShareExpiryDays(e.target.value)} className={styles.trackSelect}>
                    <option value="7">Expires in 7 days</option>
                    <option value="30">Expires in 30 days</option>
                    <option value="90">Expires in 90 days</option>
                    <option value="never">No automatic expiry (manual revoke)</option>
                  </select>
                </label>
                <div className={styles.modalActions}>
                  <button type="button" disabled={shareBusy} onClick={handleGenerateShareLink} className={styles.primaryToolBtn}>
                    {shareBusy ? <Loader2 size={14} className={styles.spin} /> : <Globe size={14} />}
                    <span>Generate Read-Only Share Link</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {importModalOpen && (
        <div className={`${styles.modalBackdrop} ${styles.noPrint}`} onClick={() => setImportModalOpen(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3><Zap size={17} color="#0D9488" /> Import Verified SAMU Profile Details</h3>
              <button type="button" onClick={() => setImportModalOpen(false)} className={styles.iconCloseBtn}><X size={16} /></button>
            </div>
            <p className={styles.modalDesc}>
              Select only accurate profile information to prefill your CV. Quiz scores and casual leaderboard activity are never added automatically.
            </p>
            {importLoading ? (
              <div className={styles.emptyDashState}><Loader2 size={22} className={styles.spin} /></div>
            ) : importPreview && (
              <div className={styles.importChecklist}>
                <label className={styles.importCheckItem}>
                  <input type="checkbox" checked={importChecks.personal} onChange={(e) => setImportChecks((c) => ({ ...c, personal: e.target.checked }))} />
                  <div>
                    <strong>Personal Contact Details</strong>
                    <div className={styles.importPreviewSub}>
                      {[importPreview.personal?.fullName, importPreview.personal?.email, importPreview.personal?.phone].filter(Boolean).join(' · ') || 'No contact info saved yet'}
                    </div>
                  </div>
                </label>
                <label className={styles.importCheckItem}>
                  <input type="checkbox" checked={importChecks.education} onChange={(e) => setImportChecks((c) => ({ ...c, education: e.target.checked }))} />
                  <div>
                    <strong>Medical Education (Ongoing)</strong>
                    <div className={styles.importPreviewSub}>
                      {importPreview.education?.degree} — {importPreview.education?.university} ({importPreview.education?.currentYear})
                    </div>
                  </div>
                </label>
                {importPreview.certificates?.length > 0 && (
                  <label className={styles.importCheckItem}>
                    <input type="checkbox" checked={importChecks.certificates} onChange={(e) => setImportChecks((c) => ({ ...c, certificates: e.target.checked }))} />
                    <div>
                      <strong>Verified SAMU Certificates ({importPreview.certificates.length})</strong>
                      <div className={styles.importPreviewSub}>
                        {importPreview.certificates.map((c) => c.name).join('; ')}
                      </div>
                    </div>
                  </label>
                )}
              </div>
            )}
            <div className={styles.modalActions}>
              <button type="button" onClick={() => setImportModalOpen(false)} className={styles.secondaryToolBtn}>Cancel</button>
              <button type="button" disabled={importLoading} onClick={handleConfirmImport} className={styles.primaryToolBtn}>
                <Check size={14} /> Import Selected
              </button>
            </div>
          </div>
        </div>
      )}

      {renameTarget && (
        <div className={`${styles.modalBackdrop} ${styles.noPrint}`} onClick={() => setRenameTarget(null)}>
          <form onSubmit={handleRenameSubmit} className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Rename Resume</h3>
              <button type="button" onClick={() => setRenameTarget(null)} className={styles.iconCloseBtn}><X size={16} /></button>
            </div>
            <input type="text" value={renameText} onChange={(e) => setRenameText(e.target.value)} className={styles.titleInputFull} autoFocus />
            <div className={styles.modalActions}>
              <button type="button" onClick={() => setRenameTarget(null)} className={styles.secondaryToolBtn}>Cancel</button>
              <button type="submit" className={styles.primaryToolBtn}>Save Name</button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className={`${styles.modalBackdrop} ${styles.noPrint}`} onClick={() => setDeleteTarget(null)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Delete Resume?</h3>
              <button type="button" onClick={() => setDeleteTarget(null)} className={styles.iconCloseBtn}><X size={16} /></button>
            </div>
            <p className={styles.modalDesc}>
              Are you sure you want to permanently delete <strong>{deleteTarget.title}</strong> and revoke any active share link? This action cannot be undone.
            </p>
            <div className={styles.modalActions}>
              <button type="button" onClick={() => setDeleteTarget(null)} className={styles.secondaryToolBtn}>Cancel</button>
              <button type="button" onClick={handleConfirmDelete} className={styles.cardActionDanger}>
                <Trash2 size={14} /> Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Persistent Quick Action Dock */}
      <div className={`${styles.mobileActionBar} ${styles.noPrint}`}>
        <button type="button" onClick={() => persistResume({ explicit: true })} className={styles.mobileBarSave}>
          <Save size={15} /> Save
        </button>
        <button type="button" onClick={() => setMobileTab(mobileTab === 'preview' ? 'editor' : 'preview')} className={styles.mobileBarBtn}>
          <Eye size={15} /> {mobileTab === 'preview' ? 'Edit' : 'Preview'}
        </button>
        <button type="button" onClick={() => handleDownloadPdf()} className={styles.mobileBarBtn}>
          <Download size={15} /> PDF
        </button>
        <button type="button" onClick={() => handleDownloadDocx()} className={styles.mobileBarBtn}>
          <FileText size={15} /> DOCX
        </button>
      </div>

      <div className={styles.noPrint}>
        <BottomNav />
      </div>
    </div>
  );
}
