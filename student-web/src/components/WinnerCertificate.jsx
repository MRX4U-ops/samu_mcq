import React from 'react';
import { Award, Trophy, Printer, X } from 'lucide-react';

export default function WinnerCertificate({ certificate, onClose }) {
  if (!certificate) return null;

  const issuedDate = certificate.issuedAt
    ? new Date(certificate.issuedAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      style={{
        background: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 45%, #FFF7ED 100%)',
        border: '3px double #D97706',
        borderRadius: 20,
        padding: '28px 24px',
        position: 'relative',
        boxShadow: '0 16px 40px rgba(217, 119, 6, 0.18)',
        textAlign: 'center',
        color: '#0F172A',
      }}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          title="Close"
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 30,
            height: 30,
            borderRadius: '50%',
            border: 'none',
            background: 'rgba(15, 23, 42, 0.08)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={16} />
        </button>
      )}

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '5px 14px', borderRadius: 999, background: '#FDE68A', color: '#92400E', fontSize: 11, fontWeight: 900, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12 }}>
        <Award size={14} /> SSMU MCQs Official Winner Certificate
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
        <Trophy size={42} color="#D97706" />
      </div>

      <h2 style={{ fontSize: 22, fontWeight: 900, margin: '4px 0', color: '#78350F' }}>
        CERTIFICATE OF ACHIEVEMENT
      </h2>
      <p style={{ fontSize: 12.5, color: '#92400E', margin: '0 0 14px', fontWeight: 600 }}>
        Awarded for achieving <strong>Rank #1</strong> in Multiplayer Quiz Battle
      </p>

      <div style={{ fontSize: 28, fontWeight: 900, color: '#0F172A', margin: '8px 0 6px', fontFamily: 'Georgia, serif' }}>
        {certificate.winnerName}
      </div>

      <div style={{ fontSize: 13.5, color: '#334155', maxWidth: 480, margin: '0 auto 16px', lineHeight: 1.55 }}>
        Secured <strong>1st Place</strong> in <strong>{certificate.battleName || 'SSMU Quiz Battle'}</strong>
        {certificate.subjectTitle ? ` (${certificate.subjectTitle})` : ''} with{' '}
        <strong>{certificate.score} pts</strong>, {certificate.correctAnswers}/{certificate.totalQuestions} correct answers ({certificate.accuracy}% accuracy).
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 16, fontSize: 11.5, color: '#78350F', fontWeight: 700, borderTop: '1px dashed #F59E0B', paddingTop: 12 }}>
        <span>Battle Code: <code>{certificate.roomCode}</code></span>
        <span>Certificate ID: <code>{certificate.certificateCode}</code></span>
        {issuedDate && <span>Issued: {issuedDate}</span>}
      </div>

      <div style={{ marginTop: 14 }}>
        <button
          type="button"
          onClick={handlePrint}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '8px 16px',
            borderRadius: 10,
            border: 'none',
            background: '#D97706',
            color: '#FFFFFF',
            fontSize: 12.5,
            fontWeight: 800,
            cursor: 'pointer',
          }}
        >
          <Printer size={14} /> Print / Save PDF Certificate
        </button>
      </div>
    </div>
  );
}
