import { Link } from 'react-router-dom';
import {
  Stethoscope, HeartPulse, ShieldCheck, BookOpen,
  Pill, Brain, Video, Smartphone, Info
} from 'lucide-react';
import styles from './Footer.module.css';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.grid}>
          <div className={styles.brandCol}>
            <div className={styles.brandRow}>
              <div className={styles.logoBadge}>
                <Stethoscope size={20} color="#FFFFFF" />
              </div>
              <span className={styles.brandTitle}>
                SAMU <span className={styles.brandAccent}>MCQs</span>
              </span>
            </div>
            <p className={styles.brandDesc}>
              Official 6-Year Medical University Practice Platform — verified MCQs, clinical case tasks, AI tutor, personalised study planner, live 1v1 battles, drug reference, and high-yield lecture streams.
            </p>
            <div className={styles.trustPill}>
              <ShieldCheck size={14} color="#38BDF8" />
              <span>6 Courses · 8,000+ Verified Questions</span>
            </div>
            <div className={styles.platformBadges}>
              <span className={styles.platformBadge}>
                <Smartphone size={12} color="#38BDF8" /> Web &amp; Android App
              </span>
              <span className={styles.platformBadge}>
                <Video size={12} color="#38BDF8" /> 144p–1024p Lectures
              </span>
            </div>
          </div>

          <div className={styles.linkCol}>
            <h4 className={styles.colTitle}>Study Hub</h4>
            <Link to="/home" className={styles.link}>Practice MCQs</Link>
            <Link to="/telegram-media" className={styles.link}>Medical Learning Library</Link>
            <Link to="/learning-hub" className={styles.link}>AI Study Planner</Link>
            <Link to="/battle" className={styles.link}>1v1 Quiz Battle</Link>
            <Link to="/ask-ai" className={styles.link}>AI Medical Tutor</Link>
            <Link to="/community" className={styles.link}>Community Hub</Link>
          </div>

          <div className={styles.linkCol}>
            <h4 className={styles.colTitle}>Clinical Tools</h4>
            <Link to="/clinical-case" className={styles.link}>Clinical Cases</Link>
            <Link to="/drugs" className={styles.link}>Drug Database (1,000+)</Link>
            <Link to="/revision" className={styles.link}>Revision Engine</Link>
            <Link to="/bookmarks" className={styles.link}>Bookmarks (Saved Vault)</Link>
            <Link to="/leaderboard" className={styles.link}>Global Rankings</Link>
          </div>

          <div className={styles.linkCol}>
            <h4 className={styles.colTitle}>MBBS Courses</h4>
            <Link to="/course/1" className={styles.link}>1st Course (Pre-Clinical)</Link>
            <Link to="/course/2" className={styles.link}>2nd Course (Para-Clinical)</Link>
            <Link to="/course/3" className={styles.link}>3rd Course (Path / Pharm / Micro)</Link>
            <Link to="/course/4" className={styles.link}>4th Course (Clinical Core)</Link>
            <Link to="/course/5" className={styles.link}>5th Course (Specialties)</Link>
            <Link to="/course/6" className={styles.link}>6th Course (CRMI / Finals)</Link>
          </div>

          <div className={styles.linkCol}>
            <h4 className={styles.colTitle}>Account &amp; Support</h4>
            <Link to="/profile" className={styles.link}>My Profile</Link>
            <Link to="/subscribe" className={styles.link}>Subscription Plans</Link>
            <Link to="/notifications" className={styles.link}>Notifications</Link>
            <Link to="/guidance" className={styles.link}>Study Guidance</Link>
            <Link to="/help" className={styles.link}>Help Desk &amp; Support</Link>
          </div>
        </div>

        <div className={styles.highlightsRow}>
          <div className={styles.highlightItem}>
            <BookOpen size={14} color="#38BDF8" />
            <span><strong>6 Years</strong> Complete MBBS Curriculum</span>
          </div>
          <div className={styles.highlightItem}>
            <Pill size={14} color="#38BDF8" />
            <span><strong>1,000+</strong> Systemic Pharmacology Drugs</span>
          </div>
          <div className={styles.highlightItem}>
            <Brain size={14} color="#38BDF8" />
            <span><strong>AI Tutor</strong> Linked Explanations &amp; Planner</span>
          </div>
          <div className={styles.highlightItem}>
            <Video size={14} color="#38BDF8" />
            <span><strong>Data-Saver</strong> Video Streaming (144p–1024p)</span>
          </div>
        </div>

        <div className={styles.disclaimerBar}>
          <Info size={13} color="#94A3B8" style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Educational &amp; Academic Reference Notice: Content, MCQs, clinical cases, and drug summaries are designed strictly for MBBS university exam preparation and medical education, not as a substitute for professional clinical judgment or patient care.
          </span>
        </div>

        <div className={styles.bottomBar}>
          <span className={styles.copy}>
            © {new Date().getFullYear()} SAMU MCQs Medical Platform. All rights reserved.
          </span>
          <span className={styles.madeWith}>
            <HeartPulse size={14} color="#38BDF8" /> Built for Future Doctors
          </span>
        </div>
      </div>
    </footer>
  );
}
