import { useState, useRef } from 'react';
import {
  ChevronDown, ChevronUp, Plus, Trash2, ArrowUp, ArrowDown, Sparkles, Camera, Eye, EyeOff, Check, GripVertical,
} from 'lucide-react';
import {
  DEFAULT_SECTION_ORDER,
  EXAM_STATUS_OPTIONS,
  LANGUAGE_PROFICIENCY_OPTIONS,
  PUBLICATION_STATUSES,
  SECTION_LABELS,
  SKILL_CATEGORIES,
  SKILL_PROFICIENCY_LEVELS,
  uid,
} from '../../data/resumeSchema';
import styles from '../../pages/ResumeBuilderPage.module.css';

function Field({ label, children, full = false }) {
  return (
    <label className={`${styles.formField} ${full ? styles.formFieldFull : ''}`}>
      <span className={styles.fieldLabel}>{label}</span>
      {children}
    </label>
  );
}

function ItemHeader({ title, idx, total, onMoveUp, onMoveDown, onDelete }) {
  return (
    <div className={styles.itemCardHeader}>
      <strong className={styles.itemCardTitle}>{title}</strong>
      <div className={styles.itemCardControls}>
        <button type="button" onClick={onMoveUp} disabled={idx === 0} className={styles.smallIconBtn} title="Move up">
          <ArrowUp size={13} />
        </button>
        <button type="button" onClick={onMoveDown} disabled={idx === total - 1} className={styles.smallIconBtn} title="Move down">
          <ArrowDown size={13} />
        </button>
        <button type="button" onClick={onDelete} className={`${styles.smallIconBtn} ${styles.smallIconBtnDanger}`} title="Delete entry">
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

export default function ResumeSectionEditor({
  resumeData,
  onChange,
  onSectionAiAssist,
  aiBusy,
  onSaveNow,
}) {
  const [openSections, setOpenSections] = useState(() => new Set(['personal', 'summary', 'education', 'rotations']));
  const [skillInput, setSkillInput] = useState('');
  const [skillCategory, setSkillCategory] = useState('Clinical');
  const [skillProficiency, setSkillProficiency] = useState('');
  const [dragSec, setDragSec] = useState(null);
  const photoInputRef = useRef(null);

  const toggleSection = (key) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const p = resumeData.personal || {};
  const updatePersonal = (field, value) => {
    onChange((prev) => ({
      ...prev,
      personal: { ...prev.personal, [field]: value },
    }));
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 240;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minDim = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - minDim) / 2, (img.height - minDim) / 2, minDim, minDim, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        onChange((prev) => ({
          ...prev,
          personal: { ...prev.personal, photoUrl: dataUrl, showPhoto: true },
        }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const addItem = (key, template) => {
    onChange((prev) => ({
      ...prev,
      [key]: [...(prev[key] || []), { id: uid(key.slice(0, 3)), ...template }],
    }));
  };

  const updateItem = (key, id, patch) => {
    onChange((prev) => ({
      ...prev,
      [key]: (prev[key] || []).map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const moveItem = (key, idx, dir) => {
    onChange((prev) => {
      const list = [...(prev[key] || [])];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, [key]: list };
    });
  };

  const deleteItem = (key, idx) => {
    onChange((prev) => ({
      ...prev,
      [key]: (prev[key] || []).filter((_, i) => i !== idx),
    }));
  };

  const moveSectionOrder = (secKey, dir) => {
    onChange((prev) => {
      const order = [...(prev.sectionOrder || DEFAULT_SECTION_ORDER)];
      const idx = order.indexOf(secKey);
      const target = idx + dir;
      if (idx === -1 || target < 0 || target >= order.length) return prev;
      [order[idx], order[target]] = [order[target], order[idx]];
      return { ...prev, sectionOrder: order };
    });
  };

  const addSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    addItem('skills', { name: clean, category: skillCategory, proficiency: skillProficiency });
    setSkillInput('');
    setSkillProficiency('');
  };

  const hiddenSections = Array.isArray(resumeData.designConfig?.hiddenSections)
    ? resumeData.designConfig.hiddenSections
    : [];

  const toggleSectionVisibility = (secKey) => {
    onChange((prev) => {
      const curHidden = Array.isArray(prev.designConfig?.hiddenSections) ? prev.designConfig.hiddenSections : [];
      const nextHidden = curHidden.includes(secKey)
        ? curHidden.filter((x) => x !== secKey)
        : [...curHidden, secKey];
      return {
        ...prev,
        designConfig: { ...(prev.designConfig || {}), hiddenSections: nextHidden },
      };
    });
  };

  const handleDropSection = (targetSec) => {
    if (!dragSec || dragSec === targetSec) {
      setDragSec(null);
      return;
    }
    onChange((prev) => {
      const order = [...(prev.sectionOrder || DEFAULT_SECTION_ORDER)];
      const fromIdx = order.indexOf(dragSec);
      const toIdx = order.indexOf(targetSec);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = order.splice(fromIdx, 1);
      order.splice(toIdx, 0, moved);
      return { ...prev, sectionOrder: order };
    });
    setDragSec(null);
  };

  const renderSectionChrome = (secKey, countBadge, children, showOrder = true, aiAction = null) => {
    const isOpen = openSections.has(secKey);
    const isHidden = hiddenSections.includes(secKey);
    const orderList = resumeData.sectionOrder || DEFAULT_SECTION_ORDER;
    const ordIdx = orderList.indexOf(secKey);
    return (
      <div
        key={secKey}
        className={`${styles.accordionCard} ${isHidden ? styles.accordionCardHidden : ''}`}
        draggable={showOrder}
        onDragStart={() => showOrder && setDragSec(secKey)}
        onDragOver={(e) => { if (showOrder) e.preventDefault(); }}
        onDrop={() => showOrder && handleDropSection(secKey)}
      >
        <div className={styles.accordionHeader}>
          {showOrder && (
            <span className={styles.dragHandle} title="Drag to reorder section">
              <GripVertical size={14} />
            </span>
          )}
          <button
            type="button"
            onClick={() => toggleSection(secKey)}
            className={styles.accordionToggleBtn}
            aria-expanded={isOpen}
          >
            <span className={styles.accordionTitle}>{SECTION_LABELS[secKey]}</span>
            {countBadge !== null && <span className={styles.countBadge}>{countBadge}</span>}
            {isHidden && <span className={styles.hiddenBadge}>Hidden</span>}
            {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          <div className={styles.accordionRightTools}>
            {aiAction}
            {showOrder && (
              <>
                <button
                  type="button"
                  onClick={() => toggleSectionVisibility(secKey)}
                  className={styles.smallIconBtn}
                  title={isHidden ? 'Show section in CV' : 'Hide optional section from CV'}
                >
                  {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
                <button
                  type="button"
                  onClick={() => moveSectionOrder(secKey, -1)}
                  disabled={ordIdx <= 0}
                  className={styles.smallIconBtn}
                  title="Move section up in CV"
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => moveSectionOrder(secKey, 1)}
                  disabled={ordIdx === -1 || ordIdx >= orderList.length - 1}
                  className={styles.smallIconBtn}
                  title="Move section down in CV"
                >
                  <ArrowDown size={13} />
                </button>
              </>
            )}
          </div>
        </div>
        {isOpen && <div className={styles.accordionBody}>{children}</div>}
      </div>
    );
  };

  const orderedSections = resumeData.sectionOrder || DEFAULT_SECTION_ORDER;

  return (
    <div className={styles.sectionsStack}>
      {/* Section 1: Personal Information (always first) */}
      {renderSectionChrome(
        'personal',
        null,
        <div className={styles.formGrid2}>
          <Field label="Full Name *">
            <input type="text" value={p.fullName} onChange={(e) => updatePersonal('fullName', e.target.value)} placeholder="e.g., Sameer Ahmad" />
          </Field>
          <Field label="Professional Title">
            <input type="text" value={p.professionalTitle} onChange={(e) => updatePersonal('professionalTitle', e.target.value)} placeholder="e.g., 3rd Year MBBS Student / Medical Intern" />
          </Field>
          <Field label="Email Address *">
            <input type="email" value={p.email} onChange={(e) => updatePersonal('email', e.target.value)} placeholder="name@example.com" />
          </Field>
          <Field label="Phone Number (with country code)">
            <input type="tel" value={p.phone} onChange={(e) => updatePersonal('phone', e.target.value)} placeholder="+998 / +91 XXXXX XXXXX" />
          </Field>
          <Field label="Current Location">
            <input type="text" value={p.location} onChange={(e) => updatePersonal('location', e.target.value)} placeholder="e.g., Samarkand, Uzbekistan" />
          </Field>
          <Field label="Nationality (Optional)">
            <input type="text" value={p.nationality} onChange={(e) => updatePersonal('nationality', e.target.value)} placeholder="e.g., Indian" />
          </Field>
          <Field label="LinkedIn Profile">
            <input type="url" value={p.linkedin} onChange={(e) => updatePersonal('linkedin', e.target.value)} placeholder="https://linkedin.com/in/..." />
          </Field>
          <Field label="Portfolio / Personal Website">
            <input type="url" value={p.portfolio} onChange={(e) => updatePersonal('portfolio', e.target.value)} placeholder="https://..." />
          </Field>
          <Field label="ORCID ID (Optional)">
            <input type="text" value={p.orcid} onChange={(e) => updatePersonal('orcid', e.target.value)} placeholder="0000-0000-0000-0000" />
          </Field>

          <div className={styles.photoToggleRow}>
            <input ref={photoInputRef} type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
            <button type="button" onClick={() => photoInputRef.current?.click()} className={styles.secondaryBtn}>
              <Camera size={14} /> {p.photoUrl ? 'Change Photo' : 'Upload Optional Photo'}
            </button>
            {p.photoUrl && (
              <>
                <button
                  type="button"
                  onClick={() => updatePersonal('showPhoto', !p.showPhoto)}
                  className={styles.secondaryBtn}
                >
                  {p.showPhoto ? <Eye size={14} /> : <EyeOff size={14} />}
                  <span>{p.showPhoto ? 'Photo Shown in CV' : 'Photo Hidden'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange((prev) => ({ ...prev, personal: { ...prev.personal, photoUrl: '', showPhoto: false } }))}
                  className={styles.dangerGhostBtn}
                >
                  Remove
                </button>
              </>
            )}
          </div>
          <div className={styles.formSaveFooter}>
            <button type="button" onClick={onSaveNow} className={styles.inlineSaveBtn}>
              <Check size={14} /> Save Section
            </button>
          </div>
        </div>,
        false
      )}

      {/* Reorderable Sections 2..12 */}
      {orderedSections.map((sec) => {
        if (sec === 'summary') {
          return renderSectionChrome(
            'summary',
            null,
            <div className={styles.sectionStackInner}>
              <textarea
                rows={4}
                value={resumeData.summary || ''}
                onChange={(e) => onChange((prev) => ({ ...prev, summary: e.target.value }))}
                placeholder="Write a concise 3-4 sentence professional medical profile summarizing your academic standing, clinical rotations, certifications, and career objective..."
                className={styles.sectionTextarea}
              />
              <div className={styles.sectionFooterRow}>
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => onSectionAiAssist('summary', 'summary')}
                  className={styles.aiInlineBtn}
                >
                  <Sparkles size={14} /> ✨ Generate / Rewrite Summary
                </button>
                <button type="button" onClick={onSaveNow} className={styles.inlineSaveBtn}>
                  <Check size={14} /> Save
                </button>
              </div>
            </div>
          );
        }

        if (sec === 'education') {
          const list = resumeData.education || [];
          return renderSectionChrome(
            'education',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((edu, idx) => (
                <div key={edu.id} className={styles.itemCard}>
                  <ItemHeader
                    title={edu.degree || `Education #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('education', idx, -1)}
                    onMoveDown={() => moveItem('education', idx, 1)}
                    onDelete={() => deleteItem('education', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Degree / Program *">
                      <input value={edu.degree || ''} onChange={(e) => updateItem('education', edu.id, { degree: e.target.value })} placeholder="MBBS / MD / MS / Nursing" />
                    </Field>
                    <Field label="University / Institution *">
                      <input value={edu.university || ''} onChange={(e) => updateItem('education', edu.id, { university: e.target.value })} placeholder="Samarkand State Medical University" />
                    </Field>
                    <Field label="City">
                      <input value={edu.city || ''} onChange={(e) => updateItem('education', edu.id, { city: e.target.value })} placeholder="Samarkand" />
                    </Field>
                    <Field label="Country">
                      <input value={edu.country || ''} onChange={(e) => updateItem('education', edu.id, { country: e.target.value })} placeholder="Uzbekistan" />
                    </Field>
                    <Field label="Start Year">
                      <input value={edu.startYear || ''} onChange={(e) => updateItem('education', edu.id, { startYear: e.target.value })} placeholder="2023" />
                    </Field>
                    <Field label="Status">
                      <label className={styles.checkboxInline}>
                        <input
                          type="checkbox"
                          checked={Boolean(edu.isOngoing)}
                          onChange={(e) => updateItem('education', edu.id, { isOngoing: e.target.checked })}
                        />
                        <span>Currently Studying (Ongoing Degree)</span>
                      </label>
                    </Field>
                    {edu.isOngoing ? (
                      <>
                        <Field label="Current Academic Year">
                          <input value={edu.currentYear || ''} onChange={(e) => updateItem('education', edu.id, { currentYear: e.target.value })} placeholder="3rd Year MBBS" />
                        </Field>
                        <Field label="Expected Graduation Year">
                          <input value={edu.expectedGraduationYear || ''} onChange={(e) => updateItem('education', edu.id, { expectedGraduationYear: e.target.value })} placeholder="2029" />
                        </Field>
                      </>
                    ) : (
                      <Field label="Completion / Graduation Year">
                        <input value={edu.completionYear || ''} onChange={(e) => updateItem('education', edu.id, { completionYear: e.target.value })} placeholder="2026" />
                      </Field>
                    )}
                    <Field label="GPA / Performance (Optional)">
                      <input value={edu.gpa || ''} onChange={(e) => updateItem('education', edu.id, { gpa: e.target.value })} placeholder="e.g., 4.6 / 5.0 or Top 10%" />
                    </Field>
                    <Field label="Honors & Distinctions (Optional)" full>
                      <input value={edu.honors || ''} onChange={(e) => updateItem('education', edu.id, { honors: e.target.value })} placeholder="e.g., Dean's Merit List" />
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('education', { degree: '', university: '', country: '', city: '', startYear: '', expectedGraduationYear: '', completionYear: '', currentYear: '', isOngoing: true, gpa: '', honors: '' })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Medical Education
              </button>
            </div>
          );
        }

        if (sec === 'rotations') {
          const list = resumeData.rotations || [];
          return renderSectionChrome(
            'rotations',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((rot, idx) => (
                <div key={rot.id} className={styles.itemCard}>
                  <ItemHeader
                    title={rot.department || `Rotation #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('rotations', idx, -1)}
                    onMoveDown={() => moveItem('rotations', idx, 1)}
                    onDelete={() => deleteItem('rotations', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Department / Specialty *">
                      <input value={rot.department || ''} onChange={(e) => updateItem('rotations', rot.id, { department: e.target.value })} placeholder="e.g., Cardiology / Internal Medicine" />
                    </Field>
                    <Field label="Hospital / Institution *">
                      <input value={rot.hospital || ''} onChange={(e) => updateItem('rotations', rot.id, { hospital: e.target.value })} placeholder="e.g., SAMU Teaching Hospital" />
                    </Field>
                    <Field label="Location">
                      <input value={rot.location || ''} onChange={(e) => updateItem('rotations', rot.id, { location: e.target.value })} placeholder="City, Country" />
                    </Field>
                    <Field label="Duration">
                      <input value={rot.duration || ''} onChange={(e) => updateItem('rotations', rot.id, { duration: e.target.value })} placeholder="e.g., 4 Weeks" />
                    </Field>
                    <Field label="Start Date">
                      <input value={rot.startDate || ''} onChange={(e) => updateItem('rotations', rot.id, { startDate: e.target.value })} placeholder="e.g., Jun 2025" />
                    </Field>
                    <Field label="End Date">
                      <input value={rot.endDate || ''} onChange={(e) => updateItem('rotations', rot.id, { endDate: e.target.value })} placeholder="e.g., Jul 2025" />
                    </Field>
                    <Field label="Responsibilities & Ward Duties" full>
                      <textarea rows={2} value={rot.responsibilities || ''} onChange={(e) => updateItem('rotations', rot.id, { responsibilities: e.target.value })} placeholder="History taking, bedside examinations, attending morning ward rounds..." />
                    </Field>
                    <Field label="Clinical Exposure" full>
                      <input value={rot.clinicalExposure || ''} onChange={(e) => updateItem('rotations', rot.id, { clinicalExposure: e.target.value })} placeholder="Inpatient telemetry wards, outpatient cardiology clinic, ICU case discussions" />
                    </Field>
                    <Field label="Procedures Observed (Supervised)">
                      <input value={rot.proceduresObserved || ''} onChange={(e) => updateItem('rotations', rot.id, { proceduresObserved: e.target.value })} placeholder="Coronary angiography, echocardiography" />
                    </Field>
                    <Field label="Procedures Assisted / Performed">
                      <input value={rot.proceduresPerformed || ''} onChange={(e) => updateItem('rotations', rot.id, { proceduresPerformed: e.target.value })} placeholder="12-lead ECG acquisition, venipuncture" />
                    </Field>
                    <Field label="Learning Outcomes" full>
                      <input value={rot.learningOutcomes || ''} onChange={(e) => updateItem('rotations', rot.id, { learningOutcomes: e.target.value })} placeholder="Structured ACS differential workup & SOAP documentation" />
                    </Field>
                    <Field label="AI Polished Bullet Points (one per line)" full>
                      <textarea
                        rows={3}
                        value={(rot.bullets || []).join('\n')}
                        onChange={(e) => updateItem('rotations', rot.id, { bullets: e.target.value.split('\n').filter((x) => x.trim() !== '') })}
                        placeholder="Optional: click Convert to Bullet Points below to generate crisp ATS bullets..."
                      />
                    </Field>
                  </div>
                  <div className={styles.rotationAiBar}>
                    <button type="button" disabled={aiBusy} onClick={() => onSectionAiAssist('improve_experience', 'rotations')} className={styles.miniAiBtn}>
                      <Sparkles size={12} /> Improve Description
                    </button>
                    <button type="button" disabled={aiBusy} onClick={() => onSectionAiAssist('enhance_rotations', 'rotations')} className={styles.miniAiBtn}>
                      <Sparkles size={12} /> Convert into Bullet Points
                    </button>
                    <button type="button" disabled={aiBusy} onClick={() => onSectionAiAssist('shorten', 'rotations')} className={styles.miniAiBtn}>
                      Summarize Experience
                    </button>
                    <button type="button" disabled={aiBusy} onClick={() => onSectionAiAssist('medical_terms', 'rotations')} className={styles.miniAiBtn}>
                      Correct Medical Terminology
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('rotations', { department: '', hospital: '', location: '', startDate: '', endDate: '', duration: '', responsibilities: '', clinicalExposure: '', proceduresObserved: '', proceduresPerformed: '', learningOutcomes: '', bullets: [] })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Clinical Rotation / Elective
              </button>
            </div>
          );
        }

        if (sec === 'experience') {
          const list = resumeData.experience || [];
          return renderSectionChrome(
            'experience',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((exp, idx) => (
                <div key={exp.id} className={styles.itemCard}>
                  <ItemHeader
                    title={exp.jobTitle || `Experience #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('experience', idx, -1)}
                    onMoveDown={() => moveItem('experience', idx, 1)}
                    onDelete={() => deleteItem('experience', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Job Title *">
                      <input value={exp.jobTitle || ''} onChange={(e) => updateItem('experience', exp.id, { jobTitle: e.target.value })} placeholder="Medical Intern / Research Assistant" />
                    </Field>
                    <Field label="Organization / Hospital *">
                      <input value={exp.organization || ''} onChange={(e) => updateItem('experience', exp.id, { organization: e.target.value })} placeholder="Hospital or Clinic Name" />
                    </Field>
                    <Field label="Department">
                      <input value={exp.department || ''} onChange={(e) => updateItem('experience', exp.id, { department: e.target.value })} />
                    </Field>
                    <Field label="Location">
                      <input value={exp.location || ''} onChange={(e) => updateItem('experience', exp.id, { location: e.target.value })} />
                    </Field>
                    <Field label="Employment Type">
                      <input value={exp.employmentType || ''} onChange={(e) => updateItem('experience', exp.id, { employmentType: e.target.value })} placeholder="Full-time / Part-time / Externship" />
                    </Field>
                    <Field label="Current Role">
                      <label className={styles.checkboxInline}>
                        <input type="checkbox" checked={Boolean(exp.isCurrent)} onChange={(e) => updateItem('experience', exp.id, { isCurrent: e.target.checked })} />
                        <span>Currently working here</span>
                      </label>
                    </Field>
                    <Field label="Start Date">
                      <input value={exp.startDate || ''} onChange={(e) => updateItem('experience', exp.id, { startDate: e.target.value })} placeholder="Jan 2025" />
                    </Field>
                    {!exp.isCurrent && (
                      <Field label="End Date">
                        <input value={exp.endDate || ''} onChange={(e) => updateItem('experience', exp.id, { endDate: e.target.value })} placeholder="Dec 2025" />
                      </Field>
                    )}
                    <Field label="Responsibilities" full>
                      <textarea rows={2} value={exp.responsibilities || ''} onChange={(e) => updateItem('experience', exp.id, { responsibilities: e.target.value })} />
                    </Field>
                    <Field label="Achievements" full>
                      <input value={exp.achievements || ''} onChange={(e) => updateItem('experience', exp.id, { achievements: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              <div className={styles.sectionFooterRow}>
                <button
                  type="button"
                  onClick={() => addItem('experience', { jobTitle: '', organization: '', department: '', location: '', employmentType: '', startDate: '', endDate: '', isCurrent: false, responsibilities: '', achievements: '', bullets: [] })}
                  className={styles.addBtn}
                >
                  <Plus size={15} /> Add Work Experience
                </button>
                {list.length > 0 && (
                  <button type="button" disabled={aiBusy} onClick={() => onSectionAiAssist('improve_experience', 'experience')} className={styles.aiInlineBtn}>
                    <Sparkles size={14} /> Improve with AI
                  </button>
                )}
              </div>
            </div>
          );
        }

        if (sec === 'research') {
          const list = resumeData.research || [];
          return renderSectionChrome(
            'research',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((pub, idx) => (
                <div key={pub.id} className={styles.itemCard}>
                  <ItemHeader
                    title={pub.title || `Publication #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('research', idx, -1)}
                    onMoveDown={() => moveItem('research', idx, 1)}
                    onDelete={() => deleteItem('research', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Research / Article Title *" full>
                      <input value={pub.title || ''} onChange={(e) => updateItem('research', pub.id, { title: e.target.value })} placeholder="Full study or abstract title" />
                    </Field>
                    <Field label="Publication Status *">
                      <select value={pub.status || 'Research in Progress'} onChange={(e) => updateItem('research', pub.id, { status: e.target.value })}>
                        {PUBLICATION_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </Field>
                    <Field label="Your Research Role">
                      <input value={pub.role || ''} onChange={(e) => updateItem('research', pub.id, { role: e.target.value })} placeholder="First Author / Co-Investigator" />
                    </Field>
                    <Field label="Authors" full>
                      <input value={pub.authors || ''} onChange={(e) => updateItem('research', pub.id, { authors: e.target.value })} placeholder="Ahmad S, et al." />
                    </Field>
                    <Field label="Journal / Conference Name">
                      <input value={pub.journal || ''} onChange={(e) => updateItem('research', pub.id, { journal: e.target.value })} />
                    </Field>
                    <Field label="Publication / Presentation Date">
                      <input value={pub.publicationDate || ''} onChange={(e) => updateItem('research', pub.id, { publicationDate: e.target.value })} placeholder="2026" />
                    </Field>
                    <Field label="DOI">
                      <input value={pub.doi || ''} onChange={(e) => updateItem('research', pub.id, { doi: e.target.value })} placeholder="10.xxxx/..." />
                    </Field>
                    <Field label="PMID (Optional)">
                      <input value={pub.pmid || ''} onChange={(e) => updateItem('research', pub.id, { pmid: e.target.value })} />
                    </Field>
                    <Field label="Publication Link" full>
                      <input type="url" value={pub.link || ''} onChange={(e) => updateItem('research', pub.id, { link: e.target.value })} />
                    </Field>
                    <Field label="Abstract / Short Description" full>
                      <textarea rows={2} value={pub.description || ''} onChange={(e) => updateItem('research', pub.id, { description: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('research', { title: '', authors: '', journal: '', publicationDate: '', status: 'Research in Progress', doi: '', pmid: '', link: '', role: '', description: '' })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Research / Publication
              </button>
            </div>
          );
        }

        if (sec === 'certifications') {
          const list = resumeData.certifications || [];
          return renderSectionChrome(
            'certifications',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((c, idx) => (
                <div key={c.id} className={styles.itemCard}>
                  <ItemHeader
                    title={c.name || `Certification #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('certifications', idx, -1)}
                    onMoveDown={() => moveItem('certifications', idx, 1)}
                    onDelete={() => deleteItem('certifications', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Certification / Course Name *">
                      <input value={c.name || ''} onChange={(e) => updateItem('certifications', c.id, { name: e.target.value })} placeholder="BLS / ACLS / CPR / ECG Course" />
                    </Field>
                    <Field label="Issuing Organization *">
                      <input value={c.issuer || ''} onChange={(e) => updateItem('certifications', c.id, { issuer: e.target.value })} placeholder="American Heart Association / SAMU" />
                    </Field>
                    <Field label="Issue Date">
                      <input value={c.issueDate || ''} onChange={(e) => updateItem('certifications', c.id, { issueDate: e.target.value })} placeholder="Jan 2026" />
                    </Field>
                    <Field label="Expiry Date (Optional)">
                      <input value={c.expiryDate || ''} onChange={(e) => updateItem('certifications', c.id, { expiryDate: e.target.value })} />
                    </Field>
                    <Field label="Certificate ID (Optional)">
                      <input value={c.certificateId || ''} onChange={(e) => updateItem('certifications', c.id, { certificateId: e.target.value })} />
                    </Field>
                    <Field label="Verification Link (Optional)">
                      <input type="url" value={c.verificationLink || ''} onChange={(e) => updateItem('certifications', c.id, { verificationLink: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('certifications', { name: '', issuer: '', issueDate: '', expiryDate: '', certificateId: '', verificationLink: '', isVerified: false })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Certification / Course
              </button>
            </div>
          );
        }

        if (sec === 'exams') {
          const list = resumeData.exams || [];
          return renderSectionChrome(
            'exams',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((ex, idx) => (
                <div key={ex.id} className={styles.itemCard}>
                  <ItemHeader
                    title={ex.examName || `Examination #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('exams', idx, -1)}
                    onMoveDown={() => moveItem('exams', idx, 1)}
                    onDelete={() => deleteItem('exams', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Examination Name *">
                      <input value={ex.examName || ''} onChange={(e) => updateItem('exams', ex.id, { examName: e.target.value })} placeholder="USMLE Step 1 / PLAB 1 / NEET PG / FMGE" />
                    </Field>
                    <Field label="Status *">
                      <select value={ex.status || 'Planned'} onChange={(e) => updateItem('exams', ex.id, { status: e.target.value })}>
                        {EXAM_STATUS_OPTIONS.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                    </Field>
                    <Field label="Score / Result (if completed)">
                      <input value={ex.scoreOrResult || ''} onChange={(e) => updateItem('exams', ex.id, { scoreOrResult: e.target.value })} placeholder="Pass / 252 (leave blank if planned)" />
                    </Field>
                    <Field label="Exam Date / Expected Window">
                      <input value={ex.date || ''} onChange={(e) => updateItem('exams', ex.id, { date: e.target.value })} placeholder="e.g., Expected Q3 2026" />
                    </Field>
                    <Field label="Notes" full>
                      <input value={ex.notes || ''} onChange={(e) => updateItem('exams', ex.id, { notes: e.target.value })} placeholder="e.g., First-attempt pass / ECFMG pathway" />
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('exams', { examName: '', status: 'Planned', scoreOrResult: '', date: '', notes: '' })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Medical Exam / USMLE Progress
              </button>
            </div>
          );
        }

        if (sec === 'licenses') {
          const list = resumeData.licenses || [];
          return renderSectionChrome(
            'licenses',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((lic, idx) => (
                <div key={lic.id} className={styles.itemCard}>
                  <ItemHeader
                    title={lic.title || `License #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('licenses', idx, -1)}
                    onMoveDown={() => moveItem('licenses', idx, 1)}
                    onDelete={() => deleteItem('licenses', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="License / Registration Title *">
                      <input value={lic.title || ''} onChange={(e) => updateItem('licenses', lic.id, { title: e.target.value })} placeholder="Provisional Medical Registration / GMC" />
                    </Field>
                    <Field label="Licensing Authority">
                      <input value={lic.authority || ''} onChange={(e) => updateItem('licenses', lic.id, { authority: e.target.value })} placeholder="NMC / GMC / State Medical Council" />
                    </Field>
                    <Field label="Registration / License Number">
                      <input value={lic.licenseNumber || ''} onChange={(e) => updateItem('licenses', lic.id, { licenseNumber: e.target.value })} />
                    </Field>
                    <Field label="Jurisdiction / Country">
                      <input value={lic.jurisdiction || ''} onChange={(e) => updateItem('licenses', lic.id, { jurisdiction: e.target.value })} />
                    </Field>
                    <Field label="Status">
                      <input value={lic.status || 'Active'} onChange={(e) => updateItem('licenses', lic.id, { status: e.target.value })} />
                    </Field>
                    <Field label="Issue Date">
                      <input value={lic.issueDate || ''} onChange={(e) => updateItem('licenses', lic.id, { issueDate: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('licenses', { title: '', authority: '', licenseNumber: '', jurisdiction: '', status: 'Active', issueDate: '', expiryDate: '' })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add License / Registration
              </button>
            </div>
          );
        }

        if (sec === 'teaching') {
          const list = resumeData.teaching || [];
          return renderSectionChrome(
            'teaching',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((t, idx) => (
                <div key={t.id} className={styles.itemCard}>
                  <ItemHeader
                    title={t.role || `Teaching Role #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('teaching', idx, -1)}
                    onMoveDown={() => moveItem('teaching', idx, 1)}
                    onDelete={() => deleteItem('teaching', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Teaching Role *">
                      <input value={t.role || ''} onChange={(e) => updateItem('teaching', t.id, { role: e.target.value })} placeholder="Peer Anatomy Tutor / OSCE Instructor" />
                    </Field>
                    <Field label="Institution">
                      <input value={t.institution || ''} onChange={(e) => updateItem('teaching', t.id, { institution: e.target.value })} />
                    </Field>
                    <Field label="Course / Subject">
                      <input value={t.courseOrTopic || ''} onChange={(e) => updateItem('teaching', t.id, { courseOrTopic: e.target.value })} placeholder="Pharmacology & Clinical Examination" />
                    </Field>
                    <Field label="Dates">
                      <input value={[t.startDate, t.endDate].filter(Boolean).join(' - ')} onChange={(e) => updateItem('teaching', t.id, { startDate: e.target.value, endDate: '' })} placeholder="2024 – Present" />
                    </Field>
                    <Field label="Responsibilities & Impact" full>
                      <textarea rows={2} value={t.description || ''} onChange={(e) => updateItem('teaching', t.id, { description: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('teaching', { role: '', institution: '', courseOrTopic: '', startDate: '', endDate: '', description: '' })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Teaching Experience
              </button>
            </div>
          );
        }

        if (sec === 'skills') {
          const list = resumeData.skills || [];
          return renderSectionChrome(
            'skills',
            list.length,
            <div className={styles.sectionStackInner}>
              <div className={styles.skillAddRow}>
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }}
                  placeholder="e.g., History taking, ECG interpretation, BLS..."
                  className={styles.skillInput}
                />
                <select value={skillCategory} onChange={(e) => setSkillCategory(e.target.value)} className={styles.skillSelect}>
                  {SKILL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select value={skillProficiency} onChange={(e) => setSkillProficiency(e.target.value)} className={styles.skillSelect}>
                  <option value="">No level label</option>
                  {SKILL_PROFICIENCY_LEVELS.filter(Boolean).map((lvl) => <option key={lvl} value={lvl}>{lvl}</option>)}
                </select>
                <button type="button" onClick={addSkill} className={styles.addSkillBtn}>
                  <Plus size={15} /> Add
                </button>
              </div>
              <div className={styles.skillChipsWrap}>
                {list.map((sk, idx) => (
                  <div key={sk.id} className={styles.skillChip}>
                    <span>{sk.name}{sk.proficiency ? ` (${sk.proficiency})` : ''}</span>
                    <button type="button" onClick={() => deleteItem('skills', idx)} className={styles.skillRemoveBtn} aria-label={`Remove ${sk.name}`}>
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          );
        }

        if (sec === 'languages') {
          const list = resumeData.languages || [];
          return renderSectionChrome(
            'languages',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((lng, idx) => (
                <div key={lng.id} className={styles.itemCard}>
                  <ItemHeader
                    title={lng.language || `Language #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('languages', idx, -1)}
                    onMoveDown={() => moveItem('languages', idx, 1)}
                    onDelete={() => deleteItem('languages', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Language *">
                      <input value={lng.language || ''} onChange={(e) => updateItem('languages', lng.id, { language: e.target.value })} placeholder="English / Hindi / Russian / Uzbek" />
                    </Field>
                    <Field label="Speaking Proficiency">
                      <select value={lng.speaking || ''} onChange={(e) => updateItem('languages', lng.id, { speaking: e.target.value })}>
                        <option value="">Select</option>
                        {LANGUAGE_PROFICIENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </Field>
                    <Field label="Reading Proficiency">
                      <select value={lng.reading || ''} onChange={(e) => updateItem('languages', lng.id, { reading: e.target.value })}>
                        <option value="">Select</option>
                        {LANGUAGE_PROFICIENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </Field>
                    <Field label="Writing Proficiency">
                      <select value={lng.writing || ''} onChange={(e) => updateItem('languages', lng.id, { writing: e.target.value })}>
                        <option value="">Select</option>
                        {LANGUAGE_PROFICIENCY_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                      </select>
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('languages', { language: '', speaking: '', reading: '', writing: '' })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Language
              </button>
            </div>
          );
        }

        if (sec === 'awards') {
          const list = resumeData.awards || [];
          return renderSectionChrome(
            'awards',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((aw, idx) => (
                <div key={aw.id} className={styles.itemCard}>
                  <ItemHeader
                    title={aw.title || `Award #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('awards', idx, -1)}
                    onMoveDown={() => moveItem('awards', idx, 1)}
                    onDelete={() => deleteItem('awards', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Award Title *">
                      <input value={aw.title || ''} onChange={(e) => updateItem('awards', aw.id, { title: e.target.value })} />
                    </Field>
                    <Field label="Issuing Organization">
                      <input value={aw.issuer || ''} onChange={(e) => updateItem('awards', aw.id, { issuer: e.target.value })} />
                    </Field>
                    <Field label="Date">
                      <input value={aw.date || ''} onChange={(e) => updateItem('awards', aw.id, { date: e.target.value })} />
                    </Field>
                    <Field label="Description" full>
                      <input value={aw.description || ''} onChange={(e) => updateItem('awards', aw.id, { description: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('awards', { title: '', issuer: '', date: '', description: '' })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Award / Achievement
              </button>
            </div>
          );
        }

        if (sec === 'memberships') {
          const list = resumeData.memberships || [];
          return renderSectionChrome(
            'memberships',
            list.length,
            <div className={styles.sectionStackInner}>
              {list.map((mem, idx) => (
                <div key={mem.id} className={styles.itemCard}>
                  <ItemHeader
                    title={mem.organization || `Membership / Volunteering #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('memberships', idx, -1)}
                    onMoveDown={() => moveItem('memberships', idx, 1)}
                    onDelete={() => deleteItem('memberships', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Organization / Medical Association *">
                      <input value={mem.organization || ''} onChange={(e) => updateItem('memberships', mem.id, { organization: e.target.value })} />
                    </Field>
                    <Field label="Role / Leadership Position">
                      <input value={mem.role || ''} onChange={(e) => updateItem('memberships', mem.id, { role: e.target.value })} placeholder="Member / Volunteer / Coordinator" />
                    </Field>
                    <Field label="Start Date">
                      <input value={mem.startDate || ''} onChange={(e) => updateItem('memberships', mem.id, { startDate: e.target.value })} />
                    </Field>
                    <Field label="End Date">
                      <input value={mem.endDate || ''} onChange={(e) => updateItem('memberships', mem.id, { endDate: e.target.value })} />
                    </Field>
                    <Field label="Activities / Contribution" full>
                      <input value={mem.description || ''} onChange={(e) => updateItem('memberships', mem.id, { description: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addItem('memberships', { organization: '', role: '', category: 'Volunteering & Membership', startDate: '', endDate: '', description: '' })}
                className={styles.addBtn}
              >
                <Plus size={15} /> Add Membership / Volunteering
              </button>
            </div>
          );
        }

        if (sec === 'references') {
          const list = resumeData.references || [];
          return renderSectionChrome(
            'references',
            resumeData.referencesAvailableOnRequest ? 'On Request' : list.length,
            <div className={styles.sectionStackInner}>
              <div className={styles.refPrivacyRow}>
                <label className={styles.checkboxInline}>
                  <input
                    type="checkbox"
                    checked={Boolean(resumeData.showReferences)}
                    onChange={(e) => onChange((prev) => ({ ...prev, showReferences: e.target.checked }))}
                  />
                  <span>Show References Section in CV</span>
                </label>
                <label className={styles.checkboxInline}>
                  <input
                    type="checkbox"
                    checked={Boolean(resumeData.referencesAvailableOnRequest)}
                    onChange={(e) => onChange((prev) => ({ ...prev, referencesAvailableOnRequest: e.target.checked }))}
                  />
                  <span>Display &quot;References available upon request&quot;</span>
                </label>
              </div>
              {!resumeData.referencesAvailableOnRequest && list.map((ref, idx) => (
                <div key={ref.id} className={styles.itemCard}>
                  <ItemHeader
                    title={ref.name || `Reference #${idx + 1}`}
                    idx={idx}
                    total={list.length}
                    onMoveUp={() => moveItem('references', idx, -1)}
                    onMoveDown={() => moveItem('references', idx, 1)}
                    onDelete={() => deleteItem('references', idx)}
                  />
                  <div className={styles.formGrid2}>
                    <Field label="Referee Name *">
                      <input value={ref.name || ''} onChange={(e) => updateItem('references', ref.id, { name: e.target.value })} />
                    </Field>
                    <Field label="Designation / Title">
                      <input value={ref.designation || ''} onChange={(e) => updateItem('references', ref.id, { designation: e.target.value })} />
                    </Field>
                    <Field label="Institution / Hospital">
                      <input value={ref.institution || ''} onChange={(e) => updateItem('references', ref.id, { institution: e.target.value })} />
                    </Field>
                    <Field label="Professional Email">
                      <input type="email" value={ref.email || ''} onChange={(e) => updateItem('references', ref.id, { email: e.target.value })} />
                    </Field>
                    <Field label="Contact Number (Optional)">
                      <input type="tel" value={ref.phone || ''} onChange={(e) => updateItem('references', ref.id, { phone: e.target.value })} />
                    </Field>
                  </div>
                </div>
              ))}
              {!resumeData.referencesAvailableOnRequest && (
                <button
                  type="button"
                  onClick={() => addItem('references', { name: '', designation: '', institution: '', email: '', phone: '' })}
                  className={styles.addBtn}
                >
                  <Plus size={15} /> Add Referee
                </button>
              )}
            </div>
          );
        }

        return null;
      })}
    </div>
  );
}
