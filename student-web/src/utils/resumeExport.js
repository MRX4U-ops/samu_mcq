import { DEFAULT_SECTION_ORDER, normalizeResumeData, getThemeById } from '../data/resumeSchema.js';
import { TYPOGRAPHY_FONTS } from '../data/resumeStudioCatalog.js';

function safeFileSlug(title) {
  const clean = String(title || 'Medical_CV')
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .trim()
    .replace(/\s+/g, '_');
  return clean || 'Medical_CV';
}

function hexToRgbTuple(hex, fallback = [10, 49, 84]) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || '').trim());
  if (!m) return fallback;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

function hexStrip(hex, fallback = '0A3154') {
  const clean = String(hex || '').replace('#', '').trim();
  return /^[0-9a-fA-F]{6}$/.test(clean) ? clean.toUpperCase() : fallback;
}

function resolveExportStyle(templateId, data) {
  const theme = getThemeById(templateId);
  const cfg = data.designConfig || {};
  const colors = { ...theme.colors, ...(cfg.colors || {}) };
  const primaryHex = cfg.atsMode ? '#0A3154' : colors.primary;
  const darkHex = cfg.atsMode ? '#0F172A' : (colors.heading || colors.secondary);
  const textHex = cfg.atsMode ? '#111827' : colors.text;
  const bodyFontId = cfg.typography?.bodyFont || theme.bodyFont;
  const fontMeta = TYPOGRAPHY_FONTS.find((f) => f.id === bodyFontId);
  const isSerif = ['Georgia', 'Garamond', 'Merriweather'].includes(bodyFontId);
  const pdfFont = cfg.atsMode ? 'helvetica' : (isSerif ? 'times' : 'helvetica');
  const docxFont = cfg.atsMode ? 'Calibri' : (fontMeta?.docxFont || 'Calibri');
  const marginMode = cfg.layout?.margins || 'standard';
  const bulletChar = cfg.layout?.bulletStyle === 'dash' ? '–' : cfg.layout?.bulletStyle === 'square' ? '▪' : '•';
  const paperSize = cfg.page?.paperSize === 'LETTER' ? 'LETTER' : 'A4';
  const hiddenSet = new Set(Array.isArray(cfg.hiddenSections) ? cfg.hiddenSections : []);

  return {
    primary: hexToRgbTuple(primaryHex, [13, 148, 136]),
    dark: hexToRgbTuple(darkHex, [10, 49, 84]),
    text: hexToRgbTuple(textHex, [30, 41, 59]),
    muted: [71, 85, 105],
    hexPrimary: hexStrip(primaryHex, '0D9488'),
    hexDark: hexStrip(darkHex, '0A3154'),
    hexText: hexStrip(textHex, '1E293B'),
    pdfFont,
    docxFont,
    marginMode,
    bulletChar,
    paperSize,
    atsMode: Boolean(cfg.atsMode),
    fontSize: Number(cfg.typography?.fontSize) || theme.fontSize || 10,
    hiddenSet,
  };
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 500);
}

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

/**
 * Generates a multi-page A4 PDF with real selectable vector text using jsPDF.
 */
export async function exportResumeToPdf(title, templateId, rawData) {
  const { jsPDF } = await import('jspdf');
  const data = normalizeResumeData(rawData);
  const pal = resolveExportStyle(templateId, data);
  const isCompact = templateId === 'usmle-compact' || pal.marginMode === 'compact';
  const isLetter = pal.paperSize === 'LETTER';

  const doc = new jsPDF({ unit: 'mm', format: isLetter ? 'letter' : 'a4', orientation: 'portrait' });
  const pageW = isLetter ? 215.9 : 210;
  const pageH = isLetter ? 279.4 : 297;
  const marginX = pal.marginMode === 'wide' ? 19 : isCompact ? 12.5 : 15;
  const topMargin = pal.marginMode === 'wide' ? 17 : 14;
  const bottomMargin = 14;
  const contentW = pageW - marginX * 2;
  let y = topMargin;

  const ensureSpace = (neededMm = 12) => {
    if (y + neededMm > pageH - bottomMargin) {
      doc.addPage();
      y = topMargin;
    }
  };

  const writeWrapped = (text, x, fontSize, style = 'normal', color = pal.text, maxW = contentW, lineGap = null) => {
    if (!text) return;
    doc.setFont(pal.pdfFont, style);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const step = lineGap || fontSize * 0.43;
    const lines = doc.splitTextToSize(String(text), maxW);
    for (const line of lines) {
      ensureSpace(step + 1);
      doc.text(line, x, y);
      y += step;
    }
  };

  const writeBullet = (text) => {
    if (!text) return;
    const fontSize = isCompact ? 9.2 : Math.min(11, Math.max(9, pal.fontSize - 0.5));
    const step = isCompact ? 4.0 : 4.35;
    doc.setFont(pal.pdfFont, 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...pal.text);
    const lines = doc.splitTextToSize(String(text), contentW - 5);
    ensureSpace(step + 1);
    doc.text(pal.bulletChar, marginX + 1.2, y);
    lines.forEach((line, i) => {
      if (i > 0) ensureSpace(step + 1);
      doc.text(line, marginX + 5, y);
      y += step;
    });
  };

  const drawSectionHeading = (label) => {
    y += isCompact ? 2.5 : 3.5;
    ensureSpace(11);
    doc.setFont(pal.pdfFont, 'bold');
    doc.setFontSize(isCompact ? 10.2 : 11);
    doc.setTextColor(...pal.primary);
    doc.text(label.toUpperCase(), marginX, y);
    y += 1.6;
    doc.setDrawColor(...pal.primary);
    doc.setLineWidth(0.45);
    doc.line(marginX, y, pageW - marginX, y);
    y += isCompact ? 3.8 : 4.5;
  };

  const p = data.personal;
  let headerRightReserve = 0;
  if (!pal.atsMode && p.showPhoto && p.photoUrl && /^data:image\/(png|jpeg|jpg)/i.test(p.photoUrl)) {
    try {
      const fmt = /image\/png/i.test(p.photoUrl) ? 'PNG' : 'JPEG';
      doc.addImage(p.photoUrl, fmt, pageW - marginX - 24, y, 24, 24);
      headerRightReserve = 28;
    } catch {
      /* skip unsupported image format */
    }
  }

  writeWrapped(p.fullName || title || 'Medical Curriculum Vitae', marginX, isCompact ? 17 : 19, 'bold', pal.dark, contentW - headerRightReserve);
  if (p.professionalTitle) {
    writeWrapped(p.professionalTitle, marginX, isCompact ? 10 : 11, 'bold', pal.primary, contentW - headerRightReserve);
  }
  const contactParts = [
    p.email,
    p.phone,
    p.location,
    p.nationality ? `Nationality: ${p.nationality}` : '',
  ].filter(Boolean);
  if (contactParts.length) {
    writeWrapped(contactParts.join('  •  '), marginX, 9, 'normal', pal.muted, contentW - headerRightReserve);
  }
  const linksParts = [
    p.linkedin ? `LinkedIn: ${p.linkedin}` : '',
    p.portfolio ? `Portfolio: ${p.portfolio}` : '',
    p.orcid ? `ORCID: ${p.orcid}` : '',
  ].filter(Boolean);
  if (linksParts.length) {
    writeWrapped(linksParts.join('  |  '), marginX, 8.6, 'normal', pal.primary, contentW - headerRightReserve);
  }

  if (headerRightReserve > 0) y = Math.max(y, topMargin + 26);
  y += 1.5;
  doc.setDrawColor(...pal.dark);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageW - marginX, y);
  y += 3;

  const order = (Array.isArray(data.sectionOrder) ? data.sectionOrder : DEFAULT_SECTION_ORDER)
    .filter((sec) => !pal.hiddenSet.has(sec));
  for (const sec of order) {
    if (sec === 'summary' && data.summary) {
      drawSectionHeading('Professional Summary');
      writeWrapped(data.summary, marginX, isCompact ? 9.3 : 10, 'normal', [30, 41, 59]);
    }

    if (sec === 'education' && data.education.length > 0) {
      drawSectionHeading('Medical Education');
      for (const e of data.education) {
        ensureSpace(12);
        const rightStr = formatEduPeriod(e);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isCompact ? 9.8 : 10.4);
        doc.setTextColor(...pal.dark);
        doc.text(e.degree || 'Medical Degree', marginX, y);
        if (rightStr) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(...pal.muted);
          doc.text(rightStr, pageW - marginX, y, { align: 'right' });
        }
        y += 4.3;
        const inst = [e.university, [e.city, e.country].filter(Boolean).join(', ')].filter(Boolean).join(' — ');
        if (inst) writeWrapped(inst, marginX, 9.3, 'italic', pal.muted);
        if (e.gpa) writeWrapped(`Academic Performance / GPA: ${e.gpa}`, marginX, 9, 'normal', [51, 65, 85]);
        if (e.honors) writeWrapped(`Honors & Distinctions: ${e.honors}`, marginX, 9, 'normal', [51, 65, 85]);
        y += 1.5;
      }
    }

    if (sec === 'rotations' && data.rotations.length > 0) {
      drawSectionHeading('Clinical Rotations & Electives');
      for (const r of data.rotations) {
        ensureSpace(12);
        const period = [formatRange(r.startDate, r.endDate, false), r.duration].filter(Boolean).join(' • ');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isCompact ? 9.8 : 10.4);
        doc.setTextColor(...pal.dark);
        doc.text(r.department || 'Clinical Rotation', marginX, y);
        if (period) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(...pal.muted);
          doc.text(period, pageW - marginX, y, { align: 'right' });
        }
        y += 4.3;
        const place = [r.hospital, r.location].filter(Boolean).join(' — ');
        if (place) writeWrapped(place, marginX, 9.2, 'italic', pal.muted);
        if (Array.isArray(r.bullets) && r.bullets.length > 0) {
          r.bullets.forEach((b) => writeBullet(b));
        } else {
          if (r.responsibilities) writeBullet(r.responsibilities);
          if (r.clinicalExposure) writeBullet(`Clinical Exposure: ${r.clinicalExposure}`);
          if (r.proceduresObserved) writeBullet(`Procedures Observed: ${r.proceduresObserved}`);
          if (r.proceduresPerformed) writeBullet(`Procedures Assisted / Performed: ${r.proceduresPerformed}`);
          if (r.learningOutcomes) writeBullet(`Learning Outcomes: ${r.learningOutcomes}`);
        }
        y += 1.5;
      }
    }

    if (sec === 'experience' && data.experience.length > 0) {
      drawSectionHeading('Clinical & Work Experience');
      for (const x of data.experience) {
        ensureSpace(12);
        const period = [formatRange(x.startDate, x.endDate, x.isCurrent), x.employmentType].filter(Boolean).join(' • ');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isCompact ? 9.8 : 10.4);
        doc.setTextColor(...pal.dark);
        doc.text(x.jobTitle || 'Role', marginX, y);
        if (period) {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(...pal.muted);
          doc.text(period, pageW - marginX, y, { align: 'right' });
        }
        y += 4.3;
        const org = [x.organization, x.department, x.location].filter(Boolean).join(' — ');
        if (org) writeWrapped(org, marginX, 9.2, 'italic', pal.muted);
        if (Array.isArray(x.bullets) && x.bullets.length > 0) {
          x.bullets.forEach((b) => writeBullet(b));
        } else {
          if (x.responsibilities) writeBullet(x.responsibilities);
          if (x.achievements) writeBullet(`Key Achievements: ${x.achievements}`);
        }
        y += 1.5;
      }
    }

    if (sec === 'research' && data.research.length > 0) {
      drawSectionHeading('Research & Publications');
      for (const pub of data.research) {
        ensureSpace(11);
        const statusTag = pub.status ? `[${pub.status}] ` : '';
        writeWrapped(`${statusTag}${pub.title || 'Research Project'}`, marginX, 9.8, 'bold', pal.dark);
        if (pub.authors) writeWrapped(`Authors: ${pub.authors}`, marginX, 9, 'normal', [51, 65, 85]);
        const metaLine = [pub.journal, pub.publicationDate, pub.role ? `Role: ${pub.role}` : '', pub.doi ? `DOI: ${pub.doi}` : '', pub.pmid ? `PMID: ${pub.pmid}` : ''].filter(Boolean).join(' · ');
        if (metaLine) writeWrapped(metaLine, marginX, 8.9, 'italic', pal.muted);
        if (pub.description) writeWrapped(pub.description, marginX, 9.2, 'normal', [30, 41, 59]);
        y += 1.2;
      }
    }

    if (sec === 'certifications' && data.certifications.length > 0) {
      drawSectionHeading('Certifications & Courses');
      for (const c of data.certifications) {
        const verifiedLabel = c.isVerified ? ' (Verified)' : '';
        const meta = [c.issuer, c.issueDate ? `Issued: ${c.issueDate}` : '', c.expiryDate ? `Expires: ${c.expiryDate}` : '', c.certificateId ? `ID: ${c.certificateId}` : ''].filter(Boolean).join(' · ');
        writeBullet(`${c.name || 'Certification'}${verifiedLabel}${meta ? ` — ${meta}` : ''}`);
      }
    }

    if (sec === 'licenses' && (data.licenses || []).length > 0) {
      drawSectionHeading('Licenses & Registrations');
      for (const lic of data.licenses) {
        const meta = [lic.authority, lic.jurisdiction, lic.status, lic.licenseNumber ? `No: ${lic.licenseNumber}` : '', lic.issueDate].filter(Boolean).join(' · ');
        writeBullet(`${lic.title || 'Medical License'}${meta ? ` — ${meta}` : ''}`);
      }
    }

    if (sec === 'exams' && (data.exams || []).length > 0) {
      drawSectionHeading('Medical Examinations & USMLE Progress');
      for (const ex of data.exams) {
        const tag = ex.status ? `[${ex.status}] ` : '';
        const meta = [ex.scoreOrResult, ex.date, ex.notes].filter(Boolean).join(' · ');
        writeBullet(`${tag}${ex.examName || 'Medical Examination'}${meta ? ` — ${meta}` : ''}`);
      }
    }

    if (sec === 'teaching' && (data.teaching || []).length > 0) {
      drawSectionHeading('Teaching Experience');
      for (const t of data.teaching) {
        const head = [t.role, t.institution, t.courseOrTopic, formatRange(t.startDate, t.endDate, false)].filter(Boolean).join(' — ');
        writeBullet(t.description ? `${head}: ${t.description}` : head);
      }
    }

    if (sec === 'skills' && data.skills.length > 0) {
      drawSectionHeading('Clinical & Technical Skills');
      const grouped = data.skills.map((s) => (s.proficiency ? `${s.name} (${s.proficiency})` : s.name)).join('  •  ');
      writeWrapped(grouped, marginX, 9.5, 'normal', [30, 41, 59]);
    }

    if (sec === 'languages' && data.languages.length > 0) {
      drawSectionHeading('Languages');
      for (const l of data.languages) {
        const levels = [l.speaking && `Speaking: ${l.speaking}`, l.reading && `Reading: ${l.reading}`, l.writing && `Writing: ${l.writing}`].filter(Boolean).join(', ');
        writeBullet(`${l.language}${levels ? ` — ${levels}` : ''}`);
      }
    }

    if (sec === 'awards' && data.awards.length > 0) {
      drawSectionHeading('Awards & Achievements');
      for (const a of data.awards) {
        const head = [a.title, a.issuer, a.date].filter(Boolean).join(' — ');
        writeBullet(a.description ? `${head}: ${a.description}` : head);
      }
    }

    if (sec === 'memberships' && data.memberships.length > 0) {
      drawSectionHeading('Memberships & Volunteering');
      for (const m of data.memberships) {
        const period = formatRange(m.startDate, m.endDate, false);
        const head = [m.role, m.organization, period].filter(Boolean).join(' — ');
        writeBullet(m.description ? `${head}: ${m.description}` : head);
      }
    }

    if (sec === 'references' && data.showReferences) {
      if (data.referencesAvailableOnRequest) {
        drawSectionHeading('References');
        writeWrapped('References available upon request.', marginX, 9.5, 'italic', pal.muted);
      } else if (data.references.length > 0) {
        drawSectionHeading('References');
        for (const r of data.references) {
          const line = [r.name, r.designation, r.institution, r.email, r.phone].filter(Boolean).join(' · ');
          writeBullet(line);
        }
      }
    }
  }

  const filename = `${safeFileSlug(title || p.fullName)}.pdf`;
  doc.save(filename);
  return { filename, pageCount: doc.getNumberOfPages() };
}

/**
 * Generates a genuine OpenXML Word document (.docx) preserving headings,
 * paragraphs, bold labels, bullet points, and A4 page geometry.
 */
export async function exportResumeToDocx(title, templateId, rawData) {
  const docx = await import('docx');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle } = docx;
  const data = normalizeResumeData(rawData);
  const pal = resolveExportStyle(templateId, data);
  const p = data.personal;

  const children = [];

  const addHeading = (label) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 220, after: 80 },
        border: {
          bottom: { color: pal.hexPrimary, size: 6, space: 2, style: BorderStyle.SINGLE },
        },
        children: [
          new TextRun({
            text: label.toUpperCase(),
            bold: true,
            size: 22,
            color: pal.hexPrimary,
            font: 'Calibri',
          }),
        ],
      })
    );
  };

  const addBullet = (text) => {
    if (!text) return;
    children.push(
      new Paragraph({
        bullet: { level: 0 },
        spacing: { before: 20, after: 40 },
        children: [new TextRun({ text: String(text), size: 20, color: '1E293B', font: 'Calibri' })],
      })
    );
  };

  // Document Header
  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: p.fullName || title || 'Medical Curriculum Vitae',
          bold: true,
          size: 34,
          color: pal.hexDark,
          font: 'Calibri',
        }),
      ],
    })
  );

  if (p.professionalTitle) {
    children.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: p.professionalTitle,
            bold: true,
            size: 22,
            color: pal.hexPrimary,
            font: 'Calibri',
          }),
        ],
      })
    );
  }

  const contactParts = [p.email, p.phone, p.location, p.nationality ? `Nationality: ${p.nationality}` : ''].filter(Boolean);
  if (contactParts.length) {
    children.push(
      new Paragraph({
        spacing: { after: 30 },
        children: [new TextRun({ text: contactParts.join('  •  '), size: 19, color: '475569', font: 'Calibri' })],
      })
    );
  }

  const linkParts = [
    p.linkedin ? `LinkedIn: ${p.linkedin}` : '',
    p.portfolio ? `Portfolio: ${p.portfolio}` : '',
    p.orcid ? `ORCID: ${p.orcid}` : '',
  ].filter(Boolean);
  if (linkParts.length) {
    children.push(
      new Paragraph({
        spacing: { after: 100 },
        border: { bottom: { color: pal.hexDark, size: 10, space: 4, style: BorderStyle.SINGLE } },
        children: [new TextRun({ text: linkParts.join('  |  '), size: 18, color: pal.hexPrimary, font: 'Calibri' })],
      })
    );
  }

  const order = (Array.isArray(data.sectionOrder) ? data.sectionOrder : DEFAULT_SECTION_ORDER)
    .filter((sec) => !pal.hiddenSet.has(sec));
  for (const sec of order) {
    if (sec === 'summary' && data.summary) {
      addHeading('Professional Summary');
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [new TextRun({ text: data.summary, size: 20, color: '1E293B', font: 'Calibri' })],
        })
      );
    }

    if (sec === 'education' && data.education.length > 0) {
      addHeading('Medical Education');
      for (const e of data.education) {
        const period = formatEduPeriod(e);
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 20 },
            children: [
              new TextRun({ text: e.degree || 'Medical Degree', bold: true, size: 21, color: pal.hexDark, font: 'Calibri' }),
              ...(period ? [new TextRun({ text: `   (${period})`, size: 19, color: '475569', font: 'Calibri' })] : []),
            ],
          })
        );
        const inst = [e.university, [e.city, e.country].filter(Boolean).join(', ')].filter(Boolean).join(' — ');
        if (inst) {
          children.push(
            new Paragraph({
              spacing: { after: 30 },
              children: [new TextRun({ text: inst, italics: true, size: 20, color: '475569', font: 'Calibri' })],
            })
          );
        }
        if (e.gpa) addBullet(`Academic Performance / GPA: ${e.gpa}`);
        if (e.honors) addBullet(`Honors & Distinctions: ${e.honors}`);
      }
    }

    if (sec === 'rotations' && data.rotations.length > 0) {
      addHeading('Clinical Rotations & Electives');
      for (const r of data.rotations) {
        const period = [formatRange(r.startDate, r.endDate, false), r.duration].filter(Boolean).join(' • ');
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 20 },
            children: [
              new TextRun({ text: r.department || 'Clinical Rotation', bold: true, size: 21, color: pal.hexDark, font: 'Calibri' }),
              ...(period ? [new TextRun({ text: `   (${period})`, size: 19, color: '475569', font: 'Calibri' })] : []),
            ],
          })
        );
        const place = [r.hospital, r.location].filter(Boolean).join(' — ');
        if (place) {
          children.push(
            new Paragraph({
              spacing: { after: 30 },
              children: [new TextRun({ text: place, italics: true, size: 20, color: '475569', font: 'Calibri' })],
            })
          );
        }
        if (Array.isArray(r.bullets) && r.bullets.length > 0) {
          r.bullets.forEach(addBullet);
        } else {
          if (r.responsibilities) addBullet(r.responsibilities);
          if (r.clinicalExposure) addBullet(`Clinical Exposure: ${r.clinicalExposure}`);
          if (r.proceduresObserved) addBullet(`Procedures Observed: ${r.proceduresObserved}`);
          if (r.proceduresPerformed) addBullet(`Procedures Assisted / Performed: ${r.proceduresPerformed}`);
          if (r.learningOutcomes) addBullet(`Learning Outcomes: ${r.learningOutcomes}`);
        }
      }
    }

    if (sec === 'experience' && data.experience.length > 0) {
      addHeading('Clinical & Work Experience');
      for (const x of data.experience) {
        const period = [formatRange(x.startDate, x.endDate, x.isCurrent), x.employmentType].filter(Boolean).join(' • ');
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 20 },
            children: [
              new TextRun({ text: x.jobTitle || 'Role', bold: true, size: 21, color: pal.hexDark, font: 'Calibri' }),
              ...(period ? [new TextRun({ text: `   (${period})`, size: 19, color: '475569', font: 'Calibri' })] : []),
            ],
          })
        );
        const org = [x.organization, x.department, x.location].filter(Boolean).join(' — ');
        if (org) {
          children.push(
            new Paragraph({
              spacing: { after: 30 },
              children: [new TextRun({ text: org, italics: true, size: 20, color: '475569', font: 'Calibri' })],
            })
          );
        }
        if (Array.isArray(x.bullets) && x.bullets.length > 0) {
          x.bullets.forEach(addBullet);
        } else {
          if (x.responsibilities) addBullet(x.responsibilities);
          if (x.achievements) addBullet(`Key Achievements: ${x.achievements}`);
        }
      }
    }

    if (sec === 'research' && data.research.length > 0) {
      addHeading('Research & Publications');
      for (const pub of data.research) {
        children.push(
          new Paragraph({
            spacing: { before: 70, after: 20 },
            children: [
              ...(pub.status ? [new TextRun({ text: `[${pub.status}] `, bold: true, size: 20, color: pal.hexPrimary, font: 'Calibri' })] : []),
              new TextRun({ text: pub.title || 'Research Project', bold: true, size: 20, color: pal.hexDark, font: 'Calibri' }),
            ],
          })
        );
        if (pub.authors) {
          children.push(new Paragraph({ children: [new TextRun({ text: `Authors: ${pub.authors}`, size: 19, color: '334155', font: 'Calibri' })] }));
        }
        const metaLine = [pub.journal, pub.publicationDate, pub.role ? `Role: ${pub.role}` : '', pub.doi ? `DOI: ${pub.doi}` : '', pub.pmid ? `PMID: ${pub.pmid}` : ''].filter(Boolean).join(' · ');
        if (metaLine) {
          children.push(new Paragraph({ children: [new TextRun({ text: metaLine, italics: true, size: 19, color: '475569', font: 'Calibri' })] }));
        }
        if (pub.description) {
          children.push(new Paragraph({ spacing: { after: 50 }, children: [new TextRun({ text: pub.description, size: 19, color: '1E293B', font: 'Calibri' })] }));
        }
      }
    }

    if (sec === 'certifications' && data.certifications.length > 0) {
      addHeading('Certifications & Courses');
      for (const c of data.certifications) {
        const verifiedLabel = c.isVerified ? ' (Verified)' : '';
        const meta = [c.issuer, c.issueDate ? `Issued: ${c.issueDate}` : '', c.expiryDate ? `Expires: ${c.expiryDate}` : '', c.certificateId ? `ID: ${c.certificateId}` : ''].filter(Boolean).join(' · ');
        addBullet(`${c.name || 'Certification'}${verifiedLabel}${meta ? ` — ${meta}` : ''}`);
      }
    }

    if (sec === 'licenses' && (data.licenses || []).length > 0) {
      addHeading('Licenses & Registrations');
      for (const lic of data.licenses) {
        const meta = [lic.authority, lic.jurisdiction, lic.status, lic.licenseNumber ? `No: ${lic.licenseNumber}` : '', lic.issueDate].filter(Boolean).join(' · ');
        addBullet(`${lic.title || 'Medical License'}${meta ? ` — ${meta}` : ''}`);
      }
    }

    if (sec === 'exams' && (data.exams || []).length > 0) {
      addHeading('Medical Examinations & USMLE Progress');
      for (const ex of data.exams) {
        const tag = ex.status ? `[${ex.status}] ` : '';
        const meta = [ex.scoreOrResult, ex.date, ex.notes].filter(Boolean).join(' · ');
        addBullet(`${tag}${ex.examName || 'Medical Examination'}${meta ? ` — ${meta}` : ''}`);
      }
    }

    if (sec === 'teaching' && (data.teaching || []).length > 0) {
      addHeading('Teaching Experience');
      for (const t of data.teaching) {
        const head = [t.role, t.institution, t.courseOrTopic, formatRange(t.startDate, t.endDate, false)].filter(Boolean).join(' — ');
        addBullet(t.description ? `${head}: ${t.description}` : head);
      }
    }

    if (sec === 'skills' && data.skills.length > 0) {
      addHeading('Clinical & Technical Skills');
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: data.skills.map((s) => (s.proficiency ? `${s.name} (${s.proficiency})` : s.name)).join('  •  '),
              size: 20,
              color: '1E293B',
              font: 'Calibri',
            }),
          ],
        })
      );
    }

    if (sec === 'languages' && data.languages.length > 0) {
      addHeading('Languages');
      for (const l of data.languages) {
        const levels = [l.speaking && `Speaking: ${l.speaking}`, l.reading && `Reading: ${l.reading}`, l.writing && `Writing: ${l.writing}`].filter(Boolean).join(', ');
        addBullet(`${l.language}${levels ? ` — ${levels}` : ''}`);
      }
    }

    if (sec === 'awards' && data.awards.length > 0) {
      addHeading('Awards & Achievements');
      for (const a of data.awards) {
        const head = [a.title, a.issuer, a.date].filter(Boolean).join(' — ');
        addBullet(a.description ? `${head}: ${a.description}` : head);
      }
    }

    if (sec === 'memberships' && data.memberships.length > 0) {
      addHeading('Memberships & Volunteering');
      for (const m of data.memberships) {
        const period = formatRange(m.startDate, m.endDate, false);
        const head = [m.role, m.organization, period].filter(Boolean).join(' — ');
        addBullet(m.description ? `${head}: ${m.description}` : head);
      }
    }

    if (sec === 'references' && data.showReferences) {
      if (data.referencesAvailableOnRequest) {
        addHeading('References');
        children.push(new Paragraph({ children: [new TextRun({ text: 'References available upon request.', italics: true, size: 20, color: '475569', font: 'Calibri' })] }));
      } else if (data.references.length > 0) {
        addHeading('References');
        for (const r of data.references) {
          addBullet([r.name, r.designation, r.institution, r.email, r.phone].filter(Boolean).join(' · '));
        }
      }
    }
  }

  const isLetter = pal.paperSize === 'LETTER';
  const document = new Document({
    sections: [
      {
        properties: {
          page: {
            size: isLetter ? { width: 12240, height: 15840 } : { width: 11906, height: 16838 },
            margin: pal.marginMode === 'wide'
              ? { top: 1150, right: 1150, bottom: 1150, left: 1150 }
              : pal.marginMode === 'compact'
                ? { top: 720, right: 760, bottom: 720, left: 760 }
                : { top: 900, right: 950, bottom: 900, left: 950 },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(document);
  const filename = `${safeFileSlug(title || p.fullName)}.docx`;
  triggerBlobDownload(blob, filename);
  return { filename, byteLength: blob.size };
}
