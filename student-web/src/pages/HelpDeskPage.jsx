import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  HelpCircle, Send, ChevronLeft, Ticket, CheckCircle,
  MessageSquare, RefreshCw, Clock, ShieldCheck, ExternalLink
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import styles from './HelpDeskPage.module.css';

async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

const CATEGORIES = [
  'General Support',
  'Payment Issue',
  'Login Problem',
  'Technical Bug',
  'Content Correction',
  'Account & Device',
];

const STATUS_META = {
  PENDING: { label: 'Pending', bg: '#FEF3C7', color: '#92400E' },
  OPEN: { label: 'Open', bg: '#FEF3C7', color: '#92400E' },
  IN_PROGRESS: { label: 'In Progress', bg: '#DBEAFE', color: '#1E40AF' },
  RESOLVED: { label: 'Resolved', bg: '#D1FAE5', color: '#065F46' },
  CLOSED: { label: 'Closed', bg: '#E2E8F0', color: '#475569' },
};

export default function HelpDeskPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialCat = CATEGORIES.includes(searchParams.get('category'))
    ? searchParams.get('category')
    : 'General Support';
  const initialOrderId = searchParams.get('orderId') || '';
  const initialTitle = searchParams.get('subject')
    || (initialOrderId ? `Payment Issue - Order ${initialOrderId}` : '');

  const [title, setTitle] = useState(initialTitle);
  const [category, setCategory] = useState(initialCat);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');

  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadTickets = useCallback(async () => {
    if (!user?.id) {
      setLoadingTickets(false);
      return;
    }
    setLoadingTickets(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/support/my-tickets`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setTickets(data);
        setSelectedTicket((prev) => {
          if (prev) {
            const refreshed = data.find((t) => t.id === prev.id);
            if (refreshed) return refreshed;
          }
          return data[0] || null;
        });
      }
    } catch (err) {
      console.error('Failed to load tickets:', err);
    } finally {
      setLoadingTickets(false);
    }
  }, [user?.id]);

  const loadMessages = useCallback(async (ticketId) => {
    if (!ticketId) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/support/messages/${ticketId}`, {
        headers: authHeaders,
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setMessages(data);
      }
    } catch (err) {
      console.error('Failed to load ticket messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    if (selectedTicket?.id) {
      loadMessages(selectedTicket.id);
    } else {
      setMessages([]);
    }
  }, [selectedTicket?.id, loadMessages]);

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError('Please enter both a subject and a detailed description.');
      return;
    }
    if (!user?.id) {
      setError('Please log in to submit a support ticket.');
      return;
    }

    setSubmitting(true);
    setError('');
    setSuccessMsg('');

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/support/ticket`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          title: title.trim(),
          category,
          description: description.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to submit ticket');

      setSuccessMsg('Ticket submitted! You can track status and replies below.');
      setTitle('');
      setDescription('');
      setSelectedTicket(data);
      await loadTickets();
    } catch (err) {
      console.error('Ticket error:', err);
      setError(err.message || 'Failed to submit ticket. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedTicket?.id || !user?.id || sendingReply) return;

    setSendingReply(true);
    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`${API_BASE_URL}/api/support/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({
          ticketId: selectedTicket.id,
          message: replyText.trim(),
          isAdminReply: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to send message');

      setMessages((prev) => [...prev, data]);
      setReplyText('');
    } catch (err) {
      setError(err.message || 'Could not send reply.');
    } finally {
      setSendingReply(false);
    }
  };

  const getPriorityBadge = (cat) => {
    if (['Payment Issue', 'Login Problem'].includes(cat)) return { text: 'High Priority', bg: '#FEE2E2', color: '#991B1B' };
    if (['Technical Bug', 'Content Correction'].includes(cat)) return { text: 'Medium Priority', bg: '#FEF3C7', color: '#92400E' };
    return { text: 'Standard', bg: '#E0F2FE', color: '#0369A1' };
  };

  const priorityMeta = getPriorityBadge(category);

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.header}>
          <Link to="/home" className={styles.backBtn}>
            <ChevronLeft size={20} />
            <span>Back to Dashboard</span>
          </Link>
          <div className={styles.titleRow}>
            <div className={styles.titleWrap}>
              <div className={styles.iconBox}>
                <HelpCircle size={26} color="#E11D48" />
              </div>
              <div>
                <h1 className={styles.title}>Help Desk & Support</h1>
                <p className={styles.sub}>Submit a ticket, track resolution status, and chat directly with our support team.</p>
              </div>
            </div>
            <a
              href="https://t.me/mrx4u"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.telegramPill}
            >
              <span>Telegram @mrx4u</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </div>

        <div className={styles.grid}>
          {/* Left: Create Ticket Form */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <Ticket size={18} color="#E11D48" />
              <span>Create New Support Ticket</span>
              <span
                className={styles.priorityChip}
                style={{ background: priorityMeta.bg, color: priorityMeta.color }}
              >
                {priorityMeta.text}
              </span>
            </div>

            {successMsg && (
              <div className={styles.successBox}>
                <CheckCircle size={17} />
                <span>{successMsg}</span>
              </div>
            )}
            {error && <div className={styles.errorBox}>{error}</div>}

            <form onSubmit={handleSubmitTicket} className={styles.form}>
              <div className={styles.inputGroup}>
                <label className={styles.label}>Category</label>
                <select
                  className={styles.select}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={submitting}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Subject</label>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="E.g. Payment verification, Question correction, Login issue"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Description</label>
                <textarea
                  className={styles.textarea}
                  placeholder="Describe your issue clearly (include UTR/Order ID or topic name if relevant)..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <button type="submit" className={styles.submitBtn} disabled={submitting}>
                <Send size={16} />
                <span>{submitting ? 'Submitting Ticket...' : 'Submit Ticket'}</span>
              </button>
            </form>
          </div>

          {/* Right: My Tickets & Conversation */}
          <div className={styles.card}>
            <div className={styles.cardHeader}>
              <MessageSquare size={18} color="#0284C7" />
              <span>My Tickets ({tickets.length})</span>
              <button
                type="button"
                className={styles.refreshBtn}
                onClick={loadTickets}
                disabled={loadingTickets}
                title="Refresh tickets"
              >
                <RefreshCw size={14} className={loadingTickets ? styles.spin : ''} />
                <span>Refresh</span>
              </button>
            </div>

            {loadingTickets ? (
              <div className={styles.emptyState}>Loading your tickets...</div>
            ) : tickets.length === 0 ? (
              <div className={styles.emptyState}>
                <Ticket size={34} color="#94A3B8" />
                <p>No support tickets yet. Create one on the left if you need help!</p>
              </div>
            ) : (
              <>
                <div className={styles.ticketList}>
                  {tickets.map((t) => {
                    const st = STATUS_META[(t.status || 'PENDING').toUpperCase()] || STATUS_META.PENDING;
                    const isSelected = selectedTicket?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`${styles.ticketItem} ${isSelected ? styles.ticketItemActive : ''}`}
                        onClick={() => setSelectedTicket(t)}
                      >
                        <div className={styles.ticketTop}>
                          <strong className={styles.ticketTitle}>{t.title || t.category}</strong>
                          <span className={styles.statusBadge} style={{ background: st.bg, color: st.color }}>
                            {st.label}
                          </span>
                        </div>
                        <div className={styles.ticketMeta}>
                          <span>{t.category || 'Support'}</span>
                          <span>•</span>
                          <span><Clock size={11} style={{ verticalAlign: -1, marginRight: 3 }} />{new Date(t.created_at).toLocaleDateString()}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedTicket && (
                  <div className={styles.threadBox}>
                    <div className={styles.threadHeader}>
                      <div>
                        <div className={styles.threadTitle}>{selectedTicket.title}</div>
                        <div className={styles.threadDesc}>{selectedTicket.description}</div>
                      </div>
                    </div>

                    {selectedTicket.admin_notes && (
                      <div className={styles.adminNoteBox}>
                        <ShieldCheck size={15} />
                        <div>
                          <strong>Support Team Note:</strong> {selectedTicket.admin_notes}
                        </div>
                      </div>
                    )}

                    <div className={styles.messagesList}>
                      {loadingMessages ? (
                        <div className={styles.threadEmpty}>Loading conversation...</div>
                      ) : messages.length === 0 ? (
                        <div className={styles.threadEmpty}>No replies yet. You can add a follow-up message below.</div>
                      ) : (
                        messages.map((m) => (
                          <div
                            key={m.id}
                            className={m.is_admin_reply ? styles.msgAdmin : styles.msgStudent}
                          >
                            <div className={styles.msgSender}>
                              {m.is_admin_reply ? 'Support Team' : 'You'} • {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                            <div>{m.message}</div>
                          </div>
                        ))
                      )}
                    </div>

                    <form onSubmit={handleSendReply} className={styles.replyForm}>
                      <input
                        type="text"
                        className={styles.replyInput}
                        placeholder="Write a follow-up reply..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        disabled={sendingReply}
                      />
                      <button
                        type="submit"
                        className={styles.replyBtn}
                        disabled={sendingReply || !replyText.trim()}
                      >
                        <Send size={15} />
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
