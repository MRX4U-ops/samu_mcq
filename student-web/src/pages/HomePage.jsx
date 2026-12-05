import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { ALL_SUBJECTS } from '../data/index';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import Footer from '../components/Footer';
import {
  Flame, Trophy, Target, BookOpen, Brain, Swords, BarChart2,
  Stethoscope, Bell, Gift, Bookmark, Globe, ChevronRight,
  Zap, Star, TrendingUp, Clock, Lock, Unlock, Sparkles, Crown,
  MessageCircle, Search, Mic, Users, Award, ChevronLeft, ArrowRight,
  Send, X, Bot, PlayCircle, Image as ImageIcon, RotateCcw, Maximize2, Copy, Check, GraduationCap
} from 'lucide-react';
import { formatAIResponse } from '../utils/formatAIResponse';
import { requestAI } from '../utils/aiClient';
import samdtuLogo from '../assets/samdtu-logo.jpg';
import MedicalBot3D from '../components/MedicalBot3D';
import styles from './HomePage.module.css';

/* ── Constants ───────────────────────────────────────── */
const COURSE_THEMES = [
  {
    num: '1',
    year: 'YEAR 1',
    subtitle: 'Pre-Clinical & Anatomy',
    icon: '🫀',
    gradient: 'linear-gradient(135deg, #1E40AF 0%, #3B82F6 100%)',
    bgGradient: 'linear-gradient(135deg, #F0F7FF 0%, #FFFFFF 100%)',
    borderColor: '#BFDBFE',
    hoverBorder: '#2563EB',
    glowColor: 'rgba(37, 99, 235, 0.25)',
    accent: '#2563EB',
    pillBg: '#DBEAFE',
    pillText: '#1E40AF',
  },
  {
    num: '2',
    year: 'YEAR 2',
    subtitle: 'Physiology & Histology',
    icon: '🔬',
    gradient: 'linear-gradient(135deg, #0369A1 0%, #0284C7 50%, #38BDF8 100%)',
    bgGradient: 'linear-gradient(135deg, #F0F9FF 0%, #FFFFFF 100%)',
    borderColor: '#BAE6FD',
    hoverBorder: '#0284C7',
    glowColor: 'rgba(2, 132, 199, 0.25)',
    accent: '#0284C7',
    pillBg: '#E0F2FE',
    pillText: '#0369A1',
  },
  {
    num: '3',
    year: 'YEAR 3',
    subtitle: 'Pathology & Pharmacology',
    icon: '🦴',
    gradient: 'linear-gradient(135deg, #047857 0%, #059669 50%, #10B981 100%)',
    bgGradient: 'linear-gradient(135deg, #F0FDF4 0%, #FFFFFF 100%)',
    borderColor: '#BBF7D0',
    hoverBorder: '#059669',
    glowColor: 'rgba(5, 150, 105, 0.25)',
    accent: '#059669',
    pillBg: '#DCFCE7',
    pillText: '#166534',
  },
  {
    num: '4',
    year: 'YEAR 4',
    subtitle: 'Internal Medicine & Surgery I',
    icon: '💊',
    gradient: 'linear-gradient(135deg, #B45309 0%, #D97706 50%, #F59E0B 100%)',
    bgGradient: 'linear-gradient(135deg, #FFFBEB 0%, #FFFFFF 100%)',
    borderColor: '#FDE68A',
    hoverBorder: '#D97706',
    glowColor: 'rgba(217, 119, 6, 0.25)',
    accent: '#D97706',
    pillBg: '#FEF3C7',
    pillText: '#92400E',
  },
  {
    num: '5',
    year: 'YEAR 5',
    subtitle: 'Specialties, Pediatrics & OB-GYN',
    icon: '🧠',
    gradient: 'linear-gradient(135deg, #BE123C 0%, #E11D48 50%, #F43F5E 100%)',
    bgGradient: 'linear-gradient(135deg, #FFF1F2 0%, #FFFFFF 100%)',
    borderColor: '#FECDD3',
    hoverBorder: '#E11D48',
    glowColor: 'rgba(225, 29, 72, 0.25)',
    accent: '#E11D48',
    pillBg: '#FFE4E6',
    pillText: '#9F1239',
  },
  {
    num: '6',
    year: 'YEAR 6',
    subtitle: 'Clinical Practice & State Licensing',
    icon: '🦠',
    gradient: 'linear-gradient(135deg, #6D28D9 0%, #7C3AED 50%, #8B5CF6 100%)',
    bgGradient: 'linear-gradient(135deg, #F5F3FF 0%, #FFFFFF 100%)',
    borderColor: '#DDD6FE',
    hoverBorder: '#7C3AED',
    glowColor: 'rgba(124, 58, 237, 0.25)',
    accent: '#7C3AED',
    pillBg: '#EDE9FE',
    pillText: '#5B21B6',
  },
];
const COURSE_COLORS = COURSE_THEMES.map(t => t.gradient);
const COURSE_ICONS = COURSE_THEMES.map(t => t.icon);
const DEFAULT_COURSES = [
  { id:'1', title:'1st Course', num:'1', subjectCount:21 },
  { id:'2', title:'2nd Course', num:'2', subjectCount:24 },
  { id:'3', title:'3rd Course', num:'3', subjectCount:25 },
  { id:'4', title:'4th Course', num:'4', subjectCount:23 },
  { id:'5', title:'5th Course', num:'5', subjectCount:24 },
  { id:'6', title:'6th Course', num:'6', subjectCount:14 },
];

const NEW_HUB_ITEMS = [
  {
    id: 'ask-ai',
    label: 'Ask AI',
    sub: 'Medical AI Tutor',
    tag: 'LLAMA 3.3',
    to: '/ask-ai',
    icon: Bot,
    iconBg: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 100%)',
    glowColor: 'rgba(99, 102, 241, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#EEF2FF',
    tagColor: '#4338CA',
  },
  {
    id: 'battle',
    label: 'Quiz Battle',
    sub: 'Live 1v1 Arena',
    tag: 'PVP',
    to: '/battle',
    icon: Swords,
    iconBg: 'linear-gradient(135deg, #F97316 0%, #F59E0B 100%)',
    glowColor: 'rgba(249, 115, 22, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#FFF7ED',
    tagColor: '#C2410C',
  },
  {
    id: 'leaderboard',
    label: 'Leaderboard',
    sub: 'Top Students',
    tag: 'RANK #1',
    to: '/leaderboard',
    icon: Trophy,
    iconBg: 'linear-gradient(135deg, #10B981 0%, #14B8A6 100%)',
    glowColor: 'rgba(16, 185, 129, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#ECFDF5',
    tagColor: '#047857',
  },
  {
    id: 'results',
    label: 'CBT Results',
    sub: 'Score & Analysis',
    tag: 'REPORTS',
    to: '/results',
    icon: BarChart2,
    iconBg: 'linear-gradient(135deg, #0EA5E9 0%, #2563EB 100%)',
    glowColor: 'rgba(2, 132, 199, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#E0F2FE',
    tagColor: '#0369A1',
  },
  {
    id: 'diagnostics',
    label: 'Case of the Day',
    sub: 'Test Your Clinical Reasoning',
    tag: 'CLINICAL',
    to: '/clinical-case',
    icon: Stethoscope,
    iconBg: 'linear-gradient(135deg, #14B8A6 0%, #06B6D4 100%)',
    glowColor: 'rgba(20, 184, 166, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#CCFBF1',
    tagColor: '#0F766E',
  },
  {
    id: 'bookmarks',
    label: 'Bookmarks',
    sub: 'Saved Vault',
    tag: 'SAVED',
    to: '/bookmarks',
    icon: Star,
    iconBg: 'linear-gradient(135deg, #F59E0B 0%, #EAB308 100%)',
    glowColor: 'rgba(245, 158, 11, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#FEF3C7',
    tagColor: '#B45309',
  },
  {
    id: 'rewards',
    label: 'Rewards',
    sub: 'Coupons & Cash',
    tag: 'SPECIAL',
    to: '/subscribe',
    icon: Gift,
    iconBg: 'linear-gradient(135deg, #F43F5E 0%, #EC4899 100%)',
    glowColor: 'rgba(244, 63, 94, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#FFE4E6',
    tagColor: '#BE123C',
  },
  {
    id: 'notes',
    label: 'SamDTU Notes WB',
    sub: 'High-Yield Guides',
    tag: 'GUIDES',
    to: '/telegram-media?channel=notes',
    icon: BookOpen,
    iconImg: samdtuLogo,
    iconBg: '#FFFFFF',
    glowColor: 'rgba(37, 99, 235, 0.3)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#DBEAFE',
    tagColor: '#1D4ED8',
  },
  {
    id: 'ssmu',
    label: 'SSMU Portal',
    sub: 'University Site',
    tag: 'CAMPUS',
    href: 'https://mt.sammu.uz/login/index.php',
    icon: Globe,
    iconBg: 'linear-gradient(135deg, #0F4C75 0%, #1D4ED8 100%)',
    glowColor: 'rgba(15, 76, 117, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#E2E8F0',
    tagColor: '#0F4C75',
  },
  {
    id: 'hemis',
    label: 'HEMIS UZ',
    sub: 'Student System',
    tag: 'PORTAL',
    href: 'https://my.hemis.uz/',
    icon: GraduationCap,
    iconBg: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
    glowColor: 'rgba(5, 150, 105, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#D1FAE5',
    tagColor: '#047857',
  },
  {
    id: 'community',
    label: 'Community Hub',
    sub: 'Connect & Discuss',
    tag: 'COMMUNITY',
    to: '/community',
    icon: Users,
    iconBg: 'linear-gradient(135deg, #0EA5E9 0%, #4F46E5 100%)',
    glowColor: 'rgba(2, 132, 199, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#E0F2FE',
    tagColor: '#0369A1',
  },
  {
    id: 'telegram-media',
    label: 'Medical Learning Library',
    sub: 'Your Complete Medical Learning Hub',
    tag: 'LIBRARY',
    to: '/telegram-media',
    icon: PlayCircle,
    iconBg: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)',
    glowColor: 'rgba(37, 99, 235, 0.35)',
    border: '#E2E8F0',
    hoverBorder: '#99F6E4',
    cardBg: '#FFFFFF',
    tagBg: '#DBEAFE',
    tagColor: '#1D4ED8',
  },
];

const BANNERS = [
  { emoji:'🔥', title:'FREE THIS MONTH', sub:'Use coupon TRH100 for 100% discount', grad:'linear-gradient(135deg,#0F4C75,#1A6FA8,#0284C7)' },
  { emoji:'📚', title:'New Questions Added', sub:'Microbiology & Pharmacology updated', grad:'linear-gradient(135deg,#0369A1,#0284C7,#38BDF8)' },
  { emoji:'🏆', title:'Monthly Winner Gets ₹49', sub:'Top ranker earns cashback reward', grad:'linear-gradient(135deg,#B45309,#D97706,#F59E0B)' },
  { emoji:'⚔️', title:'Quiz Battle Live Now', sub:'Challenge friends and climb the ranks', grad:'linear-gradient(135deg,#1E40AF,#2563EB,#38BDF8)' },
];

const UPDATES = [
  { icon:'🔬', text:'New Microbiology questions added', time:'2h ago' },
  { icon:'⚔️', text:'Quiz Battle: New room available', time:'5h ago' },
  { icon:'📊', text:'New CBT uploaded — Pharmacology', time:'1d ago' },
  { icon:'🏆', text:'Monthly leaderboard reset!', time:'2d ago' },
];

const WEEK_DAYS = ['S','M','T','W','T','F','S'];

/* ── Animated counter hook ───────────────────────────── */
function useCounter(target, duration = 1200) {
  const [value, setValue] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    if (!target) return;
    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) ref.current = requestAnimationFrame(tick);
    };
    ref.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(ref.current);
  }, [target, duration]);
  return value;
}

/* ── Main Component ──────────────────────────────────── */
export default function HomePage() {
  const { user, profile, isSubscribed, subscription } = useAuth();
  const navigate = useNavigate();

  /* State */
  const [courses, setCourses]   = useState(DEFAULT_COURSES);
  const [streak, setStreak]     = useState(0);
  const [rank, setRank]         = useState(null);
  const [points, setPoints]     = useState(0);
  const [accuracyState, setAccuracyState] = useState(0);
  const [topThree, setTopThree] = useState([]);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [dailyGoal]             = useState({ done: 35, target: 50 });
  const [studyTime]             = useState({ done: 42, target: 60 });

  // Live Subject Search & Speech Recognition State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [allSubjectsList, setAllSubjectsList] = useState(ALL_SUBJECTS);
  const searchWrapRef = useRef(null);

  // Load live curriculum subjects from Supabase to merge with static list
  useEffect(() => {
    supabase
      .from('subjects')
      .select('id, title, course_id, courses(id, title)')
      .not('title', 'ilike', '[BIN]%')
      .then(({ data }) => {
        if (data && data.length > 0) {
          const supaList = data.map(s => {
            const courseTitle = s.courses?.title || 'Course';
            const courseNum = courseTitle.match(/\d/)?.[0] || '1';
            return {
              id: s.id,
              title: s.title,
              course: courseTitle,
              courseId: s.course_id,
              courseNum,
            };
          });
          setAllSubjectsList(prev => {
            const map = new Map();
            prev.forEach(item => map.set(item.title.toLowerCase().trim(), item));
            supaList.forEach(item => map.set(item.title.toLowerCase().trim(), item));
            return Array.from(map.values());
          });
        }
      })
      .catch(() => {});
  }, []);

  // Close search dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setIsSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Voice Search Handler
  const handleVoiceSearch = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice search is not supported in this browser. Please type to search.");
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      setIsListening(true);
      recognition.onresult = (e) => {
        const text = e.results[0][0].transcript;
        setSearchQuery(text);
        setIsSearchFocused(true);
        setIsListening(false);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  // Filtered search results
  const searchResults = searchQuery.trim().length > 0
    ? allSubjectsList.filter(s =>
        s.title.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        s.course.toLowerCase().includes(searchQuery.toLowerCase().trim())
      ).slice(0, 8)
    : [];

  const handleSelectSubject = (s) => {
    setIsSearchFocused(false);
    setSearchQuery('');
    navigate(`/subject/${s.id}`, {
      state: {
        title: s.title,
        courseId: s.courseId || s.courseNum || '1',
        courseNum: s.courseNum || s.courseId || '1',
      }
    });
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      if (searchResults.length > 0) {
        handleSelectSubject(searchResults[0]);
      } else if (searchQuery.trim()) {
        navigate('/ask-ai', { state: { initialPrompt: searchQuery } });
      }
    } else if (e.key === 'Escape') {
      setIsSearchFocused(false);
    }
  };

  // Coupons, Promo Running Line & Pop-up Modal State
  const [activeCoupons, setActiveCoupons] = useState([]);
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [showLoginNotification, setShowLoginNotification] = useState(false);
  const [copiedCode, setCopiedCode] = useState(null);

  // Chatbot State
  const INITIAL_CHAT_MSG = {
    role: 'assistant',
    content: 'Hi! I am your SAMU AI study assistant. Ask me any medical question or upload an MCQ screenshot!'
  };
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLanguage, setChatLanguage] = useState('English');
  const [chatImage, setChatImage] = useState(null);
  const [copiedChatIdx, setCopiedChatIdx] = useState(null);
  const [chatMessages, setChatMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem('samu_ai_widget_chat');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [INITIAL_CHAT_MSG];
  });
  const [chatLoading, setChatLoading] = useState(false);
  const [chatReplyPulse, setChatReplyPulse] = useState(false);
  const [botGreetingIdx, setBotGreetingIdx] = useState(0);
  const [showBotBubble, setShowBotBubble] = useState(false);
  const [botBubbleMuted, setBotBubbleMuted] = useState(false);
  const [isFabHovered, setIsFabHovered] = useState(false);
  const chatMessagesEndRef = useRef(null);
  const chatFileInputRef = useRef(null);

  useEffect(() => {
    const last = chatMessages[chatMessages.length - 1];
    if (chatMessages.length > 1 && last?.role === 'assistant' && !chatLoading) {
      setChatReplyPulse(true);
      const t = setTimeout(() => setChatReplyPulse(false), 2400);
      return () => clearTimeout(t);
    }
  }, [chatMessages, chatLoading]);

  const firstName = (name || 'Doctor').split(' ')[0];
  const BOT_GREETINGS = [
    { expr: 'excited', text: `👋 Hi ${firstName}! ${greeting}!` },
    { expr: 'happy', text: '😊 Hello! How are you feeling today?' },
    { expr: 'wink', text: '💙 Doing great! Ready to practice MCQs?' },
    { expr: 'clinical', text: '🩺 Let’s master high-yield concepts!' },
    { expr: 'speaking', text: '✨ Feeling good! Ask me anything!' },
  ];

  // Expressive visitor welcome & lively mood cycle when chat is closed
  useEffect(() => {
    if (isChatOpen || botBubbleMuted) {
      setShowBotBubble(false);
      return;
    }
    const initTimer = setTimeout(() => {
      setShowBotBubble(true);
    }, 650);

    const cycleTimer = setInterval(() => {
      setBotGreetingIdx((prev) => (prev + 1) % 5);
      setShowBotBubble(true);
    }, 5800);

    return () => {
      clearTimeout(initTimer);
      clearInterval(cycleTimer);
    };
  }, [isChatOpen, botBubbleMuted]);

  const activeFabMoment = BOT_GREETINGS[botGreetingIdx % BOT_GREETINGS.length];
  const fabExpr = chatLoading
    ? 'thinking'
    : isChatOpen
      ? 'speaking'
      : isFabHovered
        ? 'excited'
        : activeFabMoment.expr;

  const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

  const scrollToChatBottom = () => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    try {
      const toSave = chatMessages.slice(-20).map(({ role, content, requiresUpgrade }) => ({ role, content, requiresUpgrade }));
      sessionStorage.setItem('samu_ai_widget_chat', JSON.stringify(toSave));
    } catch {}
    if (isChatOpen) {
      scrollToChatBottom();
    }
  }, [chatMessages, isChatOpen]);

  const handleChatImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Please select an image smaller than 5MB.' }]);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setChatImage({
        preview: reader.result,
        base64: reader.result.split(',')[1],
      });
    };
    reader.readAsDataURL(file);
  };

  const handleClearChat = () => {
    setChatMessages([INITIAL_CHAT_MSG]);
    setChatImage(null);
    try { sessionStorage.removeItem('samu_ai_widget_chat'); } catch {}
  };

  const handleCopyChatMsg = (idx, text) => {
    navigator.clipboard?.writeText(text || '');
    setCopiedChatIdx(idx);
    setTimeout(() => setCopiedChatIdx(null), 1500);
  };

  const handleSendChatMessage = async (textToSend) => {
    const text = (textToSend ?? chatInput).trim();
    if ((!text && !chatImage) || chatLoading) return;

    const currentImage = chatImage;
    setChatMessages(prev => [
      ...prev,
      { role: 'user', content: text || 'Analyze this medical image', image: currentImage?.preview }
    ]);
    if (!textToSend) setChatInput('');
    setChatImage(null);
    if (chatFileInputRef.current) chatFileInputRef.current.value = '';
    setChatLoading(true);

    try {
      const recentHistory = chatMessages.slice(-6).map(m => ({ role: m.role, content: m.content }));
      const data = await requestAI({
        question: text,
        language: chatLanguage,
        history: recentHistory,
        imageBase64: currentImage?.base64 || null,
        prompt: text,
      });

      const formattedReply = currentImage?.base64
        ? [
            data.answer ? `**${data.answer}**` : '',
            data.explanation || data.response || data.reply || '',
            data.path ? `Source: *${data.path}*` : ''
          ].filter(Boolean).join('\n\n')
        : (data.response || data.reply || data.answer || "I'm sorry, I couldn't get a response.");

      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: formattedReply
      }]);
    } catch (err) {
      console.error(err);
      if (err.status === 403) {
        setChatMessages(prev => [...prev, {
          role: 'assistant',
          content: err.message || 'Active subscription required to use SAMU AI Tutor.',
          requiresUpgrade: true
        }]);
      } else if (err.status === 401) {
        setChatMessages(prev => [...prev, {
          role: 'assistant',
          content: 'Your session expired. Please refresh the page or sign in again.'
        }]);
      } else {
        setChatMessages(prev => [...prev, {
          role: 'assistant',
          content: `Sorry, I encountered an error: ${err.message}.`
        }]);
      }
    } finally {
      setChatLoading(false);
    }
  };

  /* Animated counters */
  const animPoints  = useCounter(points);
  const animStreak  = useCounter(streak);

  /* Time-based greeting */
  const hour = new Date().getHours();
  const greeting = hour < 5 ? 'Good Night' : hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const greetEmoji = hour < 12 ? '☀️' : hour < 17 ? '🌤️' : '🌙';
  const name = user?.user_metadata?.full_name?.split(' ')[0] || profile?.name?.split(' ')[0] || profile?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'Scholar';

  /* Subscription days left */
  const daysLeft = subscription?.end_date
    ? Math.max(0, Math.ceil((new Date(subscription.end_date) - new Date()) / 86400000))
    : 0;

  /* Live accuracy from backend rankings/profile */
  const accuracy = accuracyState;

  /* Course click */
  function handleCourseClick(course) {
    if (!isSubscribed) { navigate('/subscribe'); return; }
    navigate(`/course/${course.id}`, { state: { title: course.title, num: course.num } });
  }

  /* Data fetching */
  useEffect(() => {
    // Courses
    fetch('https://samu-mcqs.onrender.com/api/courses')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setCourses(data.slice(0, 6).map((c, i) => ({
            id: c._id, title: c.title, num: String(i + 1), subjectCount: c.subjectCount || 0,
          })));
        }
      }).catch(() => {});

    if (user) {
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        const tok = session?.access_token;
        if (!tok) return;
        const headers = { Authorization: `Bearer ${tok}` };
        const API_BASE = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

        const [rankRes, profRes, lbRes] = await Promise.all([
          fetch(`${API_BASE}/api/leaderboard/my-rankings`, { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null),
          fetch(`${API_BASE}/api/users/profile/full`, { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null),
          fetch(`${API_BASE}/api/leaderboard?period=global&limit=3`, { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null),
        ]);

        if (rankRes) {
          const bestCurrentRank = rankRes.globalRank || rankRes.weeklyRank || rankRes.monthlyRank || rankRes.dailyRank || null;
          if (bestCurrentRank) setRank(bestCurrentRank);
          if (typeof rankRes.totalPoints === 'number') setPoints(rankRes.totalPoints);
        }

        const resolvedAcc =
          (rankRes && typeof rankRes.accuracy === 'number' && rankRes.accuracy > 0 ? rankRes.accuracy : null) ??
          (profRes?.academic?.accuracy ?? 0);
        setAccuracyState(Math.round(Number(resolvedAcc) || 0));

        // Compute consecutive study streak from recent quiz activity + backend streak table
        let computedStreak = 0;
        const events = Array.isArray(rankRes?.recentEvents) ? rankRes.recentEvents : [];
        if (events.length > 0) {
          const daySet = new Set(
            events
              .map(ev => ev.completedAt ? new Date(ev.completedAt).toISOString().slice(0, 10) : null)
              .filter(Boolean)
          );
          const today = new Date();
          const todayStr = today.toISOString().slice(0, 10);
          const yest = new Date(today.getTime() - 86400000);
          const yestStr = yest.toISOString().slice(0, 10);
          let cursor = daySet.has(todayStr) ? today : (daySet.has(yestStr) ? yest : null);
          while (cursor && daySet.has(cursor.toISOString().slice(0, 10))) {
            computedStreak += 1;
            cursor = new Date(cursor.getTime() - 86400000);
          }
        }
        const dbStreak = Number(profRes?.academic?.currentStreak || 0);
        setStreak(Math.max(dbStreak, computedStreak));

        if (Array.isArray(lbRes?.topThree) && lbRes.topThree.length > 0) {
          setTopThree(lbRes.topThree.map(e => ({
            rank: e.rank,
            total_points: e.points,
            profiles: { full_name: e.name },
          })));
        }
      }).catch(() => {});
    }
  }, [user]);

  /* Banner auto-rotate */
  useEffect(() => {
    const t = setInterval(() => setBannerIdx(i => (i + 1) % BANNERS.length), 4000);
    return () => clearInterval(t);
  }, []);

  /* Load active coupons for running line & pop-up modal */
  useEffect(() => {
    async function loadActiveCoupons() {
      try {
        const { data, error } = await supabase
          .from('promo_codes')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false });

        if (!error && Array.isArray(data) && data.length > 0) {
          const formatted = data.map(c => {
            const val = parseFloat(c.discount_percentage) || 0;
            const isDays = val < 0;
            const days = isDays ? Math.round(Math.abs(val)) : null;
            const is100 = val === 100;
            const benefit = isDays 
              ? `${days} Days Free Full Access` 
              : (is100 ? '100% Free Full Access' : `${val}% Discount`);
            return { ...c, benefit, isDays, days, is100, val };
          });
          setActiveCoupons(formatted);

          const newest = formatted[0];
          // Check if user dismissed pop-up modal for this coupon
          const dismissedModal = localStorage.getItem('samu_dismissed_coupon_' + newest.code);
          if (!dismissedModal) {
            setShowPromoModal(true);
          }

          // Check if user dismissed notification toast
          const dismissedToast = localStorage.getItem('samu_toast_dismissed_' + newest.code);
          if (user && !dismissedToast) {
            setShowLoginNotification(true);
          }
        }
      } catch (err) {
        console.error('Error fetching promo codes on HomePage:', err);
      }
    }
    loadActiveCoupons();
  }, [user]);

  const handleCopyCouponCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleDismissPromoModal = () => {
    if (activeCoupons[0]?.code) {
      localStorage.setItem('samu_dismissed_coupon_' + activeCoupons[0].code, 'true');
    }
    setShowPromoModal(false);
  };

  const latestCoupon = activeCoupons[0] || null;

  /* Streak calendar — last 7 days */
  const today = new Date();
  const weekDots = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(d.getDate() - (6 - i));
    return { day: WEEK_DAYS[d.getDay()], active: i < streak && streak > 0 };
  });

  /* Level system */
  const level = points < 500 ? { num:1, title:'Intern', next:500 }
    : points < 1500 ? { num:2, title:'Resident', next:1500 }
    : points < 3000 ? { num:3, title:'Specialist', next:3000 }
    : points < 6000 ? { num:4, title:'Consultant', next:6000 }
    : { num:5, title:'Professor', next:null };

  const levelPct = level.next ? Math.min(100, Math.round((points / level.next) * 100)) : 100;

  /* ── Render ─────────────────────────────────────────── */
  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>

        {/* ═══ PROMO TICKER (RUNNING LINE) ═══════════════ */}
        {activeCoupons.length > 0 && (
          <div 
            className={styles.runningTickerWrap}
            onClick={() => navigate(`/subscribe?code=${activeCoupons[0].code}`)}
            title="Click to redeem coupon code"
          >
            <div className={styles.tickerBadge}>
              <Flame size={14} className={styles.tickerFlame} />
              <span>LIVE OFFER</span>
            </div>
            <div className={styles.tickerTrack}>
              <div className={styles.tickerContent}>
                {activeCoupons.map((c, i) => (
                  <span key={i} className={styles.tickerItem}>
                    🎉 SPECIAL PROMO: Use code <span className={styles.tickerCode}>{c.code}</span> for <strong>{c.benefit}</strong>! (1-time use/account) • <span className={styles.tickerCta}>Click to Claim Now →</span> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                  </span>
                ))}
              </div>
              <div className={styles.tickerContent} aria-hidden="true">
                {activeCoupons.map((c, i) => (
                  <span key={`dup-${i}`} className={styles.tickerItem}>
                    🎉 SPECIAL PROMO: Use code <span className={styles.tickerCode}>{c.code}</span> for <strong>{c.benefit}</strong>! (1-time use/account) • <span className={styles.tickerCta}>Click to Claim Now →</span> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        
        {/* ═══ HEADER WELCOME & QUICK STATS BANNER ════════ */}
        <div className={styles.hero}>
          <div className={styles.heroBg} />
          <div className={styles.heroOrb1} />
          <div className={styles.heroOrb2} />

          {/* Right-side 3D anatomical heart + glowing cyan/coral DNA helix layer */}
          <div className={styles.heroVisualsLayer} aria-hidden="true">
            <svg
              className={styles.heroDnaHelix}
              viewBox="0 0 440 320"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <linearGradient id="dnaCyanStrand" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.95" />
                  <stop offset="50%" stopColor="#22D3EE" stopOpacity="0.82" />
                  <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.35" />
                </linearGradient>
                <linearGradient id="dnaCoralStrand" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FDA4AF" stopOpacity="0.95" />
                  <stop offset="50%" stopColor="#FB7185" stopOpacity="0.82" />
                  <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.35" />
                </linearGradient>
                <linearGradient id="dnaRungGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.85" />
                  <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#FDA4AF" stopOpacity="0.85" />
                </linearGradient>
                <filter id="dnaGlow" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Soft ambient diagonal glow */}
              <ellipse cx="260" cy="165" rx="160" ry="70" transform="rotate(-24 260 165)" fill="url(#dnaCyanStrand)" opacity="0.16" filter="url(#dnaGlow)" />

              <g transform="rotate(-24 230 160)" filter="url(#dnaGlow)">
                {/* Glowing base-pair rungs */}
                {[
                  { x: 45, y1: 120, y2: 200 },
                  { x: 82, y1: 132, y2: 188 },
                  { x: 145, y1: 188, y2: 132 },
                  { x: 182, y1: 204, y2: 116 },
                  { x: 220, y1: 188, y2: 132 },
                  { x: 282, y1: 132, y2: 188 },
                  { x: 320, y1: 116, y2: 204 },
                  { x: 358, y1: 130, y2: 190 },
                ].map((r, idx) => (
                  <g key={idx}>
                    <line x1={r.x} y1={r.y1} x2={r.x} y2={r.y2} stroke="url(#dnaRungGrad)" strokeWidth="4" strokeLinecap="round" opacity="0.72" />
                    <circle cx={r.x} cy={r.y1} r="4.5" fill="#A5F3FC" />
                    <circle cx={r.x} cy={r.y2} r="4.5" fill="#FECDD3" />
                  </g>
                ))}

                {/* Back strand (Coral) */}
                <path
                  d="M20 120 C 70 120, 90 205, 150 205 C 210 205, 230 115, 290 115 C 350 115, 370 200, 425 200"
                  stroke="url(#dnaCoralStrand)"
                  strokeWidth="12"
                  strokeLinecap="round"
                  opacity="0.82"
                />
                <path
                  d="M20 120 C 70 120, 90 205, 150 205 C 210 205, 230 115, 290 115 C 350 115, 370 200, 425 200"
                  stroke="#FFF1F2"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  opacity="0.5"
                />

                {/* Front strand (Cyan) */}
                <path
                  d="M20 200 C 70 200, 90 115, 150 115 C 210 115, 230 205, 290 205 C 350 205, 370 120, 425 120"
                  stroke="url(#dnaCyanStrand)"
                  strokeWidth="13"
                  strokeLinecap="round"
                  opacity="0.92"
                />
                <path
                  d="M20 200 C 70 200, 90 115, 150 115 C 210 115, 230 205, 290 205 C 350 205, 370 120, 425 120"
                  stroke="#ECFEFF"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.65"
                />
              </g>
            </svg>

            {/* Glossy 3D anatomical heart render on upper-right */}
            <svg
              className={styles.heroHeart3d}
              viewBox="0 0 220 220"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <defs>
                <radialGradient id="heartBodyGrad" cx="36%" cy="32%" r="68%">
                  <stop offset="0%" stopColor="#FDA4AF" />
                  <stop offset="28%" stopColor="#F43F5E" />
                  <stop offset="68%" stopColor="#BE123C" />
                  <stop offset="100%" stopColor="#4C0519" />
                </radialGradient>
                <radialGradient id="heartAtriumGrad" cx="35%" cy="30%" r="65%">
                  <stop offset="0%" stopColor="#FB7185" />
                  <stop offset="55%" stopColor="#E11D48" />
                  <stop offset="100%" stopColor="#881337" />
                </radialGradient>
                <linearGradient id="aortaGrad" x1="20%" y1="0%" x2="90%" y2="100%">
                  <stop offset="0%" stopColor="#FDA4AF" />
                  <stop offset="45%" stopColor="#E11D48" />
                  <stop offset="100%" stopColor="#881337" />
                </linearGradient>
                <linearGradient id="venaCavaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#7DD3FC" />
                  <stop offset="50%" stopColor="#0284C7" />
                  <stop offset="100%" stopColor="#0C4A6E" />
                </linearGradient>
                <linearGradient id="pulmonaryGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#67E8F9" />
                  <stop offset="55%" stopColor="#0EA5E9" />
                  <stop offset="100%" stopColor="#0369A1" />
                </linearGradient>
                <linearGradient id="glossHighlight" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                </linearGradient>
                <filter id="heartShadow" x="-20%" y="-20%" width="145%" height="145%">
                  <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#020617" floodOpacity="0.42" />
                </filter>
              </defs>

              <g filter="url(#heartShadow)">
                {/* Superior Vena Cava */}
                <path
                  d="M66 36 C64 56, 65 78, 70 92 L90 90 C86 74, 86 52, 87 36 Z"
                  fill="url(#venaCavaGrad)"
                />
                <ellipse cx="76.5" cy="36" rx="10.5" ry="4.5" fill="#0369A1" stroke="#7DD3FC" strokeWidth="1.2" />

                {/* Ascending Aorta & Arch + Trunks */}
                <path
                  d="M95 92 C92 52, 114 28, 144 36 C158 40, 165 56, 160 76 L142 74 C144 62, 140 53, 130 52 C117 51, 112 66, 114 92 Z"
                  fill="url(#aortaGrad)"
                />
                {/* Brachiocephalic / Carotid / Subclavian branches */}
                <rect x="108" y="24" width="9" height="19" rx="4.5" transform="rotate(-12 108 24)" fill="url(#aortaGrad)" />
                <rect x="124" y="18" width="8.5" height="20" rx="4.2" fill="url(#aortaGrad)" />
                <rect x="140" y="21" width="8.5" height="19" rx="4.2" transform="rotate(14 140 21)" fill="url(#aortaGrad)" />

                {/* Pulmonary Artery Trunk */}
                <path
                  d="M110 102 C108 78, 128 64, 162 66 L160 83 C139 81, 128 88, 128 106 Z"
                  fill="url(#pulmonaryGrad)"
                />
                <path
                  d="M113 78 C126 70, 142 69, 155 71"
                  stroke="#E0F2FE"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.7"
                />

                {/* Right Atrium bulge */}
                <path
                  d="M54 114 C46 92, 66 76, 86 84 C98 89, 102 108, 94 128 Z"
                  fill="url(#heartAtriumGrad)"
                />

                {/* Main Myocardium / Ventricles (glossy anatomical silhouette) */}
                <path
                  d="M58 110 C48 134, 64 166, 104 190 C115 196, 128 197, 138 190 C166 172, 178 138, 169 108 C162 86, 140 78, 118 88 C100 96, 70 84, 58 110 Z"
                  fill="url(#heartBodyGrad)"
                />

                {/* Coronary Sulcus & LAD Vessel */}
                <path
                  d="M112 94 C112 122, 120 150, 125 184"
                  stroke="#FDA4AF"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  opacity="0.82"
                />
                <path
                  d="M115 126 C132 134, 145 148, 152 162 M119 148 C102 156, 92 166, 86 174"
                  stroke="#FECDD3"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  opacity="0.72"
                />

                {/* Glossy 3D specular highlights */}
                <path
                  d="M72 114 C82 102, 102 104, 106 118 C102 126, 82 128, 72 114 Z"
                  fill="url(#glossHighlight)"
                />
                <ellipse
                  cx="144"
                  cy="118"
                  rx="11"
                  ry="24"
                  transform="rotate(-14 144 118)"
                  fill="url(#glossHighlight)"
                  opacity="0.6"
                />
                <path
                  d="M116 48 C124 38, 138 38, 145 45"
                  stroke="#FFFFFF"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  opacity="0.72"
                />
              </g>
            </svg>
          </div>

          <div className={styles.heroTopFlex}>
            <div className={styles.heroContent} style={{ marginBottom: 0 }}>
              <div className={styles.heroGreeting}>
                <Sparkles size={13} color="#FDE68A" />
                <span>{greeting}, {name}!</span>
              </div>
              <h1 className={styles.heroTitle}>Your Medical Study Command Center</h1>
              <p className={styles.heroSub}>
                6-Year University Question Bank, High-Yield Video Lectures, AI Tutor &amp; Live 1v1 Battles.
              </p>
            </div>
            <div className={styles.heroCtaGroup}>
              <button type="button" className={styles.heroCtaPrimary} onClick={() => navigate('/telegram-media')}>
                <PlayCircle size={17} /> <span>Videos &amp; Notes</span>
              </button>
              <button type="button" className={styles.heroCtaSecondary} onClick={() => navigate('/battle')}>
                <Swords size={17} /> <span>1v1 Battle</span>
              </button>
            </div>
          </div>

          <div className={styles.heroBadges} style={{ marginTop: 18 }}>
            <div
              className={`${styles.heroBadge} ${styles.heroBadgeStreak}`}
              role="button"
              tabIndex={0}
              onClick={() => navigate('/learning-hub')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate('/learning-hub'); }}
              style={{ cursor: 'pointer' }}
              title="Open Study Planner & Streak"
            >
              <span className={styles.heroBadgeIcon}>🔥</span>
              <div>
                <div className={styles.heroBadgeValLight}>{animStreak} {animStreak === 1 ? 'Day' : 'Days'}</div>
                <div className={styles.heroBadgeLabelLight}>STUDY STREAK</div>
              </div>
            </div>
            <div
              className={`${styles.heroBadge} ${styles.heroBadgeRank}`}
              role="button"
              tabIndex={0}
              onClick={() => navigate('/leaderboard')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate('/leaderboard'); }}
              style={{ cursor: 'pointer' }}
              title="View Global Rankings"
            >
              <span className={styles.heroBadgeIcon}>🏆</span>
              <div>
                <div className={styles.heroBadgeValDark}>{rank ? `#${rank}` : '—'}</div>
                <div className={styles.heroBadgeLabelDark}>GLOBAL RANK</div>
              </div>
            </div>
            <div
              className={`${styles.heroBadge} ${styles.heroBadgePoints}`}
              role="button"
              tabIndex={0}
              onClick={() => navigate('/leaderboard')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate('/leaderboard'); }}
              style={{ cursor: 'pointer' }}
              title="View Leaderboard Points"
            >
              <span className={styles.heroBadgeIcon}>⚡</span>
              <div>
                <div className={styles.heroBadgeValDark}>{animPoints}</div>
                <div className={styles.heroBadgeLabelDark}>TOTAL POINTS</div>
              </div>
            </div>
            <div
              className={`${styles.heroBadge} ${styles.heroBadgeAccuracy}`}
              role="button"
              tabIndex={0}
              onClick={() => navigate('/profile')}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate('/profile'); }}
              style={{ cursor: 'pointer' }}
              title="View Performance & Accuracy"
            >
              <span className={styles.heroBadgeIcon}>🎯</span>
              <div>
                <div className={styles.heroBadgeValLight}>{accuracy}%</div>
                <div className={styles.heroBadgeLabelLight}>ACCURACY</div>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ FUNCTIONAL SEARCH BAR WITH LIVE SUBJECT AUTOCOMPLETE ═══ */}
        <div className={styles.searchWrap} ref={searchWrapRef}>
          <Search size={18} className={styles.searchIcon} />
          <input
            className={styles.searchInput}
            placeholder="Search subjects, topics, or MCQs (e.g. Anatomy, Pharmacology)..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchFocused(true);
            }}
            onFocus={() => setIsSearchFocused(true)}
            onKeyDown={handleSearchKeyDown}
          />
          {searchQuery && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              onClick={() => {
                setSearchQuery('');
                setIsSearchFocused(false);
              }}
              title="Clear search"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="button"
            className={`${styles.micBtn} ${isListening ? styles.micBtnActive : ''}`}
            onClick={handleVoiceSearch}
            title={isListening ? "Listening..." : "Voice Search"}
          >
            <Mic size={17} />
          </button>

          {/* Instant Search Results Dropdown */}
          {isSearchFocused && searchQuery.trim().length > 0 && (
            <div className={styles.searchDropdown}>
              <div className={styles.searchDropdownHeader}>
                <span>Matching Subjects ({searchResults.length})</span>
                <span style={{ fontSize: 10, color: '#94A3B8' }}>Press Enter to Open</span>
              </div>

              {searchResults.length > 0 ? (
                <div className={styles.searchResultsList}>
                  {searchResults.map((s, idx) => {
                    const cNum = s.courseNum || s.course?.match(/\d/)?.[0] || '1';
                    const theme = COURSE_THEMES[(parseInt(cNum) - 1) % COURSE_THEMES.length];
                    return (
                      <div
                        key={s.id || idx}
                        className={styles.searchResultItem}
                        onClick={() => handleSelectSubject(s)}
                      >
                        <div
                          className={styles.searchResultIconBox}
                          style={{ background: theme?.gradient || 'linear-gradient(135deg, #1E40AF, #3B82F6)' }}
                        >
                          <BookOpen size={16} color="#FFFFFF" strokeWidth={2.2} />
                        </div>
                        <div className={styles.searchResultInfo}>
                          <div className={styles.searchResultTitle}>{s.title}</div>
                          <div className={styles.searchResultSub}>
                            <span
                              className={styles.searchResultCourseTag}
                              style={{ background: theme?.pillBg || '#DBEAFE', color: theme?.pillText || '#1E40AF' }}
                            >
                              {s.course || `${cNum} Course`}
                            </span>
                            <span> • Tap to open subject & MCQs</span>
                          </div>
                        </div>
                        <ChevronRight size={16} color="#94A3B8" />
                      </div>
                    );
                  })}

                  <div
                    className={styles.searchAskAiFooter}
                    onClick={() => {
                      setIsSearchFocused(false);
                      navigate('/ask-ai', { state: { initialPrompt: searchQuery } });
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Brain size={16} color="#4F46E5" />
                      <span style={{ fontSize: 12.5, fontWeight: 700, color: '#312E81' }}>
                        Ask SAMU AI about "{searchQuery}"
                      </span>
                    </div>
                    <ArrowRight size={14} color="#4F46E5" />
                  </div>
                </div>
              ) : (
                <div className={styles.searchEmptyState}>
                  <p style={{ margin: '0 0 10px', fontSize: 13, color: '#64748B' }}>
                    No subjects directly matching <strong>"{searchQuery}"</strong>
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ fontSize: 12.5, padding: '7px 14px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => {
                      setIsSearchFocused(false);
                      navigate('/ask-ai', { state: { initialPrompt: searchQuery } });
                    }}
                  >
                    <Brain size={14} /> Ask SAMU AI Medical Tutor
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ═══ COURSES ════════════════════════════════════ */}
        <div className={styles.sectionHeader}>
          <span className="section-label">COURSES</span>
          <span className={styles.sectionSub}>{isSubscribed ? '✓ Full Access' : '🔒 Subscribe to Unlock'}</span>
        </div>
        {!isSubscribed && (
          <div className={styles.subBanner}>
            <div className={styles.subBannerLeft}>
              <Crown size={20} color="#FBBF24" />
              <div>
                <div className={styles.subBannerTitle}>Unlock All 6 Courses</div>
                <div className={styles.subBannerSub}>Thousands of MCQs, situational tasks & more</div>
              </div>
            </div>
            <Link to="/subscribe" className="btn btn-primary" style={{ fontSize:13, padding:'10px 18px', flexShrink:0 }}>Subscribe</Link>
          </div>
        )}
        {isSubscribed && daysLeft > 0 && daysLeft <= 7 && (
          <div className={styles.warnBanner}>⚠️ Subscription expires in <strong>{daysLeft} day{daysLeft !== 1 ? 's' : ''}</strong></div>
        )}
        <div className={styles.coursesGrid}>
          {courses.map((c, i) => {
            const theme = COURSE_THEMES[i % COURSE_THEMES.length];
            return (
              <button
                key={c.id}
                className={styles.courseCard}
                onClick={() => handleCourseClick(c)}
                style={{
                  '--course-accent': theme.accent,
                  '--course-border': theme.borderColor,
                  '--course-border-hover': theme.hoverBorder,
                  '--course-glow': theme.glowColor,
                  '--course-bg': theme.bgGradient,
                }}
              >
                <div className={styles.courseCardShine} />
                
                <div className={styles.courseIconBox} style={{ background: theme.gradient, boxShadow: `0 8px 20px -3px ${theme.glowColor}` }}>
                  <span className={styles.courseEmoji}>{theme.icon}</span>
                  {!isSubscribed && (
                    <div className={styles.courseLockBadge}>
                      <Lock size={10} color="rgba(255,255,255,0.9)" strokeWidth={2.8} />
                    </div>
                  )}
                </div>

                <div className={styles.courseInfo}>
                  <div className={styles.courseHeaderRow}>
                    <span className={styles.courseYearTag} style={{ background: theme.pillBg, color: theme.pillText }}>
                      {theme.year}
                    </span>
                    <span className={styles.courseAccessBadge} style={{ color: isSubscribed ? '#059669' : '#64748B' }}>
                      {isSubscribed ? '✓ Full Access' : '🔒 Locked'}
                    </span>
                  </div>
                  <div className={styles.courseTitle}>{c.title}</div>
                  <div className={styles.courseMetaRow}>
                    <span className={styles.courseMetaCount}>
                      <BookOpen size={13} strokeWidth={2.2} />
                      {c.subjectCount} Subjects
                    </span>
                    <span className={styles.courseDot}>•</span>
                    <span className={styles.courseSubtitle}>{theme.subtitle}</span>
                  </div>
                </div>

                <div className={styles.courseActionWrap}>
                  <div className={styles.courseActionBtn}>
                    <ChevronRight size={17} strokeWidth={2.4} />
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* ═══ FEATURE HUB (JUST BELOW COURSES TABS • ENLARGED BANANA AI STYLE) ═══ */}
        <div className={styles.sectionHeader}>
          <span className="section-label">FEATURE HUB</span>
          <span className={styles.sectionSub}>Quick Clinical Access</span>
        </div>
        <div className={styles.newHubGrid}>
          {NEW_HUB_ITEMS.map(item => {
            const IconComp = item.icon;
            const cardContent = (
              <>
                <div className={styles.newHubCardShine} />
                <div className={styles.newHubTopRow}>
                  <span className={styles.newHubTag} style={{ background: item.tagBg, color: item.tagColor }}>
                    {item.tag}
                  </span>
                </div>
                
                <div
                  className={styles.newHubIconBox}
                  style={{
                    background: item.iconBg,
                    boxShadow: `0 10px 22px -3px ${item.glowColor}`,
                    padding: item.iconImg ? '2px' : undefined,
                  }}
                >
                  {!item.iconImg && <div className={styles.newHubIconGloss} />}
                  {item.iconImg ? (
                    <img
                      src={item.iconImg}
                      alt={item.label}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '14px' }}
                    />
                  ) : (
                    <IconComp size={28} color="#FFFFFF" strokeWidth={2.4} />
                  )}
                </div>

                <div className={styles.newHubInfo}>
                  <div className={styles.newHubTitle}>{item.label}</div>
                  <div className={styles.newHubSubtitle}>{item.sub}</div>
                </div>
              </>
            );

            return item.href ? (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.newHubCard}
                style={{
                  '--hub-border': item.border,
                  '--hub-hover-border': item.hoverBorder,
                  '--hub-glow': item.glowColor,
                  '--hub-bg': item.cardBg,
                }}
              >
                {cardContent}
              </a>
            ) : (
              <button
                key={item.id}
                type="button"
                className={styles.newHubCard}
                onClick={() => navigate(item.to)}
                style={{
                  '--hub-border': item.border,
                  '--hub-hover-border': item.hoverBorder,
                  '--hub-glow': item.glowColor,
                  '--hub-bg': item.cardBg,
                }}
              >
                {cardContent}
              </button>
            );
          })}
        </div>

        {/* ═══ AI INSIGHTS ════════════════════════════════ */}
        <div className={styles.aiInsightCard}>
          <div className={styles.aiMascotBadge}>
            <MedicalBot3D size={92} expression="clinical" interactive title="Tap SAMU AI to switch expression" />
          </div>
          <div className={styles.aiContent}>
            <div className={styles.aiTitle}>
              <Sparkles size={14} color="#0D9488" /> AI Study Insight
            </div>
            <div className={styles.aiText}>
              You're doing great in Anatomy (85% accuracy), but Pharmacology scores have dropped recently. Consider focusing your next session on "Autonomic Nervous System Drugs".
            </div>
            <div className={styles.aiAction} onClick={() => navigate('/ask-ai')}>
              Generate Custom Quiz <ArrowRight size={14} />
            </div>
          </div>
        </div>

        {/* ═══ SUBJECT MASTERY ════════════════════════════ */}
        <div className={styles.sectionHeader}>
          <span className="section-label">SUBJECT MASTERY</span>
        </div>
        <div className={styles.masteryCard}>
          {[
            { label: 'Anatomy', pct: 85, color: '#10B981', grad: 'linear-gradient(90deg, #34D399 0%, #14B8A6 100%)' },
            { label: 'Microbiology', pct: 65, color: '#0284C7', grad: 'linear-gradient(90deg, #38BDF8 0%, #2563EB 100%)' },
            { label: 'Pharmacology', pct: 40, color: '#EF4444', grad: 'linear-gradient(90deg, #FB7185 0%, #EF4444 100%)' }
          ].map(m => (
            <div key={m.label} className={styles.masteryItem}>
              <div className={styles.masteryHeader}>
                <span className={styles.masteryLabel}>{m.label}</span>
                <span className={styles.masteryVal} style={{ color: m.color }}>{m.pct}%</span>
              </div>
              <div className={styles.masteryBarWrap}>
                <div className={styles.masteryBarFill} style={{ width: `${m.pct}%`, background: m.grad }} />
              </div>
            </div>
          ))}
        </div>

        {/* ═══ RECENT ACTIVITY & UPCOMING ═════════════════ */}
        <div className={styles.goalsRow} style={{ gridTemplateColumns: '1fr', gap: '0' }}>
          <div>
            <div className={styles.sectionHeader}>
              <span className="section-label">UPCOMING</span>
            </div>
            <div className={styles.tasksGrid}>
              <div className={`${styles.taskItem} ${styles.taskItemAmber}`}>
                <div className={styles.taskLeft}>
                  <div className={styles.taskIcon} style={{ background: '#FEF3C7' }}><Clock size={18} color="#D97706" /></div>
                  <div>
                    <div className={styles.taskTitle}>Physiology CBT Mock</div>
                    <div className={styles.taskTime}>Tomorrow, 10:00 AM</div>
                  </div>
                </div>
                <button className={styles.taskBtn}>Join</button>
              </div>
              <div className={`${styles.taskItem} ${styles.taskItemTeal}`}>
                <div className={styles.taskLeft}>
                  <div className={styles.taskIcon} style={{ background: '#CCFBF1' }}><Target size={18} color="#0D9488" /></div>
                  <div>
                    <div className={styles.taskTitle}>Daily Goal: 50 MCQs</div>
                    <div className={styles.taskTime}>15 remaining</div>
                  </div>
                </div>
                <button className={`${styles.taskBtn} ${styles.taskBtnTeal}`}>Resume</button>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 8 }}>
            <div className={styles.sectionHeader}>
              <span className="section-label">RECENT ACTIVITY</span>
            </div>
            <div className={styles.activityCard}>
              <div className={styles.activityItem}>
                <div className={styles.actIcon}><Trophy size={14} /></div>
                <div className={styles.actContent}>
                  <div className={styles.actTitle}>Quiz Battle won!</div>
                  <div className={styles.actMeta}>vs. JohnDoe • 2h ago</div>
                </div>
                <div className={styles.actScore}>+15 pts</div>
              </div>
              <div className={styles.activityItem}>
                <div className={styles.actIcon}><BookOpen size={14} /></div>
                <div className={styles.actContent}>
                  <div className={styles.actTitle}>Completed "Heart Failure"</div>
                  <div className={styles.actMeta}>Cardiology • Yesterday</div>
                </div>
                <div className={styles.actScore} style={{ color: '#0284C7' }}>88%</div>
              </div>
              <div className={styles.activityItem}>
                <div className={styles.actIcon}><Target size={14} /></div>
                <div className={styles.actContent}>
                  <div className={styles.actTitle}>Daily Streak 5 Days!</div>
                  <div className={styles.actMeta}>Bonus awarded • 2d ago</div>
                </div>
                <div className={styles.actScore} style={{ color: '#f59e0b' }}>+50 pts</div>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ SHIFTED TO BOTTOM: TODAY'S TARGETS & PERFORMANCE ANALYTICS (RESTYLED THEME) ═══ */}
        <div className={styles.sectionHeader}>
          <span className="section-label">TODAY'S TARGETS & STUDY METRICS</span>
          <span className={styles.sectionSub}>Daily Progress</span>
        </div>

        {/* 1. Today's Targets with vibrant medical theme */}
        <div className={styles.newTargetsGrid}>
          {/* Questions Goal */}
          <div className={styles.newTargetCardBlue}>
            <div className={styles.newTargetTop}>
              <div className={styles.newTargetIconBoxBlue}>
                <Target size={22} color="#FFFFFF" />
              </div>
              <div className={styles.newTargetInfo}>
                <span className={styles.newTargetLabel}>QUESTIONS GOAL</span>
                <div className={styles.newTargetNumbers}>
                  <span className={styles.newTargetDone}>{dailyGoal.done}</span>
                  <span className={styles.newTargetTotal}>/ {dailyGoal.target} MCQs</span>
                </div>
              </div>
              <span className={styles.newTargetPillBlue}>
                {Math.round((dailyGoal.done / dailyGoal.target) * 100)}% Done
              </span>
            </div>
            <div className={styles.newProgressTrack}>
              <div 
                className={styles.newProgressFillBlue} 
                style={{ width: `${Math.min(100, (dailyGoal.done / dailyGoal.target) * 100)}%` }} 
              />
            </div>
          </div>

          {/* Study Time */}
          <div className={styles.newTargetCardEmerald}>
            <div className={styles.newTargetTop}>
              <div className={styles.newTargetIconBoxEmerald}>
                <Clock size={22} color="#FFFFFF" />
              </div>
              <div className={styles.newTargetInfo}>
                <span className={styles.newTargetLabel}>STUDY DURATION</span>
                <div className={styles.newTargetNumbers}>
                  <span className={styles.newTargetDone}>{studyTime.done}</span>
                  <span className={styles.newTargetTotal}>/ {studyTime.target} mins</span>
                </div>
              </div>
              <span className={styles.newTargetPillEmerald}>
                {Math.round((studyTime.done / studyTime.target) * 100)}% On Track
              </span>
            </div>
            <div className={styles.newProgressTrack}>
              <div 
                className={styles.newProgressFillEmerald} 
                style={{ width: `${Math.min(100, (studyTime.done / studyTime.target) * 100)}%` }} 
              />
            </div>
          </div>
        </div>

        {/* 2. Redesigned Level & Experience Card with Royal Theme */}
        <div className={styles.newLevelCard}>
          <div className={styles.newLevelLeft}>
            <div className={styles.newLevelBadge}>
              <span className={styles.newLevelNum}>Lv.{level.num}</span>
            </div>
            <div>
              <div className={styles.newLevelTitle}>{level.title} • Medical Resident</div>
              <div className={styles.newLevelSub}>
                {level.next ? `${points} / ${level.next} XP to next milestone` : '🏆 Max Academic Level Reached!'}
              </div>
            </div>
          </div>
          <div className={styles.newLevelRight}>
            <div className={styles.newLevelBarTrack}>
              <div className={styles.newLevelBarFill} style={{ width: `${levelPct}%` }} />
            </div>
            <span className={styles.newLevelPct}>{levelPct}% Complete</span>
          </div>
        </div>

        {/* 3. Redesigned Performance Analytics Strip */}
        <div className={styles.newStatsGrid}>
          {[
            { icon:'📚', label:'Total Points', val: animPoints.toLocaleString(), col:'#0284C7', bg:'#F0F9FF', border:'#BAE6FD' },
            { icon:'🎯', label:'MCQ Accuracy', val: `${accuracy}%`, col:'#059669', bg:'#F0FDF4', border:'#A7F3D0' },
            { icon:'🏆', label:'Global Rank', val: rank ? `#${rank}` : 'Top 10%', col:'#D97706', bg:'#FFFBEB', border:'#FDE68A' },
            { icon:'🔥', label:'Study Streak', val: `${animStreak} Days`, col:'#E11D48', bg:'#FFF1F2', border:'#FECDD3' },
          ].map(s => (
            <div key={s.label} className={styles.newStatCard} style={{ background: s.bg, borderColor: s.border }}>
              <div className={styles.newStatIcon}>{s.icon}</div>
              <div className={styles.newStatVal} style={{ color: s.col }}>{s.val}</div>
              <div className={styles.newStatLabel}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* 4. Promotional Banner Carousel shifted to bottom */}
        <div className={styles.newBannerWrap}>
          {BANNERS.map((b, i) => (
            <div
              key={i}
              className={`${styles.newBanner} ${i === bannerIdx ? styles.newBannerActive : ''}`}
              style={{ background: b.grad }}
            >
              <span className={styles.newBannerEmoji}>{b.emoji}</span>
              <div className={styles.newBannerText}>
                <div className={styles.newBannerTitle}>{b.title}</div>
                <div className={styles.newBannerSub}>{b.sub}</div>
              </div>
              {i === 0 && <span className={styles.newCouponBadge}>TRH100</span>}
            </div>
          ))}
          <div className={styles.newBannerDots}>
            {BANNERS.map((_, i) => (
              <button 
                key={i} 
                className={`${styles.newBannerDot} ${i === bannerIdx ? styles.newBannerDotActive : ''}`}
                onClick={() => setBannerIdx(i)} 
              />
            ))}
          </div>
        </div>

        {/* ═══ LEADERBOARD PREVIEW ═══════════════════════ */}
        <div className={styles.sectionHeader}>
          <span className="section-label">TOP PERFORMERS</span>
          <Link to="/leaderboard" className={styles.seeAll}>See All →</Link>
        </div>
        <div className={styles.lbCard}>
          <div className={styles.podium}>
            {topThree.length === 0 ? (
              <div className={styles.lbEmpty}>Loading rankings…</div>
            ) : (
              topThree.map((u, i) => {
                const medals = ['🥇','🥈','🥉'];
                const colors = ['#D97706','#64748B','#EA580C'];
                const cardClass = i === 0 ? styles.podiumGold : i === 1 ? styles.podiumSilver : styles.podiumBronze;
                const uname = u.profiles?.full_name || `Player ${i+1}`;
                return (
                  <div key={i} className={`${styles.podiumItem} ${cardClass} ${i===0 ? styles.podiumFirst : ''}`}>
                    <div className={styles.podiumMedal}>{medals[i]}</div>
                    <div className={styles.podiumAvatar} style={{ background:`${colors[i]}22`, border:`2px solid ${colors[i]}` }}>
                      {uname[0]?.toUpperCase()}
                    </div>
                    <div className={styles.podiumName}>{uname.split(' ')[0]}</div>
                    <div className={styles.podiumPts} style={{ color: colors[i] }}>{u.total_points || 0}</div>
                  </div>
                );
              })
            )}
          </div>
          <Link to="/leaderboard" className={`btn btn-ghost ${styles.lbBtn}`}>
            <Trophy size={16} /> View Full Rankings
          </Link>
        </div>

        {/* ═══ STREAK TRACKER ════════════════════════════ */}
        <div className={styles.sectionHeader}>
          <span className="section-label">STUDY STREAK</span>
        </div>
        <div className={styles.streakCard}>
          <div className={styles.streakTop}>
            <div className={styles.streakFire}>🔥</div>
            <div>
              <div className={styles.streakNum}>{streak} Day{streak !== 1 ? 's' : ''}</div>
              <div className={styles.streakSub}>{streak > 0 ? 'Keep it going!' : 'Start your streak today!'}</div>
            </div>
          </div>
          <div className={styles.weekRow}>
            {weekDots.map((d, i) => (
              <div key={i} className={styles.weekItem}>
                <div className={`${styles.weekDot} ${d.active ? styles.weekDotActive : ''}`}>
                  {d.active ? '🔥' : ''}
                </div>
                <span className={styles.weekLabel}>{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ═══ REWARDS CARD ═══════════════════════════════ */}
        <div className={styles.rewardsCard}>
          <div className={styles.rewardsLeft}>
            <div className={styles.rewardsTitle}>🪙 Rewards</div>
            <div className={styles.rewardsSub}>Monthly winner gets <strong>₹49 cashback</strong></div>
            <div className={styles.rewardsBadges}>
              <span className={styles.coinBadge}>🪙 {points} Coins</span>
              {rank && <span className={styles.rankBadge}>🏆 Rank #{rank}</span>}
            </div>
          </div>
          <div className={styles.rewardsTrophy}>🏆</div>
        </div>

        {/* ═══ UPDATES FEED ═══════════════════════════════ */}
        <div className={styles.sectionHeader}>
          <span className="section-label">LATEST UPDATES</span>
        </div>
        <div className={styles.updatesCard}>
          {UPDATES.map((u, i) => (
            <div key={i} className={`${styles.updateRow} ${i < UPDATES.length - 1 ? styles.updateDivider : ''}`}>
              <span className={styles.updateIcon}>{u.icon}</span>
              <div className={styles.updateText}>{u.text}</div>
              <span className={styles.updateTime}>{u.time}</span>
            </div>
          ))}
        </div>

        {/* ═══ HIGH-YIELD CLINICAL PEARLS ════════════════ */}
        <div className={styles.sectionHeader}>
          <span className="section-label">HIGH-YIELD CLINICAL PEARLS</span>
          <span className={styles.sectionSub}>Quick Revision Facts</span>
        </div>
        <div className={styles.pearlsGrid}>
          {[
            { tag: 'ANATOMY', border: '#3B82F6', color: '#1D4ED8', bg: '#EFF6FF', title: 'Brachial Plexus C5–T1', text: 'Upper trunk injury (Erb-Duchenne) presents with "Waiter’s tip" deformity; lower trunk (Klumpke) causes claw hand.' },
            { tag: 'PHARMACOLOGY', border: '#10B981', color: '#047857', bg: '#ECFDF5', title: 'Beta-Blocker Toxicity', text: 'First-line antidote for severe beta-blocker overdose with refractory bradycardia/hypotension is IV Glucagon.' },
            { tag: 'PATHOLOGY', border: '#F59E0B', color: '#B45309', bg: '#FFFBEB', title: 'Reed-Sternberg Cells', text: 'CD15+ and CD30+ bilobed ("owl-eye") giant cells are the hallmark of Classical Hodgkin Lymphoma.' },
            { tag: 'SURGERY', border: '#F43F5E', color: '#BE123C', bg: '#FFF1F2', title: 'Beck’s Triad', text: 'Hypotension, muffled heart sounds, and elevated JVP indicate acute Cardiac Tamponade requiring pericardiocentesis.' },
          ].map((p) => (
            <div key={p.title} className={styles.pearlCard} style={{ borderTopColor: p.border }}>
              <span className={styles.pearlTag} style={{ color: p.color, background: p.bg }}>{p.tag}</span>
              <h4 className={styles.pearlTitle}>{p.title}</h4>
              <p className={styles.pearlText}>{p.text}</p>
            </div>
          ))}
        </div>

        {/* ═══ OFFER BANNER ════════════════════════════════ */}
        <div className={styles.offerBanner}>
          <div className={styles.offerLeft}>
            <div className={styles.offerTitle}>🎉 FREE THIS MONTH</div>
            <div className={styles.offerSub}>Use coupon at checkout</div>
            <div className={styles.couponBox}>TRH100</div>
          </div>
          <Link to="/subscribe" className={styles.offerBtn}>Claim Now →</Link>
        </div>

        <div style={{ height: '24px' }} />
      </div>

      <Footer />

      {/* ── Chatbot Floating 3D Robot & Speech Bubble ── */}
      {!isChatOpen && (showBotBubble || isFabHovered) && (
        <div
          className={styles.botSpeechBubble}
          onClick={() => setIsChatOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setIsChatOpen(true); }}
        >
          <span className={styles.botSpeechText}>
            {isFabHovered ? `👋 Hello ${firstName}! Tap to chat!` : activeFabMoment.text}
          </span>
          <button
            type="button"
            className={styles.botSpeechClose}
            onClick={(e) => {
              e.stopPropagation();
              setBotBubbleMuted(true);
              setShowBotBubble(false);
            }}
            aria-label="Hide greeting"
            title="Dismiss"
          >
            <X size={11} />
          </button>
        </div>
      )}

      <button
        className={styles.chatFab}
        onClick={() => setIsChatOpen(!isChatOpen)}
        onMouseEnter={() => setIsFabHovered(true)}
        onMouseLeave={() => setIsFabHovered(false)}
        title="Ask SAMU AI Tutor"
        aria-label="Ask SAMU AI Tutor"
      >
        <MedicalBot3D
          size={108}
          expression={fabExpr}
          interactive={false}
          showShadow
          showSparkles
        />
      </button>

      {isChatOpen && (
        <div className={styles.chatPanel}>
          <div className={styles.chatHeader}>
            <div className={styles.chatHeaderLeft}>
              <div className={styles.chatHeaderMascotWrap}>
                <MedicalBot3D
                  size={52}
                  expression={chatLoading ? 'thinking' : chatReplyPulse ? 'speaking' : 'happy'}
                  interactive
                  showShadow={false}
                  showSparkles={false}
                  title="Tap AI Bot to change expression"
                />
              </div>
              <div>
                <div className={styles.chatHeaderTitle}>SAMU AI Tutor</div>
                <div className={styles.chatHeaderSub}>High-Yield MBBS Assistant</div>
              </div>
            </div>
            <div className={styles.chatHeaderActions}>
              <button
                type="button"
                className={styles.chatClose}
                onClick={handleClearChat}
                title="Clear chat"
              >
                <RotateCcw size={14} />
              </button>
              <button
                type="button"
                className={styles.chatClose}
                onClick={() => navigate('/ask-ai')}
                title="Open full-screen Ask AI"
              >
                <Maximize2 size={14} />
              </button>
              <button
                type="button"
                className={styles.chatClose}
                onClick={() => setIsChatOpen(false)}
                title="Close"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className={styles.chatLangBar}>
            <span className={styles.chatLangLabel}>Language:</span>
            <div className={styles.chatLangPills}>
              {[
                { key: 'English', label: 'English' },
                { key: 'Hinglish', label: 'Hinglish' },
                { key: 'Malayalam', label: 'മലയാളം' }
              ].map((lang) => (
                <button
                  key={lang.key}
                  type="button"
                  className={`${styles.chatLangPill} ${chatLanguage === lang.key ? styles.chatLangPillActive : ''}`}
                  onClick={() => setChatLanguage(lang.key)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.chatMessages}>
            {chatMessages.map((msg, idx) => (
              <div key={idx} className={msg.role === 'user' ? styles.chatMsgUser : styles.chatMsgAI}>
                {msg.image && (
                  <img
                    src={msg.image}
                    alt="Uploaded medical question"
                    style={{ maxWidth: '100%', borderRadius: 10, marginBottom: 6, display: 'block' }}
                  />
                )}
                {msg.role === 'assistant' ? formatAIResponse(msg.content) : msg.content}
                {msg.requiresUpgrade && (
                  <Link to="/subscribe" className={styles.chatUpgradeLink}>
                    Unlock with Pro →
                  </Link>
                )}
                {msg.role === 'assistant' && idx > 0 && !msg.requiresUpgrade && (
                  <div className={styles.chatMsgFooter}>
                    <span style={{ fontSize: 10, color: '#94A3B8' }}>{chatLanguage}</span>
                    <button
                      type="button"
                      className={styles.chatCopyBtn}
                      onClick={() => handleCopyChatMsg(idx, msg.content)}
                    >
                      {copiedChatIdx === idx ? <><Check size={11} /> Copied</> : <><Copy size={11} /> Copy</>}
                    </button>
                  </div>
                )}
              </div>
            ))}
            {chatLoading && (
              <div className={styles.chatTyping}>
                <div className={styles.chatDot} />
                <div className={styles.chatDot} />
                <div className={styles.chatDot} />
              </div>
            )}
            <div ref={chatMessagesEndRef} />
          </div>

          <div className={styles.chatPrompts}>
            {['Explain HOCM', 'Amoxicillin MOA', 'Dose of paracetamol', 'What is COPD?'].map(prompt => (
              <button 
                key={prompt} 
                type="button"
                className={styles.chatPromptChip}
                onClick={() => handleSendChatMessage(prompt)}
                disabled={chatLoading}
              >
                {prompt}
              </button>
            ))}
          </div>

          {chatImage && (
            <div className={styles.chatImagePreviewBar}>
              <div className={styles.chatImageThumbWrap}>
                <img src={chatImage.preview} alt="Preview" className={styles.chatImageThumb} />
                <button
                  type="button"
                  className={styles.chatImageRemove}
                  onClick={() => {
                    setChatImage(null);
                    if (chatFileInputRef.current) chatFileInputRef.current.value = '';
                  }}
                >
                  <X size={11} />
                </button>
              </div>
              <span style={{ fontSize: 11.5, color: '#475569', fontWeight: 600 }}>Image ready to analyze</span>
            </div>
          )}

          <form 
            onSubmit={(e) => { e.preventDefault(); handleSendChatMessage(); }} 
            className={styles.chatInputArea}
          >
            <button
              type="button"
              className={styles.chatAttachBtn}
              onClick={() => chatFileInputRef.current?.click()}
              disabled={chatLoading}
              title="Upload MCQ or diagram image"
            >
              <ImageIcon size={16} />
            </button>
            <input
              type="file"
              ref={chatFileInputRef}
              onChange={handleChatImageSelect}
              accept="image/*"
              style={{ display: 'none' }}
            />
            <input
              type="text"
              className={styles.chatInput}
              placeholder="Type medical question..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={chatLoading}
            />
            <button 
              type="submit" 
              className={styles.chatSendBtn}
              disabled={chatLoading || (!chatInput.trim() && !chatImage)}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      )}

      {/* ═══ PROMO POP-UP MODAL ══════════════════════ */}
      {showPromoModal && latestCoupon && (
        <div className={styles.modalOverlay} onClick={handleDismissPromoModal}>
          <div className={styles.promoModalCard} onClick={e => e.stopPropagation()}>
            <button className={styles.modalCloseBtn} onClick={handleDismissPromoModal} title="Close">
              <X size={20} />
            </button>

            <div className={styles.promoModalIconBox}>
              <Gift size={36} color="#0284C7" />
            </div>

            <span className={styles.promoModalTag}>🎉 SPECIAL PROMO OFFER</span>
            <h2 className={styles.promoModalTitle}>Claim Your {latestCoupon.benefit}!</h2>
            <p className={styles.promoModalSub}>
              Special promotional offer for medical students! Unlock all 6 years curriculum, 8,000+ MCQs, clinical case tasks, and AI tutor.
            </p>

            <div className={styles.promoCodeBox}>
              <span className={styles.promoCodeText}>{latestCoupon.code}</span>
              <button 
                type="button"
                className={styles.promoCopyBtn}
                onClick={() => handleCopyCouponCode(latestCoupon.code)}
              >
                {copiedCode === latestCoupon.code ? '✓ Copied!' : 'Copy Code'}
              </button>
            </div>
            <div className={styles.promoRuleText}>
              🔒 Valid for 1-time redemption per student account.
            </div>

            <div className={styles.promoModalActions}>
              <button 
                className={styles.promoClaimBtn}
                onClick={() => {
                  setShowPromoModal(false);
                  navigate(`/subscribe?code=${latestCoupon.code}`);
                }}
              >
                Redeem Coupon Now →
              </button>
              <button 
                className={styles.promoDismissBtn}
                onClick={handleDismissPromoModal}
              >
                Don't show again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ FLOATING NOTIFICATION TOAST (LOGGED-IN USERS) ════════ */}
      {user && showLoginNotification && latestCoupon && (
        <div className={styles.floatingNotification}>
          <div className={styles.floatingNotifIcon}>
            <Gift size={20} color="#0284C7" />
          </div>
          <div className={styles.floatingNotifContent}>
            <div className={styles.floatingNotifTitle}>🎉 New Coupon Available!</div>
            <div className={styles.floatingNotifDesc}>
              Use code <strong>{latestCoupon.code}</strong> for {latestCoupon.benefit}! (1 use/account)
            </div>
            <div className={styles.floatingNotifBtns}>
              <button 
                className={styles.floatingNotifClaim}
                onClick={() => {
                  setShowLoginNotification(false);
                  navigate(`/subscribe?code=${latestCoupon.code}`);
                }}
              >
                Claim Now →
              </button>
            </div>
          </div>
          <button 
            className={styles.floatingNotifClose}
            onClick={() => {
              setShowLoginNotification(false);
              localStorage.setItem('samu_toast_dismissed_' + latestCoupon.code, 'true');
            }}
            title="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <BottomNav />
    </div>
  );
}
