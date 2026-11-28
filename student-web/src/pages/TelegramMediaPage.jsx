import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Film, BookOpen } from 'lucide-react';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import Footer from '../components/Footer';
import TelegramMediaSection from '../components/TelegramMediaSection';
import styles from './TelegramMediaPage.module.css';

export default function TelegramMediaPage() {
  const [searchParams] = useSearchParams();
  const channel = searchParams.get('channel') === 'notes' ? 'notes' : 'default';
  const isNotes = channel === 'notes';

  return (
    <div className={styles.page}>
      <Navbar />
      <main className={styles.container}>
        <div className={styles.hero}>
          <div className={styles.heroTop}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={16} />
              <span>Back to Home</span>
            </Link>
          </div>
          <div className={styles.heroTitleRow}>
            <div className={styles.heroIcon}>
              {isNotes ? <BookOpen size={28} /> : <Film size={28} />}
            </div>
            <div>
              <h1 className={styles.heroTitle}>
                {isNotes ? 'Study Notes & High-Yield Guides' : 'SAMU TIGERS Library'}
              </h1>
              <p className={styles.heroSub}>
                {isNotes
                  ? 'Read high-yield PDF guides, study notes & summaries streamed live from your Notes Telegram channel.'
                  : 'Watch lecture videos & read PDF notes directly on the website — streamed live from Telegram.'}
              </p>
            </div>
          </div>
        </div>

        <TelegramMediaSection key={channel} channel={channel} initialLimit={300} />
      </main>
      <Footer />
      <BottomNav />
    </div>
  );
}
