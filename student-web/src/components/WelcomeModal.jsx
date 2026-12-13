import { useNavigate } from 'react-router-dom';
import { Sparkles, CheckCircle2, Mail, BookOpen, Stethoscope, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function WelcomeModal() {
  const { welcomeBanner, dismissWelcomeBanner } = useAuth();
  const navigate = useNavigate();

  if (!welcomeBanner?.visible) return null;

  const greetingName =
    welcomeBanner.name && welcomeBanner.name !== 'Future Doctor'
      ? `Dr. ${welcomeBanner.name}`
      : 'Future Doctor';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(10, 49, 84, 0.58)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={dismissWelcomeBanner}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to SAMU MCQs"
        style={{
          width: '100%',
          maxWidth: 480,
          background: '#FFFFFF',
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(10, 49, 84, 0.3)',
          border: '1px solid #E2E8F0',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            background: 'linear-gradient(135deg, #0A3154 0%, #0D3B66 55%, #0D9488 100%)',
            padding: '22px 24px',
            color: '#FFFFFF',
            position: 'relative',
          }}
        >
          <button
            type="button"
            onClick={dismissWelcomeBanner}
            aria-label="Close welcome modal"
            style={{
              position: 'absolute',
              top: 14,
              right: 14,
              background: 'rgba(255,255,255,0.16)',
              border: 'none',
              color: '#FFFFFF',
              width: 30,
              height: 30,
              borderRadius: '50%',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 12px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.16)',
              color: '#CCFBF1',
              fontSize: 11,
              fontWeight: 700,
              marginBottom: 10,
            }}
          >
            <CheckCircle2 size={13} /> Registration Successful
          </div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>
            Welcome, {greetingName}!
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: 13.5, color: '#BAE6FD', lineHeight: 1.5 }}>
            Congratulations! Your account is ready—{welcomeBanner.emailSent
              ? `we've sent a welcome guide to ${welcomeBanner.email}.`
              : 'your medical learning hub is now unlocked.'}
          </p>
        </div>

        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 12,
              background: '#F0FDFA',
              border: '1px solid #CCFBF1',
              fontSize: 12.5,
              color: '#0F766E',
              fontWeight: 600,
            }}
          >
            <Mail size={16} />
            <span>
              {welcomeBanner.emailSent
                ? `Welcome guide dispatched to ${welcomeBanner.email}`
                : `Signed in as ${welcomeBanner.email}`}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button
              type="button"
              onClick={() => {
                dismissWelcomeBanner();
                navigate('/telegram-media');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid #E2E8F0',
                background: '#F8FAFC',
                color: '#0F172A',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <BookOpen size={15} color="#0D9488" />
              <span>Video Library</span>
            </button>
            <button
              type="button"
              onClick={() => {
                dismissWelcomeBanner();
                navigate('/clinical-case');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid #E2E8F0',
                background: '#F8FAFC',
                color: '#0F172A',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Stethoscope size={15} color="#0E6BA8" />
              <span>Clinical Cases</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              dismissWelcomeBanner();
              navigate('/home');
            }}
            style={{
              marginTop: 4,
              width: '100%',
              padding: '12px 18px',
              borderRadius: 12,
              border: 'none',
              background: 'linear-gradient(135deg, #0E6BA8, #0D9488)',
              color: '#FFFFFF',
              fontSize: 14,
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
            }}
          >
            <Sparkles size={16} />
            <span>Start Learning Now →</span>
          </button>
        </div>
      </div>
    </div>
  );
}
