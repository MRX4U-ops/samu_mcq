import React, { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { BookmarkProvider } from './context/BookmarkContext';
import ProtectedRoute from './components/ProtectedRoute';
import WelcomeModal from './components/WelcomeModal';
import { supabase } from './lib/supabase';

function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
  }, [pathname, search]);
  return null;
}

function RecoveryRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    if (window.location.hash.includes('type=recovery')) {
      navigate('/login?mode=set_password', { replace: true });
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/login?mode=set_password', { replace: true });
      }
    });
    return () => subscription.unsubscribe();
  }, [navigate]);
  return null;
}

// Retry wrapper for lazy chunks so stale cached index.html after a deploy reloads cleanly
const lazyWithRetry = (importer) =>
  lazy(() =>
    importer().catch((err) => {
      const reloaded = sessionStorage.getItem('samu_chunk_reloaded');
      if (!reloaded) {
        sessionStorage.setItem('samu_chunk_reloaded', '1');
        window.location.reload();
        return new Promise(() => {});
      }
      throw err;
    })
  );

// ── Lazy-loaded pages (each becomes its own chunk → only loads when needed) ──
const LandingPage       = lazyWithRetry(() => import('./pages/LandingPage'));
const LoginPage         = lazyWithRetry(() => import('./pages/LoginPage'));
const HomePage          = lazyWithRetry(() => import('./pages/HomePage'));
const CoursePage        = lazyWithRetry(() => import('./pages/CoursePage'));
const BattlePage        = lazyWithRetry(() => import('./pages/BattlePage'));
const LeaderboardPage   = lazyWithRetry(() => import('./pages/LeaderboardPage'));
const ExamResultPage    = lazyWithRetry(() => import('./pages/ExamResultPage'));
const AskAIPage         = lazyWithRetry(() => import('./pages/AskAIPage'));
const HelpDeskPage      = lazyWithRetry(() => import('./pages/HelpDeskPage'));
const GuidancePage      = lazyWithRetry(() => import('./pages/GuidancePage'));
const SubjectPage       = lazyWithRetry(() => import('./pages/SubjectPage'));
const QuizPage          = lazyWithRetry(() => import('./pages/QuizPage'));
const ProfilePage       = lazyWithRetry(() => import('./pages/ProfilePage'));
const SubscribePage     = lazyWithRetry(() => import('./pages/SubscribePage'));
const DrugReferencePage = lazyWithRetry(() => import('./pages/DrugReferencePage'));
const ClinicalCasePage  = lazyWithRetry(() => import('./pages/ClinicalCasePage'));
const RevisionEnginePage= lazyWithRetry(() => import('./pages/RevisionEnginePage'));
const MedicalLibraryPage = lazyWithRetry(() => import('./pages/MedicalLibraryPage'));
const LibraryPlayerPage  = lazyWithRetry(() => import('./pages/LibraryPlayerPage'));
const CommunityHubPage  = lazyWithRetry(() => import('./pages/CommunityHubPage'));
const NotificationsPage = lazyWithRetry(() => import('./pages/NotificationsPage'));
const BookmarksPage     = lazyWithRetry(() => import('./pages/BookmarksPage'));
const LearningHubPage   = lazyWithRetry(() => import('./pages/LearningHubPage'));
const AdminPage         = lazyWithRetry(() => import('./pages/AdminPage'));
const ResumeBuilderPage = lazyWithRetry(() => import('./pages/ResumeBuilderPage'));
const PublicResumeSharePage = lazyWithRetry(() => import('./pages/PublicResumeSharePage'));

// ── Prefetch lightweight core page shells in background (skip heavy data chunks & Data Saver) ──
function usePrefetchAllPages() {
  useEffect(() => {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn?.saveData || conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g') {
      return;
    }
    const prefetch = () => {
      import('./pages/LoginPage');
      import('./pages/HomePage');
      import('./pages/CoursePage');
      import('./pages/ProfilePage');
      import('./pages/SubscribePage');
      import('./pages/MedicalLibraryPage');
      import('./pages/BookmarksPage');
      import('./pages/LeaderboardPage');
    };
    // Use requestIdleCallback so prefetch never blocks main thread
    if ('requestIdleCallback' in window) {
      requestIdleCallback(prefetch, { timeout: 3000 });
    } else {
      setTimeout(prefetch, 2000);
    }
  }, []);
}

// Lightweight spinner shown while a lazy chunk loads
const PageLoader = () => (
  <div style={{
    display: 'flex', justifyContent: 'center', alignItems: 'center',
    minHeight: '80vh'
  }}>
    <div style={{
      width: 36, height: 36,
      border: '3px solid #E0E7FF',
      borderTopColor: '#4F46E5',
      borderRadius: '50%',
      animation: 'spin 0.7s linear infinite'
    }} />
  </div>
);

export default function App() {
  usePrefetchAllPages();
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('samu_theme');
      document.documentElement.classList.toggle('dark', savedTheme === 'dark');
    } catch {}
  }, []);
  return (
    <AuthProvider>
      <BookmarkProvider>
        <HashRouter>
        <ScrollToTop />
        <RecoveryRedirect />
        <WelcomeModal />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public */}
            <Route path="/"         element={<LandingPage />} />
            <Route path="/login"    element={<LoginPage />} />
            <Route path="/register" element={<Navigate to="/login?mode=signup" replace />} />
            <Route path="/resume/share/:token" element={<PublicResumeSharePage />} />

            {/* Protected */}
            <Route path="/home"             element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
            <Route path="/course/:courseId" element={<ProtectedRoute><CoursePage /></ProtectedRoute>} />
            <Route path="/subject/:subjectId" element={<ProtectedRoute><SubjectPage /></ProtectedRoute>} />
            <Route path="/quiz"             element={<ProtectedRoute><QuizPage /></ProtectedRoute>} />
            <Route path="/battle"           element={<ProtectedRoute><BattlePage /></ProtectedRoute>} />
            <Route path="/leaderboard"      element={<ProtectedRoute><LeaderboardPage /></ProtectedRoute>} />
            <Route path="/results"          element={<ProtectedRoute><ExamResultPage /></ProtectedRoute>} />
            <Route path="/ask-ai"           element={<ProtectedRoute><AskAIPage /></ProtectedRoute>} />
            <Route path="/help"             element={<ProtectedRoute><HelpDeskPage /></ProtectedRoute>} />
            <Route path="/guidance"         element={<ProtectedRoute><GuidancePage /></ProtectedRoute>} />
            <Route path="/profile"          element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/profile/resume"   element={<ProtectedRoute><ResumeBuilderPage /></ProtectedRoute>} />
            <Route path="/subscribe"        element={<ProtectedRoute><SubscribePage /></ProtectedRoute>} />
            <Route path="/drugs"            element={<ProtectedRoute><DrugReferencePage /></ProtectedRoute>} />
            <Route path="/clinical-case"    element={<ProtectedRoute><ClinicalCasePage /></ProtectedRoute>} />
            <Route path="/revision"         element={<ProtectedRoute><RevisionEnginePage /></ProtectedRoute>} />
            <Route path="/telegram-media"   element={<ProtectedRoute><MedicalLibraryPage /></ProtectedRoute>} />
            <Route path="/library"          element={<ProtectedRoute><MedicalLibraryPage /></ProtectedRoute>} />
            <Route path="/library/watch/:resourceId" element={<ProtectedRoute><LibraryPlayerPage /></ProtectedRoute>} />
            <Route path="/community"        element={<ProtectedRoute><CommunityHubPage /></ProtectedRoute>} />
            <Route path="/notifications"    element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
            <Route path="/bookmarks"        element={<ProtectedRoute><BookmarksPage /></ProtectedRoute>} />
            <Route path="/learning-hub"     element={<ProtectedRoute><LearningHubPage /></ProtectedRoute>} />
            <Route path="/admin"            element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        </HashRouter>
      </BookmarkProvider>
    </AuthProvider>
  );
}
