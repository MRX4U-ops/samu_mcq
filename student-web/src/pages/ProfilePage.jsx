import { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { getStats as getRevisionStats, getWeakSubjects } from '../lib/revisionEngine';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import WinnerCertificate from '../components/WinnerCertificate';
import { ALL_SUBJECTS } from '../data/subjectData';
import {
  ChevronLeft, User, Mail, Shield, Calendar, LogOut,
  CheckCircle, Crown, Clock, BookOpen, Brain,
  Trophy, Flame, BarChart2, ArrowRight, Bell,
  Lock, Zap, Target, Award, ChevronRight,
  KeyRound, Check, AlertCircle, Eye, EyeOff, Camera,
  Phone, Hash, GraduationCap, MonitorSmartphone, Trash2,
  Send, MessageCircle, Megaphone, RefreshCw, Ticket, Stethoscope, FileCheck2, Sparkles
} from 'lucide-react';
import styles from './ProfilePage.module.css';

const SUBJECT_TITLE_MAP = Object.fromEntries(ALL_SUBJECTS.map((s) => [s.id, s.title]));
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatAttemptTitle(att) {
  const subj = att?.subject_title || SUBJECT_TITLE_MAP[att?.subject_id] || (UUID_RE.test(String(att?.subject_id || '')) ? '' : att?.subject_id);
  const top = att?.topic_title || (UUID_RE.test(String(att?.topic_id || '')) ? '' : att?.topic_id);
  if (subj && top && subj !== top) return `${subj} • ${top}`;
  return subj || top || 'Practice Quiz';
}

function fixMaintenanceTypo(text) {
  return String(text || '').replace(/MAINTANANCE/gi, (m) => (m === m.toUpperCase() ? 'MAINTENANCE' : 'Maintenance'));
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';
const DEVICE_SESSION_KEY = 'samu_device_session_id';

const QUICK_LINKS = [
  { icon: BookOpen, color: '#3B82F6', bg: '#EFF6FF', label: 'Browse Courses',  to: '/home' },
  { icon: Brain,    color: '#8B5CF6', bg: '#F5F3FF', label: 'AI Assistant',    to: '/ask-ai' },
  { icon: Trophy,   color: '#F59E0B', bg: '#FFFBEB', label: 'Leaderboard',     to: '/leaderboard' },
  { icon: Target,   color: '#10B981', bg: '#F0FDF4', label: 'Battle Mode',     to: '/battle' },
  { icon: Zap,      color: '#EF4444', bg: '#FFF1F2', label: 'Revision Engine', to: '/revision' },
  { icon: Bell,     color: '#06B6D4', bg: '#ECFEFF', label: 'Plans & Billing', to: '/subscribe' },
];

const STATUS_BADGE_MAP = {
  ACTIVE:               { label: 'ACTIVE',               bg: 'rgba(16,185,129,0.12)', color: '#059669', border: 'rgba(16,185,129,0.3)' },
  PAYMENT_VERIFICATION: { label: 'UNDER VERIFICATION',   bg: 'rgba(245,158,11,0.14)', color: '#B45309', border: 'rgba(245,158,11,0.35)' },
  PENDING_PAYMENT:      { label: 'PENDING PAYMENT',      bg: 'rgba(59,130,246,0.12)', color: '#1D4ED8', border: 'rgba(59,130,246,0.3)' },
  EXPIRED:              { label: 'EXPIRED',              bg: 'rgba(239,68,68,0.12)',  color: '#DC2626', border: 'rgba(239,68,68,0.3)' },
  REJECTED:             { label: 'PAYMENT REJECTED',     bg: 'rgba(239,68,68,0.12)',  color: '#DC2626', border: 'rgba(239,68,68,0.3)' },
  SUSPENDED:            { label: 'SUSPENDED',            bg: 'rgba(225,29,72,0.12)',  color: '#BE123C', border: 'rgba(225,29,72,0.3)' },
  CANCELLED:            { label: 'CANCELLED',            bg: 'rgba(107,114,128,0.12)',color: '#4B5563', border: 'rgba(107,114,128,0.3)' },
  FREE:                 { label: 'FREE PLAN',            bg: 'rgba(100,116,139,0.12)',color: '#475569', border: 'rgba(100,116,139,0.25)' },
};

export default function ProfilePage() {
  const { user, profile, subscription, subscriptionState, isSubscribed, signOut, updatePassword, reauthenticateForPassword, updateUserProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSection = searchParams.get('section') || '';
  const openSection = (id) => {
    setSearchParams({ section: id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const closeSection = () => {
    setSearchParams({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [loggingOut, setLoggingOut] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const fileInputRef = useRef(null);

  const isSuper = user?.email?.toLowerCase() === 'mohd6396889713@gmail.com' || profile?.role === 'admin' || profile?.isSuperAdmin;
  const currentName = user?.user_metadata?.full_name || profile?.name || (isSuper ? 'Sameer Ahmad' : (profile?.full_name || user?.email?.split('@')[0] || 'Student'));
  const avatarUrl = user?.user_metadata?.avatar_url || profile?.avatar_url || '';
  const hasChangedName = Boolean(user?.user_metadata?.name_changed || profile?.name_changed);

  // Full Profile Dashboard Data from Backend
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [fullData, setFullData] = useState(null);

  // 1. Personal Details Form State
  const [editName, setEditName] = useState(currentName);
  const [phone, setPhone] = useState(profile?.phone || user?.user_metadata?.phone || '');
  const [hemisId, setHemisId] = useState(profile?.hemis_id || user?.user_metadata?.hemis_id || '');
  const [courseYear, setCourseYear] = useState(profile?.course_year || user?.user_metadata?.course_year || '');
  const [semester, setSemester] = useState(profile?.semester || user?.user_metadata?.semester || '');
  const [editingDetails, setEditingDetails] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // 4. Device Management State
  const [deviceLoading, setDeviceLoading] = useState(false);
  const [deviceMsg, setDeviceMsg] = useState('');
  const currentLocalSid = (() => {
    try { return localStorage.getItem(DEVICE_SESSION_KEY) || ''; } catch { return ''; }
  })();

  // 5. Help Desk Quick Ticket State
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketCategory, setTicketCategory] = useState('General Support');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketMsg, setTicketMsg] = useState('');
  const [ticketErr, setTicketErr] = useState('');

  // 6. Notifications State
  const [notifLoading, setNotifLoading] = useState(false);

  // Certificates State (Quiz Battle Rank #1 Winner Certificates)
  const [certificates, setCertificates] = useState([]);
  const [selectedCert, setSelectedCert] = useState(null);

  // Clinical Case Progress & Achievements
  const [clinicalProgress, setClinicalProgress] = useState(null);
  // My Rankings (Global Rankings integration)
  const [myRankings, setMyRankings] = useState(null);

  // 7. Security / Password Change State
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError, setPwError] = useState('');

  const getToken = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  };

  const loadFullProfile = useCallback(async () => {
    if (!user?.id) return;
    setDashboardLoading(true);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${API_BASE_URL}/api/users/profile/full`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setFullData(data);
        if (data?.personal) {
          setPhone(data.personal.phone || '');
          setHemisId(data.personal.hemisId || '');
          setCourseYear(data.personal.courseYear || '');
          setSemester(data.personal.semester || '');
        }
      }
      const certRes = await fetch(`${API_BASE_URL}/api/battle/certificates`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (certRes.ok) {
        const certJson = await certRes.json();
        setCertificates(certJson.certificates || []);
      }
      const clinRes = await fetch(`${API_BASE_URL}/api/clinical-cases/my/progress`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (clinRes.ok) {
        setClinicalProgress(await clinRes.json());
      }
      const rankRes = await fetch(`${API_BASE_URL}/api/leaderboard/my-rankings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (rankRes.ok) {
        setMyRankings(await rankRes.json());
      }
    } catch (e) {
      console.warn('Profile full load warning:', e.message);
    } finally {
      setDashboardLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    Promise.resolve().then(() => loadFullProfile());
  }, [loadFullProfile]);

  // Avatar Upload
  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setProfileErr('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }
    setProfileErr('');
    setProfileSaving(true);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          const size = 240;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          await updateUserProfile({ avatarUrl: compressed });
          setProfileMsg('Profile photo updated!');
          setTimeout(() => setProfileMsg(''), 4000);
        } catch (err) {
          setProfileErr(err.message || 'Failed to upload profile photo.');
        } finally {
          setProfileSaving(false);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  // 1-Time Name Change
  const handleOneTimeNameChange = async (e) => {
    e.preventDefault();
    if (hasChangedName) return;
    const trimmed = editName.trim();
    if (trimmed.length < 2) {
      setProfileErr('Please enter at least 2 characters for your name.');
      return;
    }
    setProfileErr('');
    setProfileMsg('');
    setProfileSaving(true);
    try {
      await updateUserProfile({ fullName: trimmed, markNameChanged: true });
      setProfileMsg('Name updated! (1-time name change is now locked.)');
      setTimeout(() => setProfileMsg(''), 5000);
    } catch (err) {
      setProfileErr(err.message || 'Failed to update name.');
    } finally {
      setProfileSaving(false);
    }
  };

  // Save Mobile, HEMIS ID, Course Year, Semester
  const handleSavePersonalDetails = async (e) => {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    setProfileSaving(true);
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE_URL}/api/users/profile/details`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ phone, hemisId, courseYear, semester }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save details');
      setProfileMsg('Personal details updated successfully!');
      setEditingDetails(false);
      await loadFullProfile();
      setTimeout(() => setProfileMsg(''), 4000);
    } catch (err) {
      setProfileErr(err.message || 'Failed to update personal details.');
    } finally {
      setProfileSaving(false);
    }
  };

  // Device Actions
  const handleRemoveDevice = async (deviceId) => {
    setDeviceLoading(true);
    setDeviceMsg('');
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE_URL}/api/users/devices/${encodeURIComponent(deviceId)}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Failed to remove device session');
      if (deviceId === currentLocalSid) {
        await handleLogout();
        return;
      }
      setDeviceMsg('Device session removed.');
      await loadFullProfile();
    } catch (err) {
      setDeviceMsg(err.message);
    } finally {
      setDeviceLoading(false);
    }
  };

  const handleLogoutOtherDevices = async () => {
    setDeviceLoading(true);
    setDeviceMsg('');
    try {
      const token = await getToken();
      const res = await fetch(`${API_BASE_URL}/api/users/devices/logout-all`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ keepSessionId: currentLocalSid }),
      });
      if (!res.ok) throw new Error('Failed to sign out other devices');
      setDeviceMsg('All other device sessions signed out.');
      await loadFullProfile();
    } catch (err) {
      setDeviceMsg(err.message);
    } finally {
      setDeviceLoading(false);
    }
  };

  // Support Ticket Submit
  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    if (!ticketTitle.trim() || !ticketDesc.trim()) {
      setTicketErr('Please enter both a subject and message.');
      return;
    }
    setTicketSubmitting(true);
    setTicketErr('');
    setTicketMsg('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API_BASE_URL}/api/support/ticket`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          title: ticketTitle.trim(),
          category: ticketCategory,
          description: ticketDesc.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to submit support ticket');
      setTicketMsg('Support ticket submitted! Our team will respond shortly.');
      setTicketTitle('');
      setTicketDesc('');
      await loadFullProfile();
      setTimeout(() => setTicketMsg(''), 4000);
    } catch (err) {
      setTicketErr(err.message || 'Could not submit ticket.');
    } finally {
      setTicketSubmitting(false);
    }
  };

  // Mark Notification(s) Read
  const handleMarkNotificationsRead = async (notificationId = null) => {
    setNotifLoading(true);
    try {
      const token = await getToken();
      await fetch(`${API_BASE_URL}/api/users/notifications/read`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(notificationId ? { notificationId } : {}),
      });
      await loadFullProfile();
    } catch { /* ignore */ }
    finally {
      setNotifLoading(false);
    }
  };

  const [needsReauthOtp, setNeedsReauthOtp] = useState(false);
  const [reauthOtp, setReauthOtp] = useState('');

  // Update Password
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (newPassword.length < 6) {
      setPwError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    if (needsReauthOtp && reauthOtp.trim().length < 6) {
      setPwError('Please enter the 6-digit OTP sent to your email.');
      return;
    }
    setPwLoading(true);
    try {
      await updatePassword(newPassword, needsReauthOtp ? reauthOtp.trim() : undefined);
      setPwSuccess('Password successfully updated!');
      setNewPassword('');
      setConfirmNewPassword('');
      setNeedsReauthOtp(false);
      setReauthOtp('');
      setTimeout(() => setPwSuccess(''), 5000);
    } catch (err) {
      const msg = String(err?.message || '');
      if (!needsReauthOtp && /reauth|nonce/i.test(msg)) {
        try {
          await reauthenticateForPassword();
          setNeedsReauthOtp(true);
          setPwSuccess('Verification OTP sent to your email! Enter the 6-digit code below and click Update Password.');
        } catch (reauthErr) {
          setPwError(reauthErr?.message || 'Failed to send verification OTP. Please wait ~60s and try again.');
        }
      } else {
        setPwError(msg || 'Failed to update password.');
      }
    } finally {
      setPwLoading(false);
    }
  };

  const name = currentName;
  const email = fullData?.personal?.email || user?.email || (isSuper ? 'mohd6396889713@gmail.com' : '');
  const role = isSuper ? 'Super Admin' : (profile?.role || 'student');
  const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || 'S';

  const subInfo = fullData?.subscription || subscriptionState;
  const effectiveSubStatus = isSuper ? 'ACTIVE' : (subInfo?.status || (isSubscribed ? 'ACTIVE' : 'FREE'));
  const badgeStyle = STATUS_BADGE_MAP[effectiveSubStatus] || STATUS_BADGE_MAP.FREE;

  const daysLeft = isSuper
    ? 3650
    : (subInfo?.remainingDays ?? (subscription?.end_date ? Math.max(0, Math.ceil((new Date(subscription.end_date) - new Date()) / 86400000)) : null));

  const rawStartDate = subInfo?.startDate || subscription?.start_date;
  const rawEndDate = subInfo?.endDate || subscription?.end_date;

  const subStart = isSuper
    ? 'Permanent'
    : (rawStartDate ? new Date(rawStartDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null);

  const subEnd = isSuper
    ? 'Lifetime VIP'
    : (rawEndDate ? new Date(rawEndDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null);

  const totalDays = rawStartDate && rawEndDate
    ? Math.max(1, Math.ceil((new Date(rawEndDate) - new Date(rawStartDate)) / 86400000))
    : null;
  const usedDays = totalDays && daysLeft !== null ? Math.max(0, totalDays - daysLeft) : null;
  const progressPct = totalDays ? Math.max(0, Math.min(100, (usedDays / totalDays) * 100)) : 0;

  // Combined Learning Progress & Quiz Performance
  const localRev = getRevisionStats();
  const weakSubjects = getWeakSubjects().slice(0, 3);
  const backendProg = fullData?.progress || {};
  const totalAttempted = Math.max(backendProg.totalAttempted || 0, localRev.total || 0);
  const totalCorrect = Math.max(backendProg.totalCorrect || 0, localRev.correct || 0);
  const totalWrong = Math.max(backendProg.totalWrong || 0, localRev.wrong || 0);
  const accuracyPct = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : (backendProg.accuracy || 0);
  const currentStreak = backendProg.currentStreak || 0;
  const monthlyPoints = backendProg.monthlyPoints || 0;
  const recentAttempts = backendProg.recentAttempts || [];

  const devices = fullData?.devices || [];
  const tickets = fullData?.tickets || [];
  const notifications = fullData?.notifications || [];
  const unreadNotifCount = notifications.filter(n => !n.is_read).length;
  const announcement = fullData?.announcement || '';

  const handleLogout = async () => {
    setLoggingOut(true);
    await signOut();
    navigate('/login');
  };

  const handleSignOutAll = async () => {
    setLoggingOut(true);
    try {
      const token = await getToken();
      if (token) {
        await fetch(`${API_BASE_URL}/api/users/devices/logout-all`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({}),
        });
      }
    } catch { /* ignore */ }
    await signOut();
    navigate('/login');
  };

  const SECTION_TITLES = {
    personal: '1. Personal Account Details',
    subscription: '2. Subscription Status & Expiry',
    progress: '3. Learning Progress & Quiz Performance',
    clinical: 'Clinical Case Progress & Achievements',
    rankings: 'My Rankings',
    certificates: `Certificates (${certificates.length})`,
    devices: '4. Device Management',
    help: '5. Help Desk & Support',
    notifications: '6. Notifications & Announcements',
    security: 'Security & Password',
  };

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>

        {activeSection ? (
          <div className={styles.sectionBackBar}>
            <button type="button" onClick={closeSection} className={styles.sectionBackBtn}>
              <ChevronLeft size={16} />
              <span>Back to My Profile</span>
            </button>
            <h1 className={styles.title} style={{ fontSize: 20, margin: 0 }}>
              {SECTION_TITLES[activeSection] || 'Profile Section'}
            </h1>
            <button
              type="button"
              onClick={loadFullProfile}
              disabled={dashboardLoading}
              style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 10, border: '1px solid rgba(99,102,241,0.2)', background: 'rgba(99,102,241,0.06)', color: '#4F46E5', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              title="Refresh profile data"
            >
              <RefreshCw size={14} className={dashboardLoading ? styles.spin : ''} />
              <span>Sync</span>
            </button>
          </div>
        ) : (
          <>
        {/* ── Header ── */}
        <div className={styles.header}>
          <Link to="/home" className={styles.backBtn}>
            <ChevronLeft size={18} />
            <span>Back</span>
          </Link>
          <h1 className={styles.title}>My Profile</h1>
          <button
            type="button"
            onClick={loadFullProfile}
            disabled={dashboardLoading}
            style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 10, border: '1px solid rgba(99,102,241,0.2)', background: 'rgba(99,102,241,0.06)', color: '#4F46E5', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
            title="Refresh profile data"
          >
            <RefreshCw size={14} className={dashboardLoading ? styles.spin : ''} />
            <span>Sync</span>
          </button>
        </div>

        {/* ── Profile Navigation Tabs (Profile | Resume [AI]) ── */}
        <div
          role="navigation"
          aria-label="Profile sections"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 18,
            padding: 6,
            borderRadius: 14,
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            boxShadow: '0 4px 12px -6px rgba(15, 23, 42, 0.08)',
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 10,
              background: 'linear-gradient(135deg, #0E6BA8, #0D9488)',
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            <User size={15} /> Profile Overview
          </span>

          <Link
            to="/profile/resume"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '8px 14px',
              borderRadius: 10,
              background: '#F0FDFA',
              border: '1px solid #5EEAD4',
              color: '#0F766E',
              textDecoration: 'none',
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            <FileCheck2 size={15} color="#0D9488" />
            <span>Resume</span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 900,
                padding: '2px 7px',
                borderRadius: 999,
                background: 'linear-gradient(135deg, #0D3B66, #0D9488)',
                color: '#FFFFFF',
                letterSpacing: '0.04em',
              }}
            >
              AI
            </span>
            <ArrowRight size={14} color="#0D9488" />
          </Link>
        </div>

        {/* ── Unified Flagship Profile & Super Admin Hero Banner ── */}
        <section className={styles.heroBanner}>
          <div className={styles.heroGridOverlay} />
          <div className={styles.heroMainRow}>
            <div className={styles.heroLeftVisual}>
              <div className={styles.heroShieldBadge} aria-hidden="true">
                <Stethoscope size={24} color="#5EEAD4" />
                <span style={{ fontSize: 9, fontWeight: 900, letterSpacing: '0.08em', color: '#E0F2FE', marginTop: 3 }}>
                  MD ID
                </span>
              </div>

              <div className={styles.heroAvatarWrap}>
                <div
                  className={styles.heroAvatarCircle}
                  onClick={() => fileInputRef.current?.click()}
                  title="Click to change profile photo"
                >
                  {avatarUrl && !avatarFailed ? (
                    <img
                      src={avatarUrl}
                      alt={name}
                      onError={() => setAvatarFailed(true)}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    initials
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={profileSaving}
                  className={styles.heroPhotoPill}
                >
                  <Camera size={12} />
                  <span>{profileSaving ? 'Saving...' : 'Change Photo'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => { setAvatarFailed(false); handleAvatarUpload(e); }}
                  style={{ display: 'none' }}
                />
              </div>
            </div>

            <div className={styles.heroIdentityCol}>
              <div className={styles.heroNameRow}>
                <h2 className={styles.heroName}>{name}</h2>
                {isSuper ? (
                  <span className={styles.superAdminBadge}>★ SUPER ADMIN</span>
                ) : role === 'admin' && (
                  <span className={styles.adminBadge}><Shield size={12} /> Admin</span>
                )}
              </div>
              <p className={styles.heroEmail}><Mail size={14} /> {email}</p>

              {isSuper && (
                <div className={styles.heroAdminActions}>
                  <Link to="/admin" className={styles.heroAdminPrimaryBtn}>
                    <Zap size={15} /> Open Admin Control Panel <ArrowRight size={14} />
                  </Link>
                  <Link to="/home" className={styles.heroAdminSecondaryBtn}>
                    <BookOpen size={15} /> Student Mode View
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className={styles.heroStatStrip}>
            <div className={styles.heroStatTile}>
              <span className={styles.heroStatVal}>{courseYear || 'SAMU'}</span>
              <span className={styles.heroStatLabel}>{courseYear ? 'Course Year' : 'University'}</span>
            </div>
            <div className={styles.heroStatTile}>
              <span className={styles.heroStatVal}>{isSuper ? 'Super Admin' : (hemisId || role)}</span>
              <span className={styles.heroStatLabel}>{isSuper ? 'Account Type' : (hemisId ? 'HEMIS ID' : 'Account Type')}</span>
            </div>
            <div className={styles.heroStatTile}>
              <span className={styles.heroStatVal}>{isSuper ? '✓ Lifetime VIP' : effectiveSubStatus}</span>
              <span className={styles.heroStatLabel}>Subscription</span>
            </div>
          </div>
        </section>

        {/* ── AI Medical CV & Resume Studio Card (Prominent Profile Placement) ── */}
        <div
          style={{
            background: 'linear-gradient(135deg, #0D3B66 0%, #0D9488 100%)',
            borderRadius: 18,
            padding: '20px 22px',
            marginBottom: 20,
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            boxShadow: '0 10px 28px -10px rgba(13, 148, 136, 0.38)',
            border: '1px solid rgba(94, 234, 212, 0.28)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, minWidth: 240 }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: 'rgba(255, 255, 255, 0.16)',
                border: '1px solid rgba(255, 255, 255, 0.28)',
                boxShadow: '0 0 18px rgba(94, 234, 212, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                position: 'relative',
              }}
            >
              <FileCheck2 size={24} color="#5EEAD4" />
              <Sparkles size={12} color="#FDE68A" style={{ position: 'absolute', top: 5, right: 5 }} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 18, fontWeight: 800, color: '#FFFFFF', letterSpacing: '-0.01em' }}>
                  AI Medical CV &amp; Resume Builder
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 900,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(251, 191, 36, 0.2)',
                    border: '1px solid rgba(252, 211, 77, 0.4)',
                    color: '#FDE68A',
                  }}
                >
                  AI COPILOT
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#E0F2FE', lineHeight: 1.45 }}>
                Create ATS-friendly MBBS, USMLE, PLAB &amp; clinical rotation CVs in English, Hindi, Hinglish, Urdu or Russian. Export PDF &amp; DOCX.
              </p>
            </div>
          </div>

          <Link
            to="/profile/resume"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '10px 20px',
              borderRadius: 12,
              background: '#FFFFFF',
              color: '#0A3154',
              fontSize: 13,
              fontWeight: 800,
              textDecoration: 'none',
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.15)',
              whiteSpace: 'nowrap',
            }}
          >
            <span>Open Resume Studio</span>
            <ArrowRight size={15} color="#0D9488" />
          </Link>
        </div>

        {/* ── Compact Profile Section Menu ── */}
        <div className={styles.menuGrid}>
          {[
            {
              id: 'personal',
              icon: User,
              iconColor: '#2563EB',
              iconBg: '#EFF6FF',
              title: '1. Personal Account Details',
              sub: `${name} · ${courseYear || 'Set year & HEMIS ID'}`,
              badge: editingDetails ? 'Editing' : null,
              badgeBg: '#EEF2FF',
              badgeColor: '#1E40AF',
            },
            {
              id: 'subscription',
              icon: Crown,
              iconColor: '#D97706',
              iconBg: '#FFFBEB',
              title: '2. Subscription Status & Expiry',
              sub: isSuper ? 'Super Admin Lifetime VIP' : (subInfo?.planName || 'Manage plan & billing'),
              badge: badgeStyle.label,
              badgeBg: badgeStyle.bg,
              badgeColor: badgeStyle.color,
            },
            {
              id: 'progress',
              icon: BarChart2,
              iconColor: '#7C3AED',
              iconBg: '#F5F3FF',
              title: '3. Learning Progress & Quizzes',
              sub: `${totalAttempted} Attempted · ${accuracyPct}% Accuracy · ${monthlyPoints} pts`,
            },
            {
              id: 'clinical',
              icon: Stethoscope,
              iconColor: '#0F766E',
              iconBg: '#F0FDFA',
              title: 'Clinical Case Progress',
              sub: clinicalProgress
                ? `${clinicalProgress.totalCompleted}/${clinicalProgress.totalAttempted} Cases · ${clinicalProgress.averageAccuracy}% Avg`
                : 'Case of the Day tracker',
            },
            {
              id: 'rankings',
              icon: Trophy,
              iconColor: '#D97706',
              iconBg: '#FEFCE8',
              title: 'My Rankings',
              sub: myRankings?.globalRank ? `Global #${myRankings.globalRank} · ${myRankings.totalPoints || 0} pts` : 'View global & weekly rankings',
            },
            {
              id: 'certificates',
              icon: Award,
              iconColor: '#EA580C',
              iconBg: '#FFF7ED',
              title: 'Certificates',
              sub: certificates.length > 0 ? `${certificates.length} Battle Winner Certificate${certificates.length === 1 ? '' : 's'}` : 'Win Rank #1 in Battle Mode',
              badge: certificates.length > 0 ? `${certificates.length}` : null,
              badgeBg: '#FEF3C7',
              badgeColor: '#92400E',
            },
            {
              id: 'devices',
              icon: MonitorSmartphone,
              iconColor: '#0284C7',
              iconBg: '#E0F2FE',
              title: '4. Device Management',
              sub: `${devices.length} Active Session${devices.length === 1 ? '' : 's'} (Single-Device Lock)`,
            },
            {
              id: 'help',
              icon: Ticket,
              iconColor: '#E11D48',
              iconBg: '#FFF1F2',
              title: '5. Help Desk & Support',
              sub: tickets.length > 0 ? `${tickets.length} Support Ticket${tickets.length === 1 ? '' : 's'} · Telegram @mrx4u` : 'Submit ticket or contact @mrx4u',
              badge: tickets.length > 0 ? `${tickets.length}` : null,
              badgeBg: '#FFE4E6',
              badgeColor: '#BE123C',
            },
            {
              id: 'notifications',
              icon: Bell,
              iconColor: '#D97706',
              iconBg: '#FFFBEB',
              title: '6. Notifications & Announcements',
              sub: announcement ? fixMaintenanceTypo(announcement) : `${notifications.length} Notification${notifications.length === 1 ? '' : 's'}`,
              badge: unreadNotifCount > 0 ? `${unreadNotifCount} Unread` : null,
              badgeBg: '#FEF3C7',
              badgeColor: '#B45309',
            },
            {
              id: 'security',
              icon: KeyRound,
              iconColor: '#0EA5E9',
              iconBg: '#F0F9FF',
              title: 'Security & Password',
              sub: 'Update account password securely',
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openSection(item.id)}
              className={styles.menuCard}
            >
              <div className={styles.menuIconBox} style={{ background: item.iconBg }}>
                <item.icon size={20} color={item.iconColor} />
              </div>
              <div className={styles.menuTextCol}>
                <div className={styles.menuTitleRow}>
                  <span className={styles.menuTitle}>{item.title}</span>
                  {item.badge && (
                    <span
                      className={styles.menuBadge}
                      style={{ background: item.badgeBg, color: item.badgeColor }}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <div className={styles.menuSub}>{item.sub}</div>
              </div>
              <ChevronRight size={18} color="#94A3B8" style={{ flexShrink: 0 }} />
            </button>
          ))}
        </div>

        {/* ── Quick Access & 7. Secure Logout ── */}
        <div className={styles.twoColGrid}>
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <Zap size={18} color="#0D9488" />
              <span>Quick Access</span>
            </div>
            <div className={styles.quickGrid}>
              {QUICK_LINKS.map((ql) => (
                <Link key={ql.label} to={ql.to} className={styles.quickItem}>
                  <div className={styles.quickIcon} style={{ background: ql.bg }}>
                    <ql.icon size={20} color={ql.color} />
                  </div>
                  <span className={styles.quickLabel}>{ql.label}</span>
                  <ChevronRight size={14} color="#94A3B8" />
                </Link>
              ))}
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <LogOut size={18} color="#EF4444" />
              <span>7. Secure Logout</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className={styles.logoutBtn} style={{ marginTop: 0 }} onClick={handleLogout} disabled={loggingOut}>
                <LogOut size={18} />
                <span>{loggingOut ? 'Signing out...' : 'Sign Out This Device'}</span>
              </button>
              <button
                type="button"
                onClick={handleSignOutAll}
                disabled={loggingOut}
                style={{
                  width: '100%', padding: 15, borderRadius: 18,
                  border: '1.5px solid #CBD5E1', background: '#F8FAFC', color: '#334155',
                  fontSize: 14, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                }}
              >
                <Shield size={16} />
                <span>Sign Out All Devices</span>
              </button>
            </div>
          </div>
        </div>
          </>
        )}

        {/* ═══════════════════════════════════════════════════════
            1. PERSONAL ACCOUNT DETAILS (DEDICATED SCREEN)
           ═══════════════════════════════════════════════════════ */}
        {activeSection === 'personal' && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <User size={18} color="#3B82F6" />
            <span>1. Personal Account Details</span>
            <button
              type="button"
              onClick={() => setEditingDetails((v) => !v)}
              style={{
                marginLeft: 'auto', padding: '4px 12px', borderRadius: 999,
                border: '1px solid #CBD5E1', background: editingDetails ? '#EEF2FF' : '#F8FAFC',
                color: '#1E40AF', fontSize: 11, fontWeight: 800, cursor: 'pointer'
              }}
            >
              {editingDetails ? 'Cancel' : 'Edit Details'}
            </button>
          </div>

          {profileMsg && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 12, background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', fontSize: 13, fontWeight: 600, marginBottom: 14 }}>
              <Check size={16} /> <span>{profileMsg}</span>
            </div>
          )}
          {profileErr && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 12, background: '#FEF2F2', color: '#991B1B', border: '1px solid #FECACA', fontSize: 13, fontWeight: 600, marginBottom: 14 }}>
              <AlertCircle size={16} /> <span>{profileErr}</span>
            </div>
          )}

          {/* 1-Time Name Change Control */}
          {!hasChangedName && (
            <form onSubmit={handleOneTimeNameChange} style={{ marginBottom: 16, padding: 12, borderRadius: 14, background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#0F172A', marginBottom: 6 }}>
                Full Name (Can be updated ONE TIME only)
              </label>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={editName}
                  disabled={profileSaving}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Enter your full name"
                  style={{ flex: 1, minWidth: 200, padding: '8px 12px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13.5, fontWeight: 600 }}
                />
                <button
                  type="submit"
                  disabled={profileSaving}
                  style={{ padding: '8px 16px', borderRadius: 10, border: 'none', background: '#2563EB', color: '#fff', fontWeight: 800, fontSize: 12.5, cursor: 'pointer' }}
                >
                  Save Name (1-Time)
                </button>
              </div>
            </form>
          )}

          {editingDetails ? (
            <form onSubmit={handleSavePersonalDetails} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Mobile Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 / +91 XXXXX XXXXX"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13.5, fontWeight: 600 }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 4 }}>HEMIS ID</label>
                <input
                  type="text"
                  value={hemisId}
                  onChange={(e) => setHemisId(e.target.value)}
                  placeholder="e.g. 394211100123"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13.5, fontWeight: 600 }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Course Year</label>
                <select
                  value={courseYear}
                  onChange={(e) => setCourseYear(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13.5, fontWeight: 600, background: '#fff' }}
                >
                  <option value="">Select Year</option>
                  {['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', '6th Year'].map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 4 }}>Semester</label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13.5, fontWeight: 600, background: '#fff' }}
                >
                  <option value="">Select Semester</option>
                  {Array.from({ length: 12 }, (_, i) => `Semester ${i + 1}`).map((sem) => (
                    <option key={sem} value={sem}>{sem}</option>
                  ))}
                </select>
              </div>
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
                <button
                  type="submit"
                  disabled={profileSaving}
                  style={{ padding: '10px 20px', borderRadius: 10, border: 'none', background: '#1D4ED8', color: '#fff', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
                >
                  {profileSaving ? 'Saving...' : 'Save Personal Details'}
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className={styles.detailRow}>
                <div className={styles.detailLeft}>
                  <div className={styles.detailIcon} style={{ background: '#EFF6FF' }}><User size={15} color="#3B82F6" /></div>
                  <span className={styles.detailLabel}>Full Name</span>
                </div>
                <span className={styles.detailValue}>
                  {name} {hasChangedName && <span style={{ fontSize: 11, color: '#B45309' }}>🔒</span>}
                </span>
              </div>
              <div className={styles.divider} />
              <div className={styles.detailRow}>
                <div className={styles.detailLeft}>
                  <div className={styles.detailIcon} style={{ background: '#ECFDF5' }}><Phone size={15} color="#10B981" /></div>
                  <span className={styles.detailLabel}>Mobile Number</span>
                </div>
                <span className={styles.detailValue}>{phone || 'Not set (click Edit Details)'}</span>
              </div>
              <div className={styles.divider} />
              <div className={styles.detailRow}>
                <div className={styles.detailLeft}>
                  <div className={styles.detailIcon} style={{ background: '#F5F3FF' }}><Mail size={15} color="#8B5CF6" /></div>
                  <span className={styles.detailLabel}>Email Address</span>
                </div>
                <span className={styles.detailValue} style={{ maxWidth: 240, textAlign: 'right', wordBreak: 'break-all', fontSize: 13 }}>{email}</span>
              </div>
              <div className={styles.divider} />
              <div className={styles.detailRow}>
                <div className={styles.detailLeft}>
                  <div className={styles.detailIcon} style={{ background: '#FFFBEB' }}><Hash size={15} color="#F59E0B" /></div>
                  <span className={styles.detailLabel}>HEMIS ID</span>
                </div>
                <span className={styles.detailValue}>{hemisId || 'Not set'}</span>
              </div>
              <div className={styles.divider} />
              <div className={styles.detailRow}>
                <div className={styles.detailLeft}>
                  <div className={styles.detailIcon} style={{ background: '#ECFEFF' }}><GraduationCap size={15} color="#06B6D4" /></div>
                  <span className={styles.detailLabel}>Course Year & Semester</span>
                </div>
                <span className={styles.detailValue}>
                  {courseYear || semester ? `${courseYear || '—'} · ${semester || '—'}` : 'Not set'}
                </span>
              </div>
            </>
          )}
        </div>
        )}

        {/* ═══════════════════════════════════════════════════════
            2. SUBSCRIPTION STATUS & EXPIRY (DEDICATED SCREEN)
           ═══════════════════════════════════════════════════════ */}
        {activeSection === 'subscription' && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <Crown size={18} color="#FBBF24" />
            <span>2. Subscription Status & Expiry</span>
            <span
              style={{
                marginLeft: 'auto', fontSize: 10, fontWeight: 900,
                background: badgeStyle.bg, color: badgeStyle.color,
                border: `1px solid ${badgeStyle.border}`,
                borderRadius: 999, padding: '3px 10px', letterSpacing: 0.8
              }}
            >
              {badgeStyle.label}
            </span>
          </div>

          {(isSubscribed || isSuper) ? (
            <div className={styles.subActive}>
              <div className={styles.subTopRow}>
                <div className={styles.subIconBox}>
                  <Crown size={28} color="#F59E0B" />
                </div>
                <div>
                  <div className={styles.subPlanName}>
                    {isSuper ? 'Super Admin Lifetime Pass' : (subInfo?.planName || 'Premium Access')}
                  </div>
                  <div className={styles.subPlanDesc}>
                    {isSuper
                      ? 'Unrestricted Lifetime Access · All 6 Medical Courses · Full Admin Privileges'
                      : `All 6 courses · 8,000+ MCQs · AI Tutor · Battle Mode${subInfo?.price != null ? ` · ₹${subInfo.price}` : ''}`}
                  </div>
                </div>
                <CheckCircle size={24} color="#10B981" style={{ marginLeft: 'auto', flexShrink: 0 }} />
              </div>

              <div className={styles.subDates}>
                {subStart && (
                  <div className={styles.subDateItem}>
                    <Calendar size={14} color="#6366f1" />
                    <div>
                      <div className={styles.subDateLabel}>Start Date</div>
                      <div className={styles.subDateVal}>{subStart}</div>
                    </div>
                  </div>
                )}
                {subEnd && (
                  <div className={styles.subDateItem}>
                    <Clock size={14} color={isSuper ? '#10B981' : '#EF4444'} />
                    <div>
                      <div className={styles.subDateLabel}>{isSuper ? 'Access Status' : 'Expiry Date'}</div>
                      <div className={styles.subDateVal}>{subEnd}</div>
                    </div>
                  </div>
                )}
              </div>

              {!isSuper && totalDays && (
                <div className={styles.progressSection}>
                  <div className={styles.progressLabels}>
                    <span>{usedDays} days used</span>
                    <span style={{ color: daysLeft <= 7 ? '#EF4444' : '#10B981', fontWeight: 800 }}>
                      {daysLeft} days left
                    </span>
                  </div>
                  <div className={styles.progressBar}>
                    <div
                      className={styles.progressFill}
                      style={{ width: `${progressPct}%`, background: daysLeft <= 7 ? '#EF4444' : 'linear-gradient(90deg, #6366f1, #8b5cf6)' }}
                    />
                  </div>
                </div>
              )}

              {!isSuper && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  {daysLeft !== null && daysLeft <= 7 ? (
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#DC2626' }}>
                      ⚠️ Your subscription expires soon!
                    </span>
                  ) : (
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#64748B' }}>
                      Renewing before expiry extends directly from your current expiry date.
                    </span>
                  )}
                  <Link to="/subscribe" className={styles.renewLink}>
                    Renew / View Payment History <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className={styles.subInactive}>
              <div className={styles.subLockedBox}>
                <Lock size={32} color="#94A3B8" />
                <div>
                  <div className={styles.subLockedTitle}>
                    {effectiveSubStatus === 'PAYMENT_VERIFICATION'
                      ? 'Payment Submitted — Awaiting Admin Verification'
                      : effectiveSubStatus === 'EXPIRED'
                      ? 'Subscription Expired'
                      : effectiveSubStatus === 'SUSPENDED'
                      ? 'Subscription Suspended'
                      : effectiveSubStatus === 'REJECTED'
                      ? 'Latest Payment Rejected'
                      : 'No Active Subscription'}
                  </div>
                  <div className={styles.subLockedDesc}>
                    {subInfo?.reason
                      ? `Status Note: ${subInfo.reason}`
                      : 'Subscribe via Direct UPI or redeem a coupon code to unlock all 6 courses, 8,000+ MCQs, AI Tutor, and Battle Mode.'}
                  </div>
                </div>
              </div>
              <Link to="/subscribe" className="btn btn-primary" style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                <Crown size={16} /> {effectiveSubStatus === 'EXPIRED' ? 'Renew Subscription' : 'Unlock Premium Access'} <ArrowRight size={16} />
              </Link>
            </div>
          )}
        </div>
        )}

        {/* ═══════════════════════════════════════════════════════
            3. LEARNING PROGRESS & QUIZ PERFORMANCE (DEDICATED SCREEN)
           ═══════════════════════════════════════════════════════ */}
        {activeSection === 'progress' && (
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <BarChart2 size={18} color="#8B5CF6" />
            <span>3. Learning Progress & Quiz Performance</span>
            <Link to="/revision" style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: '#6366F1', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Revision Engine <ArrowRight size={12} />
            </Link>
          </div>

          <div className={styles.kpiSixGrid}>
            <div style={{ padding: 14, borderRadius: 14, background: '#EFF6FF', border: '1px solid #BFDBFE' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#1D4ED8', textTransform: 'uppercase' }}>Attempted</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#0F172A', marginTop: 4 }}>{totalAttempted}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 14, background: '#ECFDF5', border: '1px solid #A7F3D0' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#047857', textTransform: 'uppercase' }}>Correct</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#065F46', marginTop: 4 }}>{totalCorrect}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 14, background: '#FFF1F2', border: '1px solid #FECDD3' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#BE123C', textTransform: 'uppercase' }}>Wrong</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#9F1239', marginTop: 4 }}>{totalWrong}</div>
            </div>
            <div style={{ padding: 14, borderRadius: 14, background: '#F5F3FF', border: '1px solid #DDD6FE' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#6D28D9', textTransform: 'uppercase' }}>Accuracy</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#4C1D95', marginTop: 4 }}>{accuracyPct}%</div>
            </div>
            <div style={{ padding: 14, borderRadius: 14, background: '#FFF7ED', border: '1px solid #FED7AA' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#C2410C', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Flame size={12} /> Streak
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#9A3412', marginTop: 4 }}>{currentStreak}d</div>
            </div>
            <div style={{ padding: 14, borderRadius: 14, background: '#FEFCE8', border: '1px solid #FDE68A' }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#A16207', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Trophy size={12} /> Points
              </div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#854D0E', marginTop: 4 }}>{monthlyPoints}</div>
            </div>
          </div>

          {recentAttempts.length > 0 ? (
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#475569', marginBottom: 8 }}>Recent Quiz Attempts</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {recentAttempts.slice(0, 5).map((att) => {
                  const pct = att.total_questions > 0 ? Math.round((att.correct_count / att.total_questions) * 100) : 0;
                  const passed = pct >= 60;
                  return (
                    <div key={att.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 12, background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: 12.5 }}>
                      <div>
                        <strong style={{ color: '#0F172A' }}>{formatAttemptTitle(att)}</strong>
                        <span style={{ color: '#64748B', marginLeft: 8 }}>{new Date(att.created_at).toLocaleDateString()}</span>
                      </div>
                      <span style={{
                        fontWeight: 800,
                        padding: '3px 10px',
                        borderRadius: 999,
                        background: passed ? '#ECFDF5' : '#FFF1F2',
                        color: passed ? '#047857' : '#E11D48',
                        whiteSpace: 'nowrap',
                      }}>
                        {att.correct_count}/{att.total_questions} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : weakSubjects.length > 0 ? (
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#475569', marginBottom: 8 }}>Topic Mastery Breakdown</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {weakSubjects.map((ws) => (
                  <div key={ws.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 12px', borderRadius: 12, background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: 12.5 }}>
                    <span style={{ fontWeight: 700, color: '#0F172A' }}>{ws.name}</span>
                    <span style={{ fontWeight: 800, color: ws.accuracy >= 70 ? '#059669' : '#D97706' }}>{ws.accuracy}% ({ws.correct}/{ws.total})</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: '#64748B', fontWeight: 600 }}>
              Complete quizzes in any course to see your detailed score history and accuracy trends here.
            </div>
          )}
        </div>
        )}

        {/* ═══════════════════════════════════════════════════════
            CLINICAL CASE PROGRESS & ACHIEVEMENTS (DEDICATED SCREEN)
           ═══════════════════════════════════════════════════════ */}
        {activeSection === 'clinical' && (
          clinicalProgress ? (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <Stethoscope size={18} color="#0F766E" />
                <span>Clinical Case Progress &amp; Achievements</span>
                <Link to="/clinical-case" style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: '#0F766E', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  Case of the Day <ArrowRight size={12} />
                </Link>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, marginBottom: 14 }}>
                {[
                  { label: 'Completed', val: `${clinicalProgress.totalCompleted}/${clinicalProgress.totalAttempted}` },
                  { label: 'Avg Accuracy', val: `${clinicalProgress.averageAccuracy}%` },
                  { label: 'Highest Score', val: `${clinicalProgress.highestScore}` },
                  { label: 'Daily Streak', val: `${clinicalProgress.currentStreak}d (Best ${clinicalProgress.longestStreak}d)` },
                  { label: 'Best Specialty', val: clinicalProgress.bestSpecialty },
                  { label: 'Needs Focus', val: clinicalProgress.needsImprovement },
                ].map((st) => (
                  <div key={st.label} style={{ background: '#F0FDFA', border: '1px solid #CCFBF1', borderRadius: 12, padding: '9px 11px' }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: '#0F766E' }}>{st.label}</div>
                    <div style={{ fontSize: 14, fontWeight: 900, color: '#0F172A', marginTop: 2 }}>{st.val}</div>
                  </div>
                ))}
              </div>

              {(clinicalProgress.achievements || []).length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {clinicalProgress.achievements.map((b) => (
                    <span
                      key={b.badgeKey}
                      title={b.badgeDescription}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        padding: '5px 11px', borderRadius: 999,
                        background: '#FEF3C7', color: '#92400E',
                        fontSize: 11.5, fontWeight: 800, border: '1px solid #FDE68A',
                      }}
                    >
                      <Award size={13} /> {b.badgeTitle}
                    </span>
                  ))}
                </div>
              )}

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontWeight: 700, color: '#334155', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={clinicalProgress.reminderEnabled !== false}
                  onChange={async (e) => {
                    const nextVal = e.target.checked;
                    setClinicalProgress((prev) => ({ ...prev, reminderEnabled: nextVal }));
                    try {
                      const token = await getToken();
                      await fetch(`${API_BASE_URL}/api/clinical-cases/my/preferences`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                        body: JSON.stringify({ reminderEnabled: nextVal }),
                      });
                    } catch { /* ignore */ }
                  }}
                />
                <span>Receive daily Case of the Day notifications</span>
              </label>
            </div>
          ) : (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <Stethoscope size={18} color="#0F766E" />
                <span>Clinical Case Progress &amp; Achievements</span>
                <Link to="/clinical-case" style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: '#0F766E', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  Case of the Day <ArrowRight size={12} />
                </Link>
              </div>
              <div style={{ fontSize: 13, color: '#64748B', padding: '8px 0' }}>
                Complete today&apos;s Clinical Case to start tracking specialty accuracy and diagnostic streaks.
              </div>
            </div>
          )
        )}

        {/* ═══════════════════════════════════════════════════════
            CERTIFICATES (DEDICATED SCREEN)
           ═══════════════════════════════════════════════════════ */}
        {activeSection === 'certificates' && (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <Award size={18} color="#D97706" />
              <span>Certificates ({certificates.length})</span>
              <Link to="/battle" style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: '#EA580C', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                Quiz Battle <ArrowRight size={12} />
              </Link>
            </div>

            {certificates.length === 0 ? (
              <div style={{ fontSize: 13, color: '#64748B', padding: '8px 0' }}>
                No certificates earned yet. Win <strong>Rank #1</strong> in any Multiplayer Quiz Battle to unlock your official Winner Certificate!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 14,
                      background: 'linear-gradient(135deg, #FFFBEB, #FFF7ED)',
                      border: '1px solid #FCD34D',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#78350F', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Trophy size={15} color="#D97706" /> {cert.battleName || 'Quiz Battle Champion'}
                      </div>
                      <div style={{ fontSize: 12, color: '#92400E', marginTop: 3 }}>
                        {cert.subjectTitle} · Score: <strong>{cert.score} pts</strong> ({cert.accuracy}%) · Code: <code>{cert.roomCode}</code>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCert(cert)}
                      style={{
                        padding: '7px 13px',
                        borderRadius: 10,
                        border: 'none',
                        background: '#D97706',
                        color: '#FFFFFF',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      View Certificate
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {selectedCert && (
          <div
            onClick={() => setSelectedCert(null)}
            style={{
              position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.65)',
              backdropFilter: 'blur(4px)', zIndex: 1000,
              display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
            }}
          >
            <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: 600, width: '100%' }}>
              <WinnerCertificate certificate={selectedCert} onClose={() => setSelectedCert(null)} />
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════
            MY RANKINGS (DEDICATED SCREEN)
           ═══════════════════════════════════════════════════════ */}
        {activeSection === 'rankings' && (
          myRankings ? (
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <Trophy size={18} color="#F59E0B" />
              <span>My Rankings</span>
              <Link to="/leaderboard" style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: '#2563EB', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                Full Leaderboard <ArrowRight size={12} />
              </Link>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, marginTop: 8 }}>
              {[
                { label: 'Daily Rank', val: myRankings.dailyRank ? `#${myRankings.dailyRank}` : '—' },
                { label: 'Weekly Rank', val: myRankings.weeklyRank ? `#${myRankings.weeklyRank}` : '—' },
                { label: 'Monthly Rank', val: myRankings.monthlyRank ? `#${myRankings.monthlyRank}` : '—' },
                { label: 'Global Rank', val: myRankings.globalRank ? `#${myRankings.globalRank}` : '—' },
                { label: 'Total Points', val: `${myRankings.totalPoints || 0} pts` },
                { label: 'Best Rank', val: myRankings.bestRank ? `#${myRankings.bestRank}` : '—' },
                { label: 'Quizzes', val: `${myRankings.totalQuizzes || 0}` },
                { label: 'Accuracy', val: `${myRankings.accuracy || 0}%` },
              ].map((stat) => (
                <div key={stat.label} style={{ background: '#F8FAFC', borderRadius: 10, padding: '10px 12px', border: '1px solid #E2E8F0' }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B' }}>{stat.label}</div>
                  <div style={{ fontSize: 16, fontWeight: 900, color: '#0F172A', marginTop: 2 }}>{stat.val}</div>
                </div>
              ))}
            </div>
            {(myRankings.history || []).length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#475569', marginBottom: 8 }}>
                  Ranking Progress Over Time (Lower rank # is better)
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 68, padding: '8px 10px', background: '#F8FAFC', borderRadius: 10, border: '1px solid #E2E8F0' }}>
                  {myRankings.history.map((h) => {
                    const maxR = Math.max(...myRankings.history.map((x) => x.rank), 10);
                    const pct = Math.max(20, Math.round(((maxR - h.rank + 1) / maxR) * 100));
                    return (
                      <div key={h.date} title={`${h.date}: Rank #${h.rank}`} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                        <span style={{ fontSize: 9.5, fontWeight: 800, color: '#1D4ED8' }}>#{h.rank}</span>
                        <div style={{ width: '100%', maxWidth: 22, height: `${Math.round(pct * 0.4)}px`, background: 'linear-gradient(180deg, #2563EB, #60A5FA)', borderRadius: 4 }} />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          ) : (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <Trophy size={18} color="#F59E0B" />
                <span>My Rankings</span>
                <Link to="/leaderboard" style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: '#2563EB', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  Full Leaderboard <ArrowRight size={12} />
                </Link>
              </div>
              <div style={{ fontSize: 13, color: '#64748B', padding: '8px 0' }}>
                Complete quizzes to appear on the Daily, Weekly, Monthly, and Global leaderboards.
              </div>
            </div>
          )
        )}

            {/* 4. DEVICE MANAGEMENT (DEDICATED SCREEN) */}
            {activeSection === 'devices' && (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <MonitorSmartphone size={18} color="#0EA5E9" />
                <span>4. Device Management (Single-Device Active Lock)</span>
                {devices.length > 1 && (
                  <button
                    type="button"
                    disabled={deviceLoading}
                    onClick={handleLogoutOtherDevices}
                    style={{ marginLeft: 'auto', padding: '4px 10px', borderRadius: 8, border: '1px solid #FECACA', background: '#FEF2F2', color: '#DC2626', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                  >
                    Logout Other Devices
                  </button>
                )}
              </div>

              {deviceMsg && (
                <div style={{ padding: '8px 12px', borderRadius: 10, background: '#EFF6FF', color: '#1E40AF', fontSize: 12.5, fontWeight: 700, marginBottom: 12 }}>
                  {deviceMsg}
                </div>
              )}

              {devices.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748B', fontWeight: 600 }}>
                  No active session records found in database yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {devices.map((d) => {
                    const isThisDevice = currentLocalSid && d.device_id === currentLocalSid;
                    return (
                      <div key={d.id || d.device_id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 14px', borderRadius: 14, background: isThisDevice ? '#F0FDF4' : '#F8FAFC', border: `1px solid ${isThisDevice ? '#BBF7D0' : '#E2E8F0'}` }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 800, color: '#0F172A' }}>
                            <span>Session {String(d.device_id).slice(0, 14)}…</span>
                            {isThisDevice && (
                              <span style={{ fontSize: 10, fontWeight: 900, background: '#10B981', color: '#fff', padding: '2px 8px', borderRadius: 999 }}>
                                THIS DEVICE
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 3 }}>
                            Last active: {d.last_login ? new Date(d.last_login).toLocaleString() : 'Active'}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={deviceLoading}
                          onClick={() => handleRemoveDevice(d.device_id)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 10, border: '1px solid #FECACA', background: '#fff', color: '#DC2626', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                        >
                          <Trash2 size={13} />
                          <span>{isThisDevice ? 'Sign Out' : 'Revoke'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            )}

            {/* 5. HELP DESK & SUPPORT (DEDICATED SCREEN) */}
            {activeSection === 'help' && (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <Ticket size={18} color="#F43F5E" />
                <span>5. Help Desk &amp; Support</span>
                <Link to="/help" style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 800, color: '#F43F5E', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  Full Help Desk <ArrowRight size={12} />
                </Link>
              </div>

              {ticketMsg && (
                <div style={{ padding: '10px 12px', borderRadius: 10, background: '#ECFDF5', color: '#065F46', fontSize: 12.5, fontWeight: 700, marginBottom: 12 }}>
                  {ticketMsg}
                </div>
              )}
              {ticketErr && (
                <div style={{ padding: '10px 12px', borderRadius: 10, background: '#FEF2F2', color: '#991B1B', fontSize: 12.5, fontWeight: 700, marginBottom: 12 }}>
                  {ticketErr}
                </div>
              )}

              <form onSubmit={handleSubmitTicket} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    value={ticketTitle}
                    onChange={(e) => setTicketTitle(e.target.value)}
                    placeholder="Ticket subject (e.g. Payment verification, Question issue)"
                    style={{ flex: 2, minWidth: 200, padding: '9px 12px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13 }}
                  />
                  <select
                    value={ticketCategory}
                    onChange={(e) => setTicketCategory(e.target.value)}
                    style={{ flex: 1, minWidth: 150, padding: '9px 12px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13, background: '#fff' }}
                  >
                    <option value="General Support">General Support</option>
                    <option value="Payment Issue">Payment Issue</option>
                    <option value="Login Problem">Login Problem</option>
                    <option value="Technical Bug">Technical Bug</option>
                    <option value="Content Correction">Content Correction</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={ticketDesc}
                  onChange={(e) => setTicketDesc(e.target.value)}
                  placeholder="Describe your issue or question..."
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 10, border: '1.5px solid #CBD5E1', fontSize: 13 }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <a href="https://t.me/mrx4u" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#0284C7', textDecoration: 'none' }}>
                    <MessageCircle size={15} /> Direct Telegram Support (@mrx4u)
                  </a>
                  <button
                    type="submit"
                    disabled={ticketSubmitting}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 18px', borderRadius: 10, border: 'none', background: '#E11D48', color: '#fff', fontSize: 12.5, fontWeight: 800, cursor: 'pointer' }}
                  >
                    <Send size={14} />
                    <span>{ticketSubmitting ? 'Submitting...' : 'Submit Ticket'}</span>
                  </button>
                </div>
              </form>

              {tickets.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#475569' }}>Your Recent Tickets</div>
                  {tickets.slice(0, 5).map((t) => (
                    <div key={t.id} style={{ padding: '10px 12px', borderRadius: 12, background: '#F8FAFC', border: '1px solid #E2E8F0', fontSize: 12.5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ color: '#0F172A' }}>{t.title || t.category}</strong>
                        <span style={{
                          fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 999,
                          background: t.status === 'RESOLVED' ? '#D1FAE5' : '#FEF3C7',
                          color: t.status === 'RESOLVED' ? '#065F46' : '#92400E',
                        }}>
                          {t.status}
                        </span>
                      </div>
                      <div style={{ color: '#475569', marginTop: 4 }}>{t.description}</div>
                      {t.admin_notes && (
                        <div style={{ marginTop: 6, padding: '6px 10px', borderRadius: 8, background: '#EEF2FF', color: '#3730A3', fontSize: 12, fontWeight: 600 }}>
                          Admin Reply: {t.admin_notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}

            {/* Security & Change Password Card (DEDICATED SCREEN) */}
            {activeSection === 'security' && (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <KeyRound size={18} color="#0EA5E9" />
                <span>Security &amp; Password</span>
              </div>

              <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '16px', lineHeight: 1.5 }}>
                You are securely authenticated. Update your password here anytime without needing an email reset link.
              </p>

              {pwSuccess && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', borderRadius: '12px', background: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', fontSize: '13px', fontWeight: 600, marginBottom: '14px' }}>
                  <Check size={16} />
                  <span>{pwSuccess}</span>
                </div>
              )}

              {pwError && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 14px', borderRadius: '12px', background: '#FEF2F2', color: '#991B1B', border: '1px solid #FECACA', fontSize: '13px', fontWeight: 600, marginBottom: '14px' }}>
                  <AlertCircle size={16} />
                  <span>{pwError}</span>
                </div>
              )}

              <form onSubmit={handleUpdatePassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                    New Password (minimum 6 characters)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter new secure password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      style={{ width: '100%', padding: '10px 40px 10px 14px', borderRadius: '12px', border: '1.5px solid #CBD5E1', fontSize: '14px', outline: 'none' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#94A3B8', cursor: 'pointer', padding: 0 }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                    Confirm New Password
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Confirm new secure password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    style={{ width: '100%', padding: '10px 14px', borderRadius: '12px', border: '1.5px solid #CBD5E1', fontSize: '14px', outline: 'none' }}
                  />
                </div>

                {needsReauthOtp && (
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#0369A1', marginBottom: '6px' }}>
                      Email Verification OTP (6 digits)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      placeholder="Enter 6-digit OTP from your email"
                      value={reauthOtp}
                      onChange={(e) => setReauthOtp(e.target.value)}
                      style={{ width: '100%', padding: '10px 14px', borderRadius: '12px', border: '1.5px solid #38BDF8', fontSize: '14px', outline: 'none', background: '#F0F9FF' }}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={pwLoading || !newPassword || !confirmNewPassword}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                    padding: '12px', borderRadius: '12px',
                    background: pwLoading || !newPassword || !confirmNewPassword ? '#94A3B8' : 'linear-gradient(135deg, #0D3B66 0%, #0D9488 100%)',
                    color: '#fff', fontWeight: 700, fontSize: '14px', border: 'none',
                    cursor: pwLoading || !newPassword || !confirmNewPassword ? 'not-allowed' : 'pointer',
                    marginTop: '4px', boxShadow: '0 4px 12px rgba(13, 148, 136, 0.25)'
                  }}
                >
                  <KeyRound size={16} />
                  <span>{pwLoading ? 'Updating Password...' : 'Save New Password'}</span>
                </button>
              </form>
            </div>
            )}

            {/* 6. NOTIFICATIONS & ANNOUNCEMENTS (DEDICATED SCREEN) */}
            {activeSection === 'notifications' && (
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <Bell size={18} color="#F59E0B" />
                <span>6. Notifications &amp; Announcements</span>
                {unreadNotifCount > 0 && (
                  <button
                    type="button"
                    disabled={notifLoading}
                    onClick={() => handleMarkNotificationsRead()}
                    style={{ marginLeft: 'auto', padding: '4px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#1E40AF', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}
                  >
                    Mark All Read ({unreadNotifCount})
                  </button>
                )}
              </div>

              {announcement && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', borderRadius: 14, background: 'linear-gradient(135deg, #EEF2FF, #E0F2FE)', border: '1px solid #BFDBFE', marginBottom: 12 }}>
                  <Megaphone size={18} color="#1D4ED8" style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 900, color: '#1E40AF', textTransform: 'uppercase' }}>Official Announcement</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A', marginTop: 2 }}>{fixMaintenanceTypo(announcement)}</div>
                  </div>
                </div>
              )}

              {notifications.length === 0 ? (
                <div style={{ fontSize: 13, color: '#64748B', fontWeight: 600 }}>
                  No personal notifications yet. Payment updates, subscription alerts, and expiry reminders appear here.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {notifications.slice(0, 10).map((n) => (
                    <div
                      key={n.id}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12,
                        padding: '10px 12px', borderRadius: 12,
                        background: n.is_read ? '#F8FAFC' : '#FEFCE8',
                        border: `1px solid ${n.is_read ? '#E2E8F0' : '#FDE68A'}`,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: '#0F172A' }}>
                          {!n.is_read && <span style={{ color: '#D97706', marginRight: 6 }}>●</span>}
                          {fixMaintenanceTypo(n.title)}
                        </div>
                        <div style={{ fontSize: 12.5, color: '#475569', marginTop: 3 }}>{fixMaintenanceTypo(n.body)}</div>
                        <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>{new Date(n.created_at).toLocaleString()}</div>
                      </div>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => handleMarkNotificationsRead(n.id)}
                          style={{ padding: '4px 8px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}

        <p className={styles.versionTag}>SSMU MCQs · v2.2 · © 2026</p>
      </div>
      <Footer />
    </div>
  );
}
