import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft, ChevronDown, ChevronUp, Search, Compass, BookOpen,
  CheckCircle2, Users, Library, Swords, Brain, CalendarDays, Stethoscope,
  Pill, Bookmark, Trophy, CreditCard, User, BarChart3, LifeBuoy,
  ShieldAlert, ShieldCheck, Rocket, ArrowRight, MessageCircle, FileQuestion,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import styles from './GuidancePage.module.css';

const GUIDE_SECTIONS = [
  {
    id: 1,
    icon: Compass,
    iconColor: '#0E6BA8',
    iconBg: '#E0F2FE',
    title: 'Dashboard & Navigation',
    summary: 'Overview of your personal dashboard and all 14 main navigation tools.',
    searchText: 'dashboard navigation samu mcqs practice community library battle ai tutor study planner clinical cases drug database bookmarks leaderboard plans guidance admin panel',
    render: () => (
      <>
        <p>After logging in, you will access your personal dashboard. From the dashboard, you can access all available learning tools, courses, practice resources, and account features.</p>
        <h4>Main Navigation</h4>
        <ul>
          <li>SAMU MCQs</li>
          <li>Practice MCQs</li>
          <li>Community Hub</li>
          <li>Medical Learning Library</li>
          <li>1v1 Battle</li>
          <li>AI Tutor</li>
          <li>Study Planner</li>
          <li>Clinical Cases</li>
          <li>Drug Database</li>
          <li>Bookmarks</li>
          <li>Leaderboard</li>
          <li>Plans</li>
          <li>Guidance</li>
          <li>Admin Panel (Authorized administrators only)</li>
        </ul>
        <p>Your dashboard provides quick access to your medical learning activities.</p>
      </>
    ),
  },
  {
    id: 2,
    icon: BookOpen,
    iconColor: '#0D9488',
    iconBg: '#F0FDFA',
    title: 'SAMU MCQs – Course Navigation',
    summary: 'Course → Subject → Topic → Task Type → MCQs across 1st to 6th Course.',
    searchText: 'course navigation subject topic task questions situational tasks 1st 2nd 3rd 4th 5th 6th subscription',
    render: () => (
      <>
        <p>This is the main question-practice section of the platform. Follow this learning structure:</p>
        <div className={styles.calloutFlow}>Course → Subject → Topic → Task Type → MCQs</div>
        <h4>How to start</h4>
        <ol>
          <li>Open SAMU MCQs from the dashboard.</li>
          <li>Select your academic course.</li>
          <li>Choose your subject.</li>
          <li>Select the topic you want to study.</li>
          <li>
            Choose a task type:
            <ul>
              <li>Task Questions</li>
              <li>Situational Tasks</li>
            </ul>
          </li>
          <li>Start solving MCQs.</li>
        </ol>
        <h4>Available Courses</h4>
        <p>The platform provides academic content for:</p>
        <ul>
          <li>1st Course</li>
          <li>2nd Course</li>
          <li>3rd Course</li>
          <li>4th Course</li>
          <li>5th Course</li>
          <li>6th Course</li>
        </ul>
        <p>Each course contains its respective subjects and topics.</p>
        <div className={styles.calloutWarn}>
          <strong>Important:</strong> Premium questions and restricted content require an active subscription.
        </div>
      </>
    ),
  },
  {
    id: 3,
    icon: CheckCircle2,
    iconColor: '#059669',
    iconBg: '#ECFDF5',
    title: 'Practice MCQs',
    summary: 'Instant feedback, explanations, progress stats, retry wrong answers, and bookmarks.',
    searchText: 'practice mcqs instant feedback highlighting explanation statistics retry incorrect bookmark',
    render: () => (
      <>
        <p>Use Practice MCQs to improve your knowledge through regular question-solving sessions.</p>
        <h4>Available features</h4>
        <ul>
          <li>One question at a time.</li>
          <li>Multiple-choice answers.</li>
          <li>Instant correct or incorrect feedback.</li>
          <li>Correct answer highlighting.</li>
          <li>Short explanations.</li>
          <li>Question progress tracking.</li>
          <li>Correct and incorrect answer statistics.</li>
          <li>Review previous attempts.</li>
          <li>Retry incorrectly answered questions.</li>
          <li>Bookmark important questions.</li>
        </ul>
        <h4>How to practise effectively</h4>
        <ol>
          <li>Select a subject and topic.</li>
          <li>Read the question carefully.</li>
          <li>Select your answer.</li>
          <li>Review the correct answer.</li>
          <li>Read the explanation.</li>
          <li>Continue to the next question.</li>
        </ol>
        <div className={styles.calloutTip}>
          Do not simply memorize answers. Understand why an option is correct.
        </div>
      </>
    ),
  },
  {
    id: 4,
    icon: Users,
    iconColor: '#6366F1',
    iconBg: '#EEF2FF',
    title: 'Community Hub',
    summary: 'Connect with medical students, discuss subjects, and share study strategies.',
    searchText: 'community hub discuss medical subjects share resources guidelines professional',
    render: () => (
      <>
        <p>Community Hub connects medical students and creates a collaborative learning environment.</p>
        <p>Students can use the community to:</p>
        <ul>
          <li>Discuss medical subjects.</li>
          <li>Share educational resources.</li>
          <li>Ask academic questions.</li>
          <li>Exchange study strategies.</li>
          <li>Discuss university examinations.</li>
          <li>Connect with other medical students.</li>
          <li>Share useful learning materials.</li>
        </ul>
        <h4>Community Guidelines</h4>
        <ul>
          <li>Respect all members.</li>
          <li>Share educational content only.</li>
          <li>Avoid spam and misleading information.</li>
          <li>Do not share copyrighted materials without permission.</li>
          <li>Maintain professional communication.</li>
        </ul>
      </>
    ),
  },
  {
    id: 5,
    icon: Library,
    iconColor: '#8B5CF6',
    iconBg: '#F5F3FF',
    title: 'Medical Learning Library',
    summary: 'MBBS notes, textbooks, PDFs, revision materials, and video lectures.',
    searchText: 'medical learning library notes pdf textbooks lectures prepladder marrow cerebellum btr dr najeeb videos',
    render: () => (
      <>
        <p>Access educational resources and study materials from one place. The Medical Learning Library is designed to help students find supplementary medical learning resources.</p>
        <h4>Learning resources may include</h4>
        <ul>
          <li>MBBS notes.</li>
          <li>Subject-wise study materials.</li>
          <li>PDF resources.</li>
          <li>Medical textbooks and references.</li>
          <li>Lecture resources.</li>
          <li>Revision materials.</li>
          <li>Examination preparation resources.</li>
          <li>Educational videos.</li>
        </ul>
        <h4>Video Learning Resources</h4>
        <p>Students may find learning resources and lectures from educational platforms and educators, including:</p>
        <ul>
          <li>PrepLadder</li>
          <li>Marrow</li>
          <li>Cerebellum</li>
          <li>BTR</li>
          <li>Dr. Najeeb</li>
          <li>Other medical education resources.</li>
        </ul>
        <p>Availability depends on the resources uploaded or linked to the library. Use these materials for supplementary learning alongside your university curriculum.</p>
      </>
    ),
  },
  {
    id: 6,
    icon: Swords,
    iconColor: '#DC2626',
    iconBg: '#FEF2F2',
    title: '1v1 Battle – Live Quiz Competition',
    summary: 'Real-time multiplayer quiz rooms with shared questions, timer, and rankings.',
    searchText: '1v1 battle live quiz competition room code multiplayer timer score ranking',
    render: () => (
      <>
        <p>Challenge another medical student in a real-time quiz competition. This feature helps improve speed, accuracy, and examination confidence.</p>
        <h4>How to play</h4>
        <ol>
          <li>Open 1v1 Battle.</li>
          <li>Create a new battle room or join an existing room.</li>
          <li>Share or enter the room code.</li>
          <li>Wait for the opponent.</li>
          <li>Start the competition.</li>
          <li>Answer the same questions as your opponent.</li>
          <li>Check the final results.</li>
        </ol>
        <h4>Battle Features</h4>
        <ul>
          <li>Real-time multiplayer competition.</li>
          <li>Shared quiz questions.</li>
          <li>Countdown timer.</li>
          <li>Answer submission.</li>
          <li>Performance tracking.</li>
          <li>Score calculation.</li>
          <li>Final ranking.</li>
          <li>Battle history.</li>
        </ul>
        <h4>Scoring</h4>
        <p>Performance is evaluated using correct answers and answering speed, according to the battle rules.</p>
        <div className={styles.calloutTip}>
          <strong>Tip:</strong> Accuracy matters more than random guessing. Compete to improve your knowledge, not just your ranking.
        </div>
      </>
    ),
  },
  {
    id: 7,
    icon: Brain,
    iconColor: '#7C3AED',
    iconBg: '#F5F3FF',
    title: 'AI Tutor',
    summary: 'Digital medical assistant for physiology, pathology, pharmacology, and MCQs.',
    searchText: 'ai tutor explain physiology pathology pharmacology mechanisms summarize mcqs diabetes flowchart',
    render: () => (
      <>
        <p>AI Tutor is your digital medical learning assistant. Use it to understand difficult concepts, revise topics, and clarify medical questions.</p>
        <h4>You can ask AI Tutor to</h4>
        <ul>
          <li>Explain medical concepts in simple language.</li>
          <li>Understand physiology and pathology.</li>
          <li>Explain pharmacology mechanisms.</li>
          <li>Summarize medical topics.</li>
          <li>Clarify difficult MCQs.</li>
          <li>Explain clinical terminology.</li>
          <li>Generate practice questions.</li>
          <li>Understand disease mechanisms.</li>
          <li>Revise important examination topics.</li>
        </ul>
        <h4>Recommended way to ask questions</h4>
        <p>Instead of asking: <em>&ldquo;Explain diabetes.&rdquo;</em></p>
        <div className={styles.calloutFlow}>
          Try: &ldquo;Explain the pathophysiology of Type 2 Diabetes Mellitus from basic to advanced MBBS level with a flowchart and clinical examples.&rdquo;
        </div>
        <div className={styles.calloutWarn}>
          <strong>Important:</strong> AI-generated information is for educational support. Always verify clinical decisions and medical information using reliable references and professional guidance.
        </div>
      </>
    ),
  },
  {
    id: 8,
    icon: CalendarDays,
    iconColor: '#0284C7',
    iconBg: '#E0F2FE',
    title: 'AI Study Planner',
    summary: 'Organize daily goals, weekly schedules, topic completion, and revision.',
    searchText: 'ai study planner daily goals weekly plans subject revision reminders progress',
    render: () => (
      <>
        <p>Study Planner helps you organize your academic preparation. Use it to create a structured study schedule and monitor your progress.</p>
        <h4>Suggested features</h4>
        <ul>
          <li>Daily study goals.</li>
          <li>Weekly study plans.</li>
          <li>Subject-wise planning.</li>
          <li>Topic completion tracking.</li>
          <li>Revision schedules.</li>
          <li>Examination preparation.</li>
          <li>Study reminders.</li>
          <li>Progress monitoring.</li>
        </ul>
        <h4>How to use</h4>
        <ol>
          <li>Open Study Planner.</li>
          <li>Set your academic goals.</li>
          <li>Select subjects and topics.</li>
          <li>Organize your study sessions.</li>
          <li>Track completed activities.</li>
          <li>Review your progress regularly.</li>
        </ol>
        <div className={styles.calloutTip}>
          <strong>Study Tip:</strong> Divide large subjects into smaller topics and schedule regular revision sessions.
        </div>
      </>
    ),
  },
  {
    id: 9,
    icon: Stethoscope,
    iconColor: '#0F766E',
    iconBg: '#F0FDFA',
    title: 'Clinical Cases',
    summary: 'Progressive diagnostics, history, investigations, and clinical decision-making.',
    searchText: 'clinical cases patient history symptoms findings investigations differential diagnosis reasoning',
    render: () => (
      <>
        <p>Clinical Cases helps students develop clinical reasoning and apply theoretical knowledge to practical situations.</p>
        <h4>How to use</h4>
        <ol>
          <li>Open Clinical Cases.</li>
          <li>Select an available case.</li>
          <li>Read the patient&apos;s history.</li>
          <li>Review symptoms and clinical findings.</li>
          <li>Analyze investigation results.</li>
          <li>Answer the clinical questions.</li>
          <li>Review the explanations and learning points.</li>
        </ol>
        <h4>Learning Objectives</h4>
        <ul>
          <li>Develop clinical reasoning.</li>
          <li>Understand disease presentation.</li>
          <li>Interpret clinical findings.</li>
          <li>Connect pathology with clinical medicine.</li>
          <li>Improve differential diagnosis skills.</li>
          <li>Practise clinical decision-making.</li>
        </ul>
        <p>Clinical cases are educational simulations and should not replace real clinical supervision.</p>
      </>
    ),
  },
  {
    id: 10,
    icon: Pill,
    iconColor: '#0E6BA8',
    iconBg: '#EFF6FF',
    title: 'Drug Database',
    summary: 'Classifications, mechanisms of action, indications, side effects, and interactions.',
    searchText: 'drug database pharmacology generic classifications mechanism indications adverse effects contraindications interactions dosage',
    render: () => (
      <>
        <p>Drug Database provides an organized way to study medicines and pharmacology.</p>
        <h4>Drug information may include</h4>
        <ul>
          <li>Generic drug names.</li>
          <li>Drug classifications.</li>
          <li>Mechanism of action.</li>
          <li>Therapeutic indications.</li>
          <li>Pharmacological effects.</li>
          <li>Adverse effects.</li>
          <li>Contraindications.</li>
          <li>Important drug interactions.</li>
          <li>Dosage information where available.</li>
        </ul>
        <h4>How to use</h4>
        <ol>
          <li>Open Drug Database.</li>
          <li>Search for a drug by name.</li>
          <li>Open its details.</li>
          <li>Review its pharmacological properties.</li>
          <li>Compare related drugs when studying.</li>
        </ol>
        <div className={styles.calloutWarn}>
          <strong>Important:</strong> Drug information is intended for educational purposes. Verify prescribing information using current official references before clinical use.
        </div>
      </>
    ),
  },
  {
    id: 11,
    icon: Bookmark,
    iconColor: '#D97706',
    iconBg: '#FFFBEB',
    title: 'Bookmarks',
    summary: 'Save high-yield, difficult, or incorrect MCQs for fast last-minute revision.',
    searchText: 'bookmarks save important questions high yield revision difficult',
    render: () => (
      <>
        <p>Bookmarks allow you to save important questions for future revision.</p>
        <h4>How to use</h4>
        <ol>
          <li>Open an MCQ.</li>
          <li>Select the Bookmark option.</li>
          <li>The question will be saved to your bookmarks.</li>
          <li>Open Bookmarks from the main navigation.</li>
          <li>Review your saved questions whenever needed.</li>
        </ol>
        <h4>Use bookmarks for</h4>
        <ul>
          <li>Difficult questions.</li>
          <li>Important examination topics.</li>
          <li>Questions you answered incorrectly.</li>
          <li>High-yield concepts.</li>
          <li>Last-minute revision.</li>
        </ul>
      </>
    ),
  },
  {
    id: 12,
    icon: Trophy,
    iconColor: '#F59E0B',
    iconBg: '#FEFCE8',
    title: 'Global Leaderboard',
    summary: 'Daily, Weekly, Monthly, and overall rankings across quizzes and battles.',
    searchText: 'global leaderboard ranking daily weekly monthly performance battle scores',
    render: () => (
      <>
        <p>Compete with medical students across the platform. The Leaderboard displays student performance and rankings.</p>
        <h4>Leaderboard Categories</h4>
        <ul>
          <li>Daily Ranking.</li>
          <li>Weekly Ranking.</li>
          <li>Monthly Ranking.</li>
          <li>Overall Performance (if available).</li>
        </ul>
        <p>Your ranking may be influenced by quiz performance and battle scores, according to the platform&apos;s scoring system.</p>
        <h4>How to improve your ranking</h4>
        <ul>
          <li>Practise MCQs regularly.</li>
          <li>Participate in quiz battles.</li>
          <li>Improve answer accuracy.</li>
          <li>Revise incorrect questions.</li>
          <li>Maintain consistent study activity.</li>
        </ul>
      </>
    ),
  },
  {
    id: 13,
    icon: CreditCard,
    iconColor: '#0D9488',
    iconBg: '#F0FDFA',
    title: 'Plans & Subscription',
    summary: 'How to subscribe, submit Direct UPI payment verification, and track approval.',
    searchText: 'plans subscription upi qr payment verification transaction id i have paid active',
    render: () => (
      <>
        <p>The Plans section provides information about available subscription options. Some educational content and premium features require an active subscription.</p>
        <h4>Subscription Process</h4>
        <ol>
          <li>Open Plans.</li>
          <li>Review the available plan.</li>
          <li>Select your preferred plan.</li>
          <li>Follow the displayed payment instructions.</li>
          <li>Submit the required payment information.</li>
          <li>Wait for payment verification.</li>
          <li>Check your subscription status.</li>
        </ol>
        <h4>Payment Verification (Direct UPI)</h4>
        <ol>
          <li>Complete the payment using the displayed UPI details or QR code.</li>
          <li>Copy your transaction/reference ID.</li>
          <li>Return to the website.</li>
          <li>Select &ldquo;I Have Paid&rdquo;.</li>
          <li>Enter your transaction ID.</li>
          <li>Upload payment proof if requested.</li>
          <li>Submit your payment request.</li>
        </ol>
        <p>Your payment request will remain pending until it is verified.</p>
        <div className={styles.calloutWarn}>
          <strong>Important:</strong>
          <ul>
            <li>Payment submission does not mean automatic subscription activation.</li>
            <li>Do not submit false transaction IDs.</li>
            <li>Do not make duplicate payments for an already submitted request.</li>
            <li>Subscription access is activated only after successful verification and approval.</li>
            <li>Rejected or unauthorized payment requests do not receive premium access.</li>
          </ul>
        </div>
        <p>Your profile displays your subscription status and expiry information.</p>
      </>
    ),
  },
  {
    id: 14,
    icon: User,
    iconColor: '#2563EB',
    iconBg: '#EFF6FF',
    title: 'Profile & Account Management',
    summary: 'Manage your student profile, subscription status, learning stats, and AI Medical CV.',
    searchText: 'profile account management name email photo subscription expiry statistics bookmarks logout',
    render: () => (
      <>
        <p>Your profile contains your personal account and learning information.</p>
        <h4>Profile Information</h4>
        <ul>
          <li>Student name.</li>
          <li>Registered email address.</li>
          <li>Profile photograph.</li>
          <li>Subscription status.</li>
          <li>Subscription expiry date.</li>
          <li>Remaining subscription days.</li>
        </ul>
        <h4>Learning Statistics</h4>
        <ul>
          <li>Total attempted MCQs.</li>
          <li>Correct answers.</li>
          <li>Incorrect answers.</li>
          <li>Accuracy percentage.</li>
          <li>Quiz performance.</li>
          <li>Battle results.</li>
          <li>Saved bookmarks.</li>
          <li>Wrong questions.</li>
          <li>Attempt history.</li>
        </ul>
        <h4>Account Management</h4>
        <ul>
          <li>View account details.</li>
          <li>Check subscription status.</li>
          <li>Renew your plan.</li>
          <li>Review learning history.</li>
          <li>Manage available settings.</li>
          <li>Log out securely.</li>
        </ul>
        <p>Always use your registered email account when contacting support about account-related issues.</p>
      </>
    ),
  },
  {
    id: 15,
    icon: BarChart3,
    iconColor: '#4F46E5',
    iconBg: '#EEF2FF',
    title: 'Exam Results & Performance History',
    summary: 'Review past exam scores, accuracy, pass/fail status, and weak subjects.',
    searchText: 'exam results performance history score accuracy pass fail time taken attempt date',
    render: () => (
      <>
        <p>Review your previous examination attempts and identify areas requiring improvement.</p>
        <h4>Available information may include</h4>
        <ul>
          <li>Examination title.</li>
          <li>Total questions.</li>
          <li>Correct answers.</li>
          <li>Incorrect answers.</li>
          <li>Final score.</li>
          <li>Accuracy percentage.</li>
          <li>Pass or fail status, where applicable.</li>
          <li>Time taken.</li>
          <li>Attempt date.</li>
        </ul>
        <p>Use your examination history to identify weak subjects and plan targeted revision.</p>
      </>
    ),
  },
  {
    id: 16,
    icon: LifeBuoy,
    iconColor: '#E11D48',
    iconBg: '#FFF1F2',
    title: 'Help Desk & Technical Support',
    summary: 'Troubleshooting common issues and contacting direct support via @mrx4u.',
    searchText: 'help desk support common issues premium pending mcqs login incorrect question telegram mrx4u',
    render: () => (
      <>
        <p>If you encounter technical problems, payment issues, or difficulties accessing the website, use the available support options.</p>
        <h4>Common Issues</h4>
        <ol>
          <li>
            <strong>Unable to access premium content</strong>
            <ul>
              <li>Check your subscription status and confirm your expiry date.</li>
              <li>Contact support if payment was approved but access remains locked.</li>
            </ul>
          </li>
          <li>
            <strong>Payment pending</strong>
            <ul>
              <li>Check your payment request status and keep your transaction ID available.</li>
              <li>Wait for administrator verification.</li>
            </ul>
          </li>
          <li>
            <strong>MCQs not loading</strong>
            <ul>
              <li>Check your internet connection, refresh the website, or log out and log in again.</li>
            </ul>
          </li>
          <li>
            <strong>Login problems</strong>
            <ul>
              <li>Check your registered email, complete email verification if requested, or use account recovery.</li>
            </ul>
          </li>
          <li>
            <strong>Incorrect question or answer</strong>
            <ul>
              <li>Report the question through the support channel with subject, topic, and question details.</li>
            </ul>
          </li>
          <li>
            <strong>Website or application problems</strong>
            <ul>
              <li>Refresh the page, clear browser cache if necessary, and contact technical support with a screenshot and description.</li>
            </ul>
          </li>
        </ol>
        <h4>Direct Support</h4>
        <p>
          Telegram Support: <a href="https://t.me/mrx4u" target="_blank" rel="noopener noreferrer" style={{ color: '#0284C7', fontWeight: 800 }}>@mrx4u</a>
        </p>
        <p>When contacting support, provide your registered email address, description of the issue, relevant screenshot, and payment transaction ID (if applicable).</p>
        <div className={styles.calloutWarn}>
          Never share your password or OTP with anyone.
        </div>
      </>
    ),
  },
  {
    id: 17,
    icon: ShieldAlert,
    iconColor: '#B45309',
    iconBg: '#FEF3C7',
    title: 'Admin Panel',
    summary: 'Restricted administrative console for managing users, MCQs, and payments.',
    searchText: 'admin panel restricted analytics user course subject topic mcq bulk upload pdf docx payment verification',
    render: () => (
      <>
        <p>The Admin Panel is a restricted section available only to authorized administrators. It provides tools for managing the educational platform.</p>
        <h4>Administrative Functions</h4>
        <ul>
          <li>Dashboard analytics.</li>
          <li>User management.</li>
          <li>Course, Subject, and Topic management.</li>
          <li>MCQ management &amp; Bulk question uploads (PDF and DOCX imports).</li>
          <li>Question preview and editing.</li>
          <li>Payment verification &amp; Subscription management.</li>
          <li>User access management, platform analytics, and content updates.</li>
        </ul>
        <p>Unauthorized users cannot access administrative functions.</p>
      </>
    ),
  },
  {
    id: 18,
    icon: ShieldCheck,
    iconColor: '#0A3154',
    iconBg: '#E2E8F0',
    title: 'Important Platform Rules',
    summary: '10 essential rules for fair usage, account security, and academic integrity.',
    searchText: 'platform rules credentials unauthorized battles fraudulent payment respect ai terms secure',
    render: () => (
      <ol>
        <li>Use your own registered account.</li>
        <li>Do not share your login credentials.</li>
        <li>Do not attempt unauthorized access.</li>
        <li>Do not misuse multiplayer battles.</li>
        <li>Do not submit fraudulent payment information.</li>
        <li>Respect other students in the Community Hub.</li>
        <li>Report incorrect educational content.</li>
        <li>Do not misuse AI tools.</li>
        <li>Follow the platform&apos;s subscription terms.</li>
        <li>Keep your account information secure.</li>
      </ol>
    ),
  },
  {
    id: 19,
    icon: Rocket,
    iconColor: '#0D9488',
    iconBg: '#CCFBF1',
    title: 'Recommended Study Strategy',
    summary: '8-step daily workflow from learning concepts to competing on the leaderboard.',
    searchText: 'recommended study strategy step learn understand practise analyze revise apply compete track',
    render: () => (
      <>
        <p>For the best learning experience, follow this suggested routine:</p>
        <ul>
          <li><strong>Step 1 – Learn:</strong> Study the topic using university notes and the Medical Learning Library.</li>
          <li><strong>Step 2 – Understand:</strong> Use AI Tutor to clarify difficult concepts.</li>
          <li><strong>Step 3 – Practise:</strong> Solve topic-wise MCQs.</li>
          <li><strong>Step 4 – Analyze:</strong> Review incorrect answers and explanations.</li>
          <li><strong>Step 5 – Revise:</strong> Save important questions in Bookmarks.</li>
          <li><strong>Step 6 – Apply:</strong> Practise Clinical Cases to develop clinical reasoning.</li>
          <li><strong>Step 7 – Compete:</strong> Participate in 1v1 Battles to improve speed and accuracy.</li>
          <li><strong>Step 8 – Track:</strong> Monitor your performance through your Profile and Leaderboard.</li>
        </ul>
      </>
    ),
  },
];

export default function GuidancePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [openIds, setOpenIds] = useState(() => new Set([1]));

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return GUIDE_SECTIONS;
    return GUIDE_SECTIONS.filter((sec) =>
      `${sec.id} ${sec.title} ${sec.summary} ${sec.searchText}`.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const toggleSection = (id) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allExpanded = filteredSections.length > 0 && filteredSections.every((s) => openIds.has(s.id));
  const handleToggleAll = () => {
    if (allExpanded) {
      setOpenIds(new Set());
    } else {
      setOpenIds(new Set(filteredSections.map((s) => s.id)));
    }
  };

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.topBar}>
          <Link to="/home" className={styles.backBtn}>
            <ChevronLeft size={18} />
            <span>Back to Dashboard</span>
          </Link>
          <button type="button" onClick={handleToggleAll} className={styles.expandAllBtn}>
            {allExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            <span>{allExpanded ? 'Collapse All Sections' : 'Expand All 19 Sections'}</span>
          </button>
        </div>

        <section className={styles.heroBanner}>
          <div className={styles.heroGrid} />
          <div className={styles.heroContent}>
            <div className={styles.heroBadge}>
              <FileQuestion size={13} />
              <span>SAMU MCQs · Complete Website User Guide</span>
            </div>
            <h1 className={styles.title}>Website Guidance &amp; User Manual</h1>
            <p className={styles.sub}>
              Your Complete Medical Learning &amp; Examination Preparation Platform — every feature explained step-by-step across 19 sections.
            </p>
            <div className={styles.searchWrap}>
              <Search size={17} className={styles.searchIcon} />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guide (e.g. UPI payment, 1v1 Battle, AI Tutor, Drug Database)..."
                className={styles.searchInput}
                aria-label="Search Website User Guide"
              />
            </div>
          </div>
        </section>

        <div className={styles.sectionsList}>
          {filteredSections.length === 0 ? (
            <div className={styles.guideCard} style={{ padding: 28, textAlign: 'center', color: '#64748B', fontWeight: 700 }}>
              No guide sections match &ldquo;{searchQuery}&rdquo;. Try another keyword.
            </div>
          ) : (
            filteredSections.map((sec) => {
              const isOpen = Boolean(searchQuery.trim()) || openIds.has(sec.id);
              const Icon = sec.icon;
              return (
                <article key={sec.id} className={styles.guideCard}>
                  <button
                    type="button"
                    onClick={() => toggleSection(sec.id)}
                    className={styles.guideHeaderBtn}
                    aria-expanded={isOpen}
                  >
                    <div className={styles.numIconBox} style={{ background: sec.iconBg }}>
                      <Icon size={21} color={sec.iconColor} />
                    </div>
                    <div className={styles.headerTextCol}>
                      <div className={styles.headerTitleRow}>
                        <span className={styles.sectionNum}>#{sec.id}</span>
                        <h2 className={styles.cardTitle}>{sec.title}</h2>
                      </div>
                      <p className={styles.cardSummary}>{sec.summary}</p>
                    </div>
                    {isOpen ? <ChevronUp size={19} color="#64748B" /> : <ChevronDown size={19} color="#64748B" />}
                  </button>
                  {isOpen && (
                    <div className={styles.guideBody}>
                      {sec.render()}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        <footer className={styles.footer}>
          <h3 className={styles.footerTitle}>Start Your Medical Learning Journey!</h3>
          <p className={styles.footerTagline}>
            SAMU MCQs – Learn Better. Practise Smarter. Perform Better.
          </p>
          <div className={styles.footerActions}>
            <Link to="/home" className={styles.footerPrimary}>
              <span>Go to Dashboard</span>
              <ArrowRight size={16} />
            </Link>
            <a
              href="https://t.me/mrx4u"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.footerSupport}
            >
              <MessageCircle size={16} />
              <span>Telegram Support: @mrx4u</span>
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
