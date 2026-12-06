import { useState, useRef, useEffect } from 'react';
import {
  Sparkles, Mic, MicOff, Send, Check, X, Edit3, AlertTriangle, HelpCircle, Globe2, Loader2, RotateCcw,
} from 'lucide-react';
import { COPILOT_QUICK_ACTIONS, TARGET_TRACKS } from '../../data/resumeSchema';
import { OUTPUT_LANGUAGES } from '../../data/resumeStudioCatalog';
import styles from '../../pages/ResumeBuilderPage.module.css';

const SPEECH_LANG_OPTIONS = [
  { code: 'en-US', label: 'English' },
  { code: 'hi-IN', label: 'Hindi / Hinglish' },
  { code: 'ur-PK', label: 'Urdu' },
  { code: 'ru-RU', label: 'Russian' },
];

export default function ResumeCopilotPanel({
  targetTrack,
  onTargetTrackChange,
  outputLanguage = 'English',
  onOutputLanguageChange,
  hasResumeData = false,
  canUndoAi = false,
  onUndoAi,
  busy,
  error,
  proposal,
  onRunCopilot,
  onRunReview,
  onApplyProposal,
  onRejectProposal,
  onUpdateProposalSummary,
}) {
  const [promptText, setPromptText] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [showJdInput, setShowJdInput] = useState(false);
  const [speechLang, setSpeechLang] = useState('en-US');
  const [listening, setListening] = useState(false);
  const [editingProposedSummary, setEditingProposedSummary] = useState(false);
  const recognitionRef = useRef(null);

  const SpeechRec =
    typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

  useEffect(() => {
    return () => {
      try { recognitionRef.current?.stop(); } catch { /* ignore unmount stop */ }
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!SpeechRec) return;
    if (listening) {
      try { recognitionRef.current?.stop(); } catch { /* ignore stop failure */ }
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = speechLang;
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event) => {
        const transcript = Array.from(event.results || [])
          .map((r) => r[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) {
          setPromptText((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (busy || (!promptText.trim() && !hasResumeData && !jobDescription.trim())) return;
    onRunCopilot({
      prompt: promptText.trim(),
      action: jobDescription.trim() && !promptText.trim() ? 'tailor_jd' : (promptText.trim() ? 'copilot' : 'generate_complete'),
      jobDescription: jobDescription.trim(),
      outputLanguage,
    });
  };

  const handleQuickAction = (item) => {
    if (busy) return;
    if (item.isReview) {
      onRunReview();
      return;
    }
    onRunCopilot({
      prompt: promptText.trim(),
      action: item.id,
      jobDescription: jobDescription.trim(),
      outputLanguage,
    });
  };

  return (
    <div className={styles.copilotCard}>
      <div className={styles.copilotHeader}>
        <div className={styles.copilotTitleRow}>
          <div className={styles.copilotIconBox}>
            <Sparkles size={18} />
          </div>
          <div>
            <h2 className={styles.copilotTitle}>✨ AI Resume Copilot</h2>
            <p className={styles.copilotDesc}>
              Describe your education, clinical experience, achievements, and career goals in your own language. AI will transform your information into a professional English medical resume.
            </p>
          </div>
        </div>

        <div className={styles.copilotMetaRow}>
          <span className={styles.langSupportPill}>
            <Globe2 size={12} /> Input: Any language
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              aria-label="Final Resume Output Language"
              value={outputLanguage}
              onChange={(e) => onOutputLanguageChange?.(e.target.value)}
              className={styles.trackSelect}
              title="Final output language of generated CV"
            >
              {OUTPUT_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>Output: {lang}</option>
              ))}
            </select>
            <select
              aria-label="Target Career Track"
              value={targetTrack}
              onChange={(e) => onTargetTrackChange(e.target.value)}
              className={styles.trackSelect}
            >
              {TARGET_TRACKS.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowJdInput((v) => !v)}
              className={styles.quickActionBtn}
            >
              {showJdInput ? 'Hide Job Desc' : '+ Tailor to Job Desc'}
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className={styles.copilotForm}>
        {showJdInput && (
          <textarea
            rows={3}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            disabled={busy}
            className={styles.copilotTextarea}
            placeholder="Paste target job description, fellowship criteria, or hospital role requirements here..."
          />
        )}
        <textarea
          rows={4}
          value={promptText}
          onChange={(e) => setPromptText(e.target.value)}
          disabled={busy}
          className={styles.copilotTextarea}
          placeholder="Example: Main Samarkand State Medical University mein MBBS third year ka student hoon. Maine cardiology aur internal medicine rotations complete ki hain. Mere paas CPR certification hai. Mere liye professional English CV bana do."
        />

        <div className={styles.copilotInputActions}>
          <div className={styles.voiceControls}>
            {SpeechRec && (
              <>
                <select
                  aria-label="Voice dictation language"
                  value={speechLang}
                  onChange={(e) => setSpeechLang(e.target.value)}
                  className={styles.speechLangSelect}
                  disabled={listening || busy}
                >
                  {SPEECH_LANG_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>{opt.label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  disabled={busy}
                  className={`${styles.voiceBtn} ${listening ? styles.voiceBtnActive : ''}`}
                  title={listening ? 'Stop voice dictation' : 'Dictate resume details with microphone'}
                >
                  {listening ? <MicOff size={15} /> : <Mic size={15} />}
                  <span>{listening ? 'Listening…' : 'Voice Input'}</span>
                </button>
              </>
            )}
          </div>

            {canUndoAi && (
              <button
                type="button"
                onClick={onUndoAi}
                className={styles.undoAiBtn}
                title="Revert the last applied AI update"
              >
                <RotateCcw size={13} /> ↩ Undo AI Change
              </button>
            )}

          <button
            type="submit"
            disabled={busy || (!promptText.trim() && !hasResumeData)}
            className={styles.copilotSubmitBtn}
          >
            {busy ? <Loader2 size={15} className={styles.spin} /> : <Send size={15} />}
            <span>{busy ? 'Generating English CV...' : 'Transform into English CV'}</span>
          </button>
        </div>
      </form>

      {/* Quick Action Buttons */}
      <div className={styles.quickActionGrid}>
        {COPILOT_QUICK_ACTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={busy}
            onClick={() => handleQuickAction(item)}
            className={`${styles.quickActionBtn} ${item.primary ? styles.quickActionBtnPrimary : ''} ${item.isReview ? styles.quickActionBtnReview : ''}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className={styles.copilotError} role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Proposed Changes Review Box (Apply / Edit / Reject before committing) */}
      {proposal && (
        <div className={styles.proposalBox}>
          <div className={styles.proposalHeader}>
            <div>
              <span className={styles.proposalBadge}>
                Detected: {proposal.detectedLanguage}
              </span>
              <h3 className={styles.proposalTitle}>Review AI Proposed Update</h3>
            </div>
            <button type="button" onClick={onRejectProposal} className={styles.iconCloseBtn} aria-label="Dismiss suggestion">
              <X size={16} />
            </button>
          </div>

          <div className={styles.proposalSummary}>
            <strong>What AI Understood:</strong> {proposal.understoodSummary}
          </div>

          {proposal.whyRecommended && (
            <div className={styles.proposalWhyNote}>
              <strong>Why recommended:</strong> {proposal.whyRecommended}
            </div>
          )}

          {proposal.suggestedKeywords?.length > 0 && (
            <div className={styles.proposalSectionsRow}>
              <span>Suggested Keywords:</span>
              {proposal.suggestedKeywords.map((kw) => (
                <span key={kw} className={styles.proposalSectionPill}>{kw}</span>
              ))}
            </div>
          )}

          {proposal.designPatch && (
            <div className={styles.proposalSectionsRow}>
              <span>Design Updates:</span>
              {Object.entries(proposal.designPatch).map(([k, v]) => (
                <span key={k} className={styles.proposalSectionPill}>
                  {k}: {Array.isArray(v) ? v.join(' → ') : typeof v === 'object' ? 'custom colors' : String(v)}
                </span>
              ))}
            </div>
          )}

          {proposal.updatedSections?.length > 0 && (
            <div className={styles.proposalSectionsRow}>
              <span>Sections to update:</span>
              {proposal.updatedSections.map((s) => (
                <span key={s} className={styles.proposalSectionPill}>{s}</span>
              ))}
            </div>
          )}

          {proposal.clarifyingQuestions?.length > 0 && (
            <div className={styles.proposalQuestionsBox}>
              <div className={styles.proposalSubHeading}><HelpCircle size={14} /> Clarifying Questions (Optional details to add)</div>
              <ul>
                {proposal.clarifyingQuestions.map((q, i) => <li key={i}>{q}</li>)}
              </ul>
            </div>
          )}

          {proposal.patch?.summary && (
            <div className={styles.proposalPreviewBlock}>
              <div className={styles.proposalPreviewHead}>
                <span>Proposed Summary</span>
                <button
                  type="button"
                  onClick={() => setEditingProposedSummary((v) => !v)}
                  className={styles.proposalInlineEditBtn}
                >
                  <Edit3 size={12} /> {editingProposedSummary ? 'Done' : 'Edit text'}
                </button>
              </div>
              {editingProposedSummary ? (
                <textarea
                  rows={3}
                  value={proposal.patch.summary}
                  onChange={(e) => onUpdateProposalSummary(e.target.value)}
                  className={styles.proposalEditTextarea}
                />
              ) : (
                <p className={styles.proposalPreviewText}>{proposal.patch.summary}</p>
              )}
            </div>
          )}

          {Object.keys(proposal.patch || {}).filter((k) => k !== 'summary').length > 0 && (
            <div className={styles.proposalPatchSummary}>
              {Object.entries(proposal.patch)
                .filter(([k]) => k !== 'summary')
                .map(([key, val]) => (
                  <div key={key} className={styles.proposalPatchItem}>
                    <strong>{key}:</strong>{' '}
                    {Array.isArray(val)
                      ? `${val.length} item(s) prepared`
                      : typeof val === 'object'
                        ? Object.entries(val).map(([fk, fv]) => `${fk}: ${fv}`).join(' · ')
                        : String(val)}
                  </div>
                ))}
            </div>
          )}

          <div className={styles.proposalActions}>
            <button type="button" onClick={onApplyProposal} className={styles.proposalApplyBtn}>
              <Check size={15} /> Apply Changes to Resume
            </button>
            <button type="button" onClick={onRejectProposal} className={styles.proposalRejectBtn}>
              <X size={15} /> Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
