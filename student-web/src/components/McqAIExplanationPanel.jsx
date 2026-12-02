import { useState, useEffect } from 'react';
import {
  Sparkles, BookOpen, PlayCircle, Stethoscope, Send,
  AlertCircle, ExternalLink, Lightbulb
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { requestAI } from '../utils/aiClient';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

export default function McqAIExplanationPanel({
  question,
  options,
  correctIndex,
  topicId,
  subjectName,
}) {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState('English');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);

  // Follow-up Ask AI state
  const [followUp, setFollowUp] = useState('');
  const [followLoading, setFollowLoading] = useState(false);
  const [followAnswer, setFollowAnswer] = useState('');

  // Reset when question changes
  useEffect(() => {
    setOpen(false);
    setData(null);
    setError('');
    setFollowUp('');
    setFollowAnswer('');
  }, [question]);

  const fetchExplanation = async (lang = language) => {
    setLoading(true);
    setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(`${API_BASE_URL}/api/learning/explain-mcq`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          question,
          options,
          correctIndex,
          topicId,
          subjectName,
          language: lang,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || json.error || 'Failed to load AI explanation');
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next && !data && !loading) {
      fetchExplanation(language);
    }
  };

  const handleLangSwitch = (lang) => {
    setLanguage(lang);
    fetchExplanation(lang);
  };

  const handleFollowUp = async (e) => {
    e.preventDefault();
    if (!followUp.trim() || followLoading) return;
    setFollowLoading(true);
    try {
      const res = await requestAI({
        question: `Regarding this MCQ: "${question}" (Correct: "${options[correctIndex]}").\nStudent follow-up question: ${followUp.trim()}`,
        language,
      });
      setFollowAnswer(res.answer || '');
    } catch (err) {
      setFollowAnswer(`Could not reach AI Tutor: ${err.message}`);
    } finally {
      setFollowLoading(false);
    }
  };

  const exp = data?.explanation;
  const rel = data?.relatedResources;
  const hasLectures = (rel?.lectures?.length || 0) > 0;
  const hasBooks = (rel?.booksAndPdfs?.length || 0) > 0 || (rel?.notes?.length || 0) > 0;
  const hasCases = (rel?.clinicalCases?.length || 0) > 0;

  return (
    <div style={{ marginTop: 14 }}>
      <button
        type="button"
        onClick={handleOpen}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 7,
          padding: '9px 15px',
          borderRadius: 12,
          border: '1.5px solid #C7D2FE',
          background: 'linear-gradient(135deg, #EEF2FF 0%, #E0E7FF 100%)',
          color: '#3730A3',
          fontSize: 13,
          fontWeight: 800,
          cursor: 'pointer',
        }}
      >
        <Sparkles size={15} />
        {open ? 'Hide AI Explanation' : 'AI Explanation & Linked Resources'}
      </button>

      {open && (
        <div
          style={{
            marginTop: 10,
            padding: 16,
            borderRadius: 16,
            border: '1.5px solid #C7D2FE',
            background: '#FFFFFF',
            boxShadow: '0 8px 24px rgba(79, 70, 229, 0.08)',
          }}
        >
          {/* Language Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#4338CA', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              SAMU AI Learning Explanation
            </span>
            <div style={{ display: 'inline-flex', gap: 6 }}>
              {['English', 'Hinglish'].map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => handleLangSwitch(lang)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: '1px solid #C7D2FE',
                    background: language === lang ? '#4F46E5' : '#F8FAFC',
                    color: language === lang ? '#FFFFFF' : '#475569',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p style={{ fontSize: 13.5, color: '#64748B', margin: '8px 0' }}>
              Generating structured MBBS explanation &amp; checking linked lectures/notes...
            </p>
          ) : error ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#DC2626', fontSize: 13, fontWeight: 600 }}>
              <AlertCircle size={16} /> {error}
            </div>
          ) : exp && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5, color: '#1E293B', lineHeight: 1.55 }}>
              <div style={{ padding: '8px 12px', borderRadius: 10, background: '#ECFDF5', color: '#065F46', fontWeight: 700 }}>
                Correct Answer: {exp.correctAnswer}
              </div>

              <div>
                <strong>Detailed Explanation:</strong>
                <div style={{ marginTop: 3 }}>{exp.detailedExplanation}</div>
              </div>

              {Array.isArray(exp.incorrectOptions) && exp.incorrectOptions.length > 0 && (
                <div>
                  <strong>Why Other Options Are Incorrect:</strong>
                  <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                    {exp.incorrectOptions.map((item, i) => (
                      <li key={i} style={{ marginBottom: 3 }}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {exp.clinicalPoints && (
                <div style={{ padding: '8px 12px', borderRadius: 10, background: '#EFF6FF', border: '1px solid #BFDBFE' }}>
                  <strong>Clinical Points:</strong> {exp.clinicalPoints}
                </div>
              )}

              {Array.isArray(exp.highYieldFacts) && exp.highYieldFacts.length > 0 && (
                <div style={{ padding: '8px 12px', borderRadius: 10, background: '#FFFBEB', border: '1px solid #FDE68A' }}>
                  <strong><Lightbulb size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />High-Yield Exam Facts:</strong>
                  <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                    {exp.highYieldFacts.map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
              )}

              {exp.mnemonic && (
                <div style={{ fontSize: 13, color: '#4338CA', fontWeight: 600 }}>
                  <strong>Mnemonic / Memory Hook:</strong> {exp.mnemonic}
                </div>
              )}

              {/* Linked Resources (Opens in new tab so Quiz progress is NEVER lost!) */}
              {(hasLectures || hasBooks || hasCases) && (
                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 10, marginTop: 4 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0F172A', textTransform: 'uppercase', marginBottom: 8 }}>
                    Linked Learning Material (Opens in New Tab — Test Progress Preserved)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {(rel.lectures || []).map((lec) => (
                      <a
                        key={lec.id}
                        href={`#/library/watch/${encodeURIComponent(lec.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          padding: '6px 11px', borderRadius: 9, background: '#DBEAFE',
                          color: '#1D4ED8', fontSize: 12, fontWeight: 700, textDecoration: 'none',
                        }}
                      >
                        <PlayCircle size={13} /> Watch: {lec.title} <ExternalLink size={11} />
                      </a>
                    ))}
                    {[...(rel.booksAndPdfs || []), ...(rel.notes || [])].map((doc) => (
                      <a
                        key={doc.id}
                        href={`#/library/watch/${encodeURIComponent(doc.id)}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          padding: '6px 11px', borderRadius: 9, background: '#CCFBF1',
                          color: '#0F766E', fontSize: 12, fontWeight: 700, textDecoration: 'none',
                        }}
                      >
                        <BookOpen size={13} /> Read: {doc.title} <ExternalLink size={11} />
                      </a>
                    ))}
                    {(rel.clinicalCases || []).map((c) => (
                      <a
                        key={c.id}
                        href="#/clinical-case"
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5,
                          padding: '6px 11px', borderRadius: 9, background: '#FEF3C7',
                          color: '#B45309', fontSize: 12, fontWeight: 700, textDecoration: 'none',
                        }}
                      >
                        <Stethoscope size={13} /> Case: {c.title} <ExternalLink size={11} />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Ask AI Follow-up */}
              <form onSubmit={handleFollowUp} style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                <input
                  type="text"
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  placeholder={`Ask a follow-up question in ${language}...`}
                  style={{
                    flex: 1, padding: '8px 11px', borderRadius: 10,
                    border: '1.5px solid #CBD5E1', fontSize: 13, outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  disabled={followLoading}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    padding: '8px 13px', borderRadius: 10, border: 'none',
                    background: '#4F46E5', color: '#FFFFFF', fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  <Send size={13} /> {followLoading ? '...' : 'Ask'}
                </button>
              </form>

              {followAnswer && (
                <div style={{ padding: '9px 12px', borderRadius: 10, background: '#F8FAFC', border: '1px solid #E2E8F0', whiteSpace: 'pre-wrap' }}>
                  {followAnswer}
                </div>
              )}

              <div style={{ fontSize: 11, color: '#64748B', fontStyle: 'italic' }}>
                {exp.disclaimer}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
