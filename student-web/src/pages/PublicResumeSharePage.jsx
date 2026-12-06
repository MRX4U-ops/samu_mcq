import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import ResumeDocumentPreview from '../components/resume/ResumeDocumentPreview';
import { resumeApi } from '../utils/resumeApi';
import { exportResumeToDocx, exportResumeToPdf } from '../utils/resumeExport';
import { Download, FileText, Printer, ShieldAlert, Loader2, Stethoscope } from 'lucide-react';
import styles from './ResumeBuilderPage.module.css';

export default function PublicResumeSharePage() {
  const { token } = useParams();
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await resumeApi.getPublicShared(token);
        if (!cancelled) {
          setResume(res.resume);
          setError('');
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'This shared resume link is invalid or has been revoked.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handlePdf = async () => {
    if (!resume) return;
    setBusy('pdf');
    try {
      await exportResumeToPdf(resume.title, resume.templateId, resume.resumeData);
    } finally {
      setBusy('');
    }
  };

  const handleDocx = async () => {
    if (!resume) return;
    setBusy('docx');
    try {
      await exportResumeToDocx(resume.title, resume.templateId, resume.resumeData);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className={styles.page}>
      <div className={`${styles.publicShareTopBar} ${styles.noPrint}`}>
        <Link to="/" className={styles.publicBrandLink}>
          <Stethoscope size={18} />
          <span>SAMU MCQs Medical CV Share</span>
        </Link>

        {resume && (
          <div className={styles.publicShareActions}>
            <button type="button" onClick={handlePdf} disabled={Boolean(busy)} className={styles.primaryToolBtn}>
              {busy === 'pdf' ? <Loader2 size={14} className={styles.spin} /> : <Download size={14} />} PDF
            </button>
            <button type="button" onClick={handleDocx} disabled={Boolean(busy)} className={styles.secondaryToolBtn}>
              {busy === 'docx' ? <Loader2 size={14} className={styles.spin} /> : <FileText size={14} />} DOCX
            </button>
            <button type="button" onClick={() => window.print()} className={styles.secondaryToolBtn}>
              <Printer size={14} /> Print
            </button>
          </div>
        )}
      </div>

      <main className={styles.workspaceMain}>
        {loading ? (
          <div className={styles.emptyDashState}>
            <Loader2 size={28} className={styles.spin} />
            <p>Loading shared medical resume…</p>
          </div>
        ) : error ? (
          <div className={styles.emptyDashState}>
            <ShieldAlert size={36} color="#DC2626" />
            <h3>Shared Resume Unavailable</h3>
            <p>{error}</p>
            <Link to="/" className={styles.primaryToolBtn}>Return to SAMU MCQs</Link>
          </div>
        ) : resume && (
          <ResumeDocumentPreview
            title={resume.title}
            templateId={resume.templateId}
            resumeData={resume.resumeData}
            readOnly
          />
        )}
      </main>
    </div>
  );
}
