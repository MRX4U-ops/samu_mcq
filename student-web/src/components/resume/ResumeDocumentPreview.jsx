import { DEFAULT_SECTION_ORDER, normalizeResumeData, toTitleCaseName } from '../../data/resumeSchema';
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

const TEMPLATE_CLASS_MAP = {
  classic: styles.tplClassic,
  'modern-teal': styles.tplModernTeal,
  'usmle-compact': styles.tplUsmle,
  'royal-academic': styles.tplRoyalAcademic,
  'minimal-slate': styles.tplMinimalSlate,
  'emerald-nhs': styles.tplEmeraldNhs,
  'executive-navy': styles.tplExecutiveNavy,
};

export default function ResumeDocumentPreview({ title, templateId = 'modern-teal', resumeData, forPrint = false, readOnly = false }) {
  const data = normalizeResumeData(resumeData);
  const p = data.personal || {};
  const order = Array.isArray(data.sectionOrder) ? data.sectionOrder : DEFAULT_SECTION_ORDER;

  const tplClass = TEMPLATE_CLASS_MAP[templateId] || styles.tplModernTeal;
  const displayName = toTitleCaseName(p.fullName) || title || 'Your Full Name';
  const showEditPlaceholders = !forPrint && !readOnly;
  const missingClinExp = (data.rotations?.length || 0) + (data.experience?.length || 0) === 0;
  const missingSkills = (data.skills?.length || 0) === 0;
  const missingCerts = (data.certifications?.length || 0) === 0;

  const hasAnyContent =
    Boolean(p.fullName || p.professionalTitle || p.email || data.summary) ||
    order.some((k) => Array.isArray(data[k]) && data[k].length > 0);

  return (
    <div className={`${styles.paperWrap} ${forPrint ? styles.forPrint : ''}`}>
      <article className={`${styles.a4Sheet} ${tplClass}`} id="samu-resume-a4-sheet">
        {/* ATS-friendly Single-Column Header */}
        <header className={styles.docHeader}>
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

          {p.showPhoto && p.photoUrl && (
            <div className={styles.docPhotoWrap}>
              <img src={p.photoUrl} alt={p.fullName || 'Applicant'} className={styles.docPhoto} />
            </div>
          )}
        </header>

        {!hasAnyContent && (
          <div className={styles.emptyPreviewNotice}>
            Start typing in the editor or describe your background to the ✨ AI Resume Copilot in English, Hindi, Hinglish, Urdu, or Russian — your formatted A4 medical CV will appear live here.
          </div>
        )}

        {order.map((sec) => {
          if (sec === 'summary' && data.summary) {
            return (
              <section key={sec} className={styles.docSection}>
                <h2 className={styles.docSectionTitle}>Professional Summary</h2>
                <p className={styles.docParagraph}>{data.summary}</p>
              </section>
            );
          }

          if (sec === 'education' && data.education.length > 0) {
            return (
              <section key={sec} className={styles.docSection}>
                <h2 className={styles.docSectionTitle}>Medical Education</h2>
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
                <h2 className={styles.docSectionTitle}>Clinical Rotations & Electives</h2>
                {data.rotations.map((r) => {
                  const period = [formatRange(r.startDate, r.endDate, false), r.duration].filter(Boolean).join(' • ');
                  return (
                    <div key={r.id} className={styles.docEntry}>
                      <div className={styles.entryTopRow}>
                        <strong className={styles.entryPrimary}>{r.department || 'Clinical Rotation'}</strong>
                        <span className={styles.entryDate}>{period}</span>
                      </div>
                      <div className={styles.entrySub}>
                        {[r.hospital, r.location].filter(Boolean).join(' — ')}
                      </div>
                      {Array.isArray(r.bullets) && r.bullets.length > 0 ? (
                        <ul className={styles.docBulletList}>
                          {r.bullets.map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                        </ul>
                      ) : (
                        <ul className={styles.docBulletList}>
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
                <h2 className={styles.docSectionTitle}>Clinical & Work Experience</h2>
                {data.experience.map((x) => {
                  const period = [formatRange(x.startDate, x.endDate, x.isCurrent), x.employmentType].filter(Boolean).join(' • ');
                  return (
                    <div key={x.id} className={styles.docEntry}>
                      <div className={styles.entryTopRow}>
                        <strong className={styles.entryPrimary}>{x.jobTitle || 'Role'}</strong>
                        <span className={styles.entryDate}>{period}</span>
                      </div>
                      <div className={styles.entrySub}>
                        {[x.organization, x.department, x.location].filter(Boolean).join(' — ')}
                      </div>
                      {Array.isArray(x.bullets) && x.bullets.length > 0 ? (
                        <ul className={styles.docBulletList}>
                          {x.bullets.map((b, bi) => (
                            <li key={bi}>{b}</li>
                          ))}
                        </ul>
                      ) : (
                        <ul className={styles.docBulletList}>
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
                <h2 className={styles.docSectionTitle}>Research & Publications</h2>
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

          if (sec === 'certifications' && data.certifications.length > 0) {
            return (
              <section key={sec} className={styles.docSection}>
                <h2 className={styles.docSectionTitle}>Certifications & Courses</h2>
                <ul className={styles.docBulletList}>
                  {data.certifications.map((c) => {
                    const meta = [
                      c.issuer,
                      c.issueDate ? `Issued: ${c.issueDate}` : '',
                      c.expiryDate ? `Expires: ${c.expiryDate}` : '',
                      c.certificateId ? `ID: ${c.certificateId}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ');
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

          if (sec === 'skills' && data.skills.length > 0) {
            return (
              <section key={sec} className={styles.docSection}>
                <h2 className={styles.docSectionTitle}>Clinical & Technical Skills</h2>
                <p className={styles.docParagraph}>
                  {data.skills.map((s) => (s.proficiency ? `${s.name} (${s.proficiency})` : s.name)).join('  •  ')}
                </p>
              </section>
            );
          }

          if (sec === 'languages' && data.languages.length > 0) {
            return (
              <section key={sec} className={styles.docSection}>
                <h2 className={styles.docSectionTitle}>Languages</h2>
                <ul className={styles.docBulletList}>
                  {data.languages.map((l) => {
                    const lvls = [
                      l.speaking && `Speaking: ${l.speaking}`,
                      l.reading && `Reading: ${l.reading}`,
                      l.writing && `Writing: ${l.writing}`,
                    ]
                      .filter(Boolean)
                      .join(', ');
                    return (
                      <li key={l.id}>
                        <strong>{l.language}</strong>
                        {lvls ? ` — ${lvls}` : ''}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          }

          if (sec === 'awards' && data.awards.length > 0) {
            return (
              <section key={sec} className={styles.docSection}>
                <h2 className={styles.docSectionTitle}>Awards & Achievements</h2>
                <ul className={styles.docBulletList}>
                  {data.awards.map((a) => {
                    const head = [a.title, a.issuer, a.date].filter(Boolean).join(' — ');
                    return (
                      <li key={a.id}>
                        <strong>{head}</strong>
                        {a.description ? `: ${a.description}` : ''}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          }

          if (sec === 'memberships' && data.memberships.length > 0) {
            return (
              <section key={sec} className={styles.docSection}>
                <h2 className={styles.docSectionTitle}>Memberships & Volunteering</h2>
                <ul className={styles.docBulletList}>
                  {data.memberships.map((m) => {
                    const period = formatRange(m.startDate, m.endDate, false);
                    const head = [m.role, m.organization, period].filter(Boolean).join(' — ');
                    return (
                      <li key={m.id}>
                        <strong>{head}</strong>
                        {m.description ? `: ${m.description}` : ''}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          }

          if (sec === 'references' && data.showReferences) {
            if (data.referencesAvailableOnRequest) {
              return (
                <section key={sec} className={styles.docSection}>
                  <h2 className={styles.docSectionTitle}>References</h2>
                  <p className={styles.docParagraphMuted}>References available upon request.</p>
                </section>
              );
            }
            if (data.references.length > 0) {
              return (
                <section key={sec} className={styles.docSection}>
                  <h2 className={styles.docSectionTitle}>References</h2>
                  <ul className={styles.docBulletList}>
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
        })}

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
                <p>Add bedside, procedural, or research skills in Section 8. (Hidden on export &amp; print)</p>
              </div>
            )}
            {missingCerts && (
              <div className={styles.previewPlaceholderGuide}>
                <div className={styles.previewPlaceholderTitle}>CERTIFICATIONS &amp; COURSES (Preview Guide)</div>
                <p>Add BLS, ACLS, CPR, or medical courses in Section 7. (Hidden on export &amp; print)</p>
              </div>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
