import { DEFAULT_SECTION_ORDER, normalizeResumeData, toTitleCaseName, getThemeById } from '../../data/resumeSchema';
import { TYPOGRAPHY_FONTS } from '../../data/resumeStudioCatalog';
import styles from './ResumeDocumentPreview.module.css';

function formatEduPeriod(e) {
  if (e.isOngoing) {
    const start = e.startYear || '';
    const exp = e.expectedGraduationYear ? `Expected ${e.expectedGraduationYear}` : 'Ongoing';
    return [start && `${start} – ${exp}`, e.currentYear].filter(Boolean).join(' · ') || exp;
  }
  if (e.startYear && e.completionYear) return `${e.startYear} – ${e.completionYear}`;
  return e.completionYear || e.startYear || '';
}

function formatRange(start, end, isCurrent) {
  if (!start && !end && !isCurrent) return '';
  if (start && (end || isCurrent)) return `${start} – ${isCurrent ? 'Present' : end}`;
  return start || end || '';
}

const SIDEBAR_SECTIONS = new Set(['skills', 'languages', 'certifications', 'licenses', 'exams', 'memberships']);

export default function ResumeDocumentPreview({
  title,
  templateId = 'modern-teal',
  resumeData,
  forPrint = false,
  readOnly = false,
  zoomPercent = 100,
  previewViewport = 'desktop',
}) {
  const data = normalizeResumeData(resumeData);
  const p = data.personal || {};
  const theme = getThemeById(templateId);
  const cfg = data.designConfig || {};
  const atsMode = Boolean(cfg.atsMode);

  const colors = atsMode
    ? { primary: '#0A3154', secondary: '#0F172A', accent: '#0A3154', text: '#111827', heading: '#000000', background: '#FFFFFF', divider: '#0A3154' }
    : { ...theme.colors, ...(cfg.colors || {}) };

  const typo = cfg.typography || {};
  const layout = cfg.layout || {};
  const paperSize = cfg.page?.paperSize === 'LETTER' ? 'LETTER' : 'A4';
  const hiddenSet = new Set(Array.isArray(cfg.hiddenSections) ? cfg.hiddenSections : []);

  const headingFontStack = TYPOGRAPHY_FONTS.find((f) => f.id === (typo.headingFont || theme.headingFont))?.cssStack || 'inherit';
  const bodyFontStack = TYPOGRAPHY_FONTS.find((f) => f.id === (typo.bodyFont || theme.bodyFont))?.cssStack || 'inherit';

  const isTwoCol = !atsMode && (layout.columnLayout === 'two-column');
  const sidebarPos = layout.sidebarPosition === 'right' ? 'right' : 'left';
  const headerAlign = atsMode ? 'left' : (layout.headerAlign || theme.headerAlign || 'left');
  const headingStyle = atsMode ? 'uppercase-underline' : (theme.headingStyle || 'uppercase-underline');
  const bgTreatment = atsMode ? 'clean' : (theme.bgTreatment || 'clean');
  const bulletStyle = layout.bulletStyle || 'disc';

  const order = (Array.isArray(data.sectionOrder) ? data.sectionOrder : DEFAULT_SECTION_ORDER)
    .filter((sec) => !hiddenSet.has(sec));

  const displayName = toTitleCaseName(p.fullName) || title || 'Your Full Name';
  const showEditPlaceholders = !forPrint && !readOnly;
  const missingClinExp = (data.rotations?.length || 0) + (data.experience?.length || 0) === 0;
  const missingSkills = (data.skills?.length || 0) === 0;
  const missingCerts = (data.certifications?.length || 0) === 0;

  const hasAnyContent =
    Boolean(p.fullName || p.professionalTitle || p.email || data.summary) ||
    order.some((k) => Array.isArray(data[k]) && data[k].length > 0);

  const inlineThemeVars = {
    '--cv-primary': colors.primary,
    '--cv-secondary': colors.secondary,
    '--cv-accent': colors.accent,
    '--cv-title': colors.heading,
    '--cv-text': colors.text,
    '--cv-bg': colors.background,
    '--cv-border': colors.divider,
    '--cv-heading-font': atsMode ? "'Calibri', 'Segoe UI', Arial, sans-serif" : headingFontStack,
    '--cv-body-font': atsMode ? "'Calibri', 'Segoe UI', Arial, sans-serif" : bodyFontStack,
    '--cv-font-size': `${Number(typo.fontSize) || theme.fontSize || 10.5}pt`,
    '--cv-line-height': Number(typo.lineHeight) || theme.lineHeight || 1.45,
    '--cv-text-align': typo.textAlign === 'justify' ? 'justify' : 'left',
  };

  const marginCls = layout.margins === 'wide' ? styles.padWide : layout.margins === 'compact' ? styles.padCompact : '';
  const spacingCls = layout.sectionSpacing === 'relaxed' ? styles.spaceRelaxed : layout.sectionSpacing === 'compact' ? styles.spaceCompact : '';
  const headingCls =
    headingStyle === 'left-accent-bar'
      ? styles.headLeftBar
      : headingStyle === 'pill-header'
        ? styles.headPill
        : headingStyle === 'shaded-band'
          ? styles.headShaded
          : headingStyle === 'centered-serif'
            ? styles.headCentered
            : headingStyle === 'clean-minimal'
              ? styles.headMinimal
              : styles.headUnderline;
  const bulletCls = bulletStyle === 'dash' ? styles.bulletDash : bulletStyle === 'square' ? styles.bulletSquare : '';
  const headerBannerCls =
    bgTreatment === 'dark-header'
      ? styles.headerDark
      : bgTreatment === 'gradient-header'
        ? styles.headerGradient
        : bgTreatment === 'header-tint'
          ? styles.headerTint
          : '';

  const renderSectionBlock = (sec) => {
    if (sec === 'summary' && data.summary) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Professional Summary</h2>
          <p className={styles.docParagraph}>{data.summary}</p>
        </section>
      );
    }

    if (sec === 'education' && data.education.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Medical Education</h2>
          {data.education.map((e) => (
            <div key={e.id} className={styles.docEntry}>
              <div className={styles.entryTopRow}>
                <strong className={styles.entryPrimary}>{e.degree || 'Medical Degree'}</strong>
                <span className={styles.entryDate}>{formatEduPeriod(e)}</span>
              </div>
              <div className={styles.entrySub}>
                {[e.university, [e.city, e.country].filter(Boolean).join(', ')].filter(Boolean).join(' — ')}
              </div>
              {e.gpa && <div className={styles.entryDetail}>Academic Performance / GPA: {e.gpa}</div>}
              {e.honors && <div className={styles.entryDetail}>Honors & Distinctions: {e.honors}</div>}
            </div>
          ))}
        </section>
      );
    }

    if (sec === 'rotations' && data.rotations.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Clinical Rotations &amp; Electives</h2>
          {data.rotations.map((r) => {
            const period = [formatRange(r.startDate, r.endDate, false), r.duration].filter(Boolean).join(' • ');
            return (
              <div key={r.id} className={styles.docEntry}>
                <div className={styles.entryTopRow}>
                  <strong className={styles.entryPrimary}>{r.department || 'Clinical Rotation'}</strong>
                  <span className={styles.entryDate}>{period}</span>
                </div>
                <div className={styles.entrySub}>{[r.hospital, r.location].filter(Boolean).join(' — ')}</div>
                {Array.isArray(r.bullets) && r.bullets.length > 0 ? (
                  <ul className={`${styles.docBulletList} ${bulletCls}`}>
                    {r.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
                  </ul>
                ) : (
                  <ul className={`${styles.docBulletList} ${bulletCls}`}>
                    {r.responsibilities && <li>{r.responsibilities}</li>}
                    {r.clinicalExposure && <li><strong>Clinical Exposure:</strong> {r.clinicalExposure}</li>}
                    {r.proceduresObserved && <li><strong>Procedures Observed:</strong> {r.proceduresObserved}</li>}
                    {r.proceduresPerformed && <li><strong>Procedures Assisted / Performed:</strong> {r.proceduresPerformed}</li>}
                    {r.learningOutcomes && <li><strong>Learning Outcomes:</strong> {r.learningOutcomes}</li>}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      );
    }

    if (sec === 'experience' && data.experience.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Clinical &amp; Work Experience</h2>
          {data.experience.map((x) => {
            const period = [formatRange(x.startDate, x.endDate, x.isCurrent), x.employmentType].filter(Boolean).join(' • ');
            return (
              <div key={x.id} className={styles.docEntry}>
                <div className={styles.entryTopRow}>
                  <strong className={styles.entryPrimary}>{x.jobTitle || 'Role'}</strong>
                  <span className={styles.entryDate}>{period}</span>
                </div>
                <div className={styles.entrySub}>{[x.organization, x.department, x.location].filter(Boolean).join(' — ')}</div>
                {Array.isArray(x.bullets) && x.bullets.length > 0 ? (
                  <ul className={`${styles.docBulletList} ${bulletCls}`}>
                    {x.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
                  </ul>
                ) : (
                  <ul className={`${styles.docBulletList} ${bulletCls}`}>
                    {x.responsibilities && <li>{x.responsibilities}</li>}
                    {x.achievements && <li><strong>Key Achievements:</strong> {x.achievements}</li>}
                  </ul>
                )}
              </div>
            );
          })}
        </section>
      );
    }

    if (sec === 'research' && data.research.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Research &amp; Publications</h2>
          {data.research.map((pub) => (
            <div key={pub.id} className={styles.docEntry}>
              <div className={styles.pubHeader}>
                {pub.status && <span className={styles.pubStatusTag}>[{pub.status}]</span>}{' '}
                <strong className={styles.entryPrimary}>{pub.title || 'Research Project'}</strong>
              </div>
              {pub.authors && <div className={styles.entryDetail}>Authors: {pub.authors}</div>}
              <div className={styles.entrySub}>
                {[pub.journal, pub.publicationDate, pub.role ? `Role: ${pub.role}` : '', pub.doi ? `DOI: ${pub.doi}` : '', pub.pmid ? `PMID: ${pub.pmid}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {pub.description && <p className={styles.docParagraph}>{pub.description}</p>}
            </div>
          ))}
        </section>
      );
    }

    if (sec === 'exams' && (data.exams || []).length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Medical Examinations &amp; Progress</h2>
          <ul className={`${styles.docBulletList} ${bulletCls}`}>
            {data.exams.map((ex) => (
              <li key={ex.id}>
                <strong>[{ex.status || 'Planned'}] {ex.examName || 'Examination'}</strong>
                {[ex.scoreOrResult, ex.date, ex.notes].filter(Boolean).length > 0
                  ? ` — ${[ex.scoreOrResult, ex.date, ex.notes].filter(Boolean).join(' · ')}`
                  : ''}
              </li>
            ))}
          </ul>
        </section>
      );
    }

    if (sec === 'certifications' && data.certifications.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Certifications &amp; Courses</h2>
          <ul className={`${styles.docBulletList} ${bulletCls}`}>
            {data.certifications.map((c) => {
              const meta = [c.issuer, c.issueDate ? `Issued: ${c.issueDate}` : '', c.expiryDate ? `Expires: ${c.expiryDate}` : '', c.certificateId ? `ID: ${c.certificateId}` : ''].filter(Boolean).join(' · ');
              return (
                <li key={c.id}>
                  <strong>{c.name || 'Certification'}</strong>
                  {c.isVerified ? ' (Verified)' : ''}
                  {meta ? ` — ${meta}` : ''}
                </li>
              );
            })}
          </ul>
        </section>
      );
    }

    if (sec === 'licenses' && (data.licenses || []).length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Licenses &amp; Registrations</h2>
          <ul className={`${styles.docBulletList} ${bulletCls}`}>
            {data.licenses.map((lic) => (
              <li key={lic.id}>
                <strong>{lic.title || 'Medical License'}</strong>
                {[lic.authority, lic.jurisdiction, lic.status, lic.licenseNumber ? `No: ${lic.licenseNumber}` : '', lic.issueDate].filter(Boolean).length > 0
                  ? ` — ${[lic.authority, lic.jurisdiction, lic.status, lic.licenseNumber ? `No: ${lic.licenseNumber}` : '', lic.issueDate].filter(Boolean).join(' · ')}`
                  : ''}
              </li>
            ))}
          </ul>
        </section>
      );
    }

    if (sec === 'teaching' && (data.teaching || []).length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Teaching Experience</h2>
          <ul className={`${styles.docBulletList} ${bulletCls}`}>
            {data.teaching.map((t) => {
              const head = [t.role, t.institution, t.courseOrTopic, formatRange(t.startDate, t.endDate, false)].filter(Boolean).join(' — ');
              return (
                <li key={t.id}>
                  <strong>{head}</strong>
                  {t.description ? `: ${t.description}` : ''}
                </li>
              );
            })}
          </ul>
        </section>
      );
    }

    if (sec === 'skills' && data.skills.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Clinical &amp; Technical Skills</h2>
          <p className={styles.docParagraph}>
            {data.skills.map((s) => (s.proficiency ? `${s.name} (${s.proficiency})` : s.name)).join('  •  ')}
          </p>
        </section>
      );
    }

    if (sec === 'languages' && data.languages.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Languages</h2>
          <ul className={`${styles.docBulletList} ${bulletCls}`}>
            {data.languages.map((l) => {
              const lvls = [l.speaking && `Speaking: ${l.speaking}`, l.reading && `Reading: ${l.reading}`, l.writing && `Writing: ${l.writing}`].filter(Boolean).join(', ');
              return <li key={l.id}><strong>{l.language}</strong>{lvls ? ` — ${lvls}` : ''}</li>;
            })}
          </ul>
        </section>
      );
    }

    if (sec === 'awards' && data.awards.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Awards &amp; Achievements</h2>
          <ul className={`${styles.docBulletList} ${bulletCls}`}>
            {data.awards.map((a) => {
              const head = [a.title, a.issuer, a.date].filter(Boolean).join(' — ');
              return <li key={a.id}><strong>{head}</strong>{a.description ? `: ${a.description}` : ''}</li>;
            })}
          </ul>
        </section>
      );
    }

    if (sec === 'memberships' && data.memberships.length > 0) {
      return (
        <section key={sec} className={styles.docSection}>
          <h2 className={`${styles.docSectionTitle} ${headingCls}`}>Memberships &amp; Volunteering</h2>
          <ul className={`${styles.docBulletList} ${bulletCls}`}>
            {data.memberships.map((m) => {
              const period = formatRange(m.startDate, m.endDate, false);
              const head = [m.role, m.organization, period].filter(Boolean).join(' — ');
              return <li key={m.id}><strong>{head}</strong>{m.description ? `: ${m.description}` : ''}</li>;
            })}
          </ul>
        </section>
      );
    }

    if (sec === 'references' && data.showReferences) {
      if (data.referencesAvailableOnRequest) {
        return (
          <section key={sec} className={styles.docSection}>
            <h2 className={`${styles.docSectionTitle} ${headingCls}`}>References</h2>
            <p className={styles.docParagraphMuted}>References available upon request.</p>
          </section>
        );
      }
      if (data.references.length > 0) {
        return (
          <section key={sec} className={styles.docSection}>
            <h2 className={`${styles.docSectionTitle} ${headingCls}`}>References</h2>
            <ul className={`${styles.docBulletList} ${bulletCls}`}>
              {data.references.map((r) => (
                <li key={r.id}>
                  <strong>{r.name}</strong>
                  {[r.designation, r.institution, r.email, r.phone].filter(Boolean).length > 0
                    ? ` — ${[r.designation, r.institution, r.email, r.phone].filter(Boolean).join(' · ')}`
                    : ''}
                </li>
              ))}
            </ul>
          </section>
        );
      }
    }

    return null;
  };

  const mainOrder = isTwoCol ? order.filter((s) => !SIDEBAR_SECTIONS.has(s)) : order;
  const sideOrder = isTwoCol ? order.filter((s) => SIDEBAR_SECTIONS.has(s)) : [];

  const scaleFactor = forPrint ? 1 : Math.min(1.15, Math.max(0.6, (Number(zoomPercent) || 100) / 100));

  return (
    <div
      className={`${styles.paperWrap} ${forPrint ? styles.forPrint : ''} ${previewViewport === 'mobile' ? styles.mobilePreviewFrame : ''}`}
    >
      <article
        className={`${styles.a4Sheet} ${marginCls} ${spacingCls} ${paperSize === 'LETTER' ? styles.paperLetter : ''}`}
        style={{
          ...inlineThemeVars,
          ...(scaleFactor !== 1 ? { transform: `scale(${scaleFactor})`, transformOrigin: 'top center', marginBottom: `${Math.round((scaleFactor - 1) * 1120)}px` } : {}),
        }}
        id="samu-resume-a4-sheet"
      >
        <header
          className={`${styles.docHeader} ${headerBannerCls} ${headerAlign === 'center' ? styles.headerCenter : ''}`}
        >
          <div className={styles.docHeaderText}>
            <h1 className={styles.docName}>{displayName}</h1>
            {p.professionalTitle && <div className={styles.docRole}>{p.professionalTitle}</div>}
            <div className={styles.docContactLine}>
              {[
                p.email,
                p.phone,
                p.location,
                p.nationality ? `Nationality: ${p.nationality}` : '',
              ]
                .filter(Boolean)
                .map((item, idx) => (
                  <span key={idx} className={styles.contactToken}>
                    {idx > 0 ? ' • ' : ''}
                    {item}
                  </span>
                ))}
            </div>
            {(p.linkedin || p.portfolio || p.orcid) && (
              <div className={styles.docLinksLine}>
                {[
                  p.linkedin ? `LinkedIn: ${p.linkedin}` : '',
                  p.portfolio ? `Portfolio: ${p.portfolio}` : '',
                  p.orcid ? `ORCID: ${p.orcid}` : '',
                ]
                  .filter(Boolean)
                  .join('  |  ')}
              </div>
            )}
          </div>

          {!atsMode && p.showPhoto && p.photoUrl && (
            <div className={styles.docPhotoWrap}>
              <img src={p.photoUrl} alt={displayName} className={styles.docPhoto} />
            </div>
          )}
        </header>

        {!hasAnyContent && (
          <div className={styles.emptyPreviewNotice}>
            Start typing in the editor or describe your background to the ✨ AI Resume Copilot in English, Hindi, Hinglish, Urdu, or Russian — your formatted {paperSize} medical CV will appear live here.
          </div>
        )}

        {isTwoCol ? (
          <div className={`${styles.twoColBody} ${sidebarPos === 'right' ? styles.twoColRight : ''}`}>
            <aside className={`${styles.sidebarCol} ${bgTreatment === 'sidebar-navy' ? styles.sidebarNavy : styles.sidebarTint}`}>
              {sideOrder.map(renderSectionBlock)}
            </aside>
            <div className={styles.mainCol}>
              {mainOrder.map(renderSectionBlock)}
            </div>
          </div>
        ) : (
          <div>{order.map(renderSectionBlock)}</div>
        )}

        {showEditPlaceholders && (missingClinExp || missingSkills || missingCerts) && (
          <div className={styles.previewPlaceholderWrap}>
            {missingClinExp && (
              <div className={styles.previewPlaceholderGuide}>
                <div className={styles.previewPlaceholderTitle}>CLINICAL EXPERIENCE &amp; ROTATIONS (Preview Guide)</div>
                <p>Add clinical rotations, electives, or internships in Sections 4–5—or ask AI Copilot to structure them. (Hidden on export &amp; print)</p>
              </div>
            )}
            {missingSkills && (
              <div className={styles.previewPlaceholderGuide}>
                <div className={styles.previewPlaceholderTitle}>CLINICAL &amp; TECHNICAL SKILLS (Preview Guide)</div>
                <p>Add bedside, procedural, or research skills in Section 11. (Hidden on export &amp; print)</p>
              </div>
            )}
            {missingCerts && (
              <div className={styles.previewPlaceholderGuide}>
                <div className={styles.previewPlaceholderTitle}>CERTIFICATIONS &amp; COURSES (Preview Guide)</div>
                <p>Add BLS, ACLS, CPR, or medical courses in Section 8. (Hidden on export &amp; print)</p>
              </div>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
