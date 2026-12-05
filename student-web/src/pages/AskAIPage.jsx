import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Send, Camera, Paperclip, Mic, X, ChevronLeft,
  RotateCcw, Copy, Check
} from 'lucide-react';
import Navbar from '../components/Navbar';
import BookmarkButton from '../components/BookmarkButton';
import { formatAIResponse } from '../utils/formatAIResponse';
import { requestAI } from '../utils/aiClient';
import MedicalBot3D from '../components/MedicalBot3D';
import styles from './AskAIPage.module.css';

const INITIAL_PAGE_MSG = {
  role: 'assistant',
  content: 'Hello! I am **SAMU AI**. Ask me any medical question or upload an image of an MCQ, ECG, or X-ray for a high-yield clinical explanation.',
};

const STUDY_MODES = [
  {
    id: 'high-yield',
    label: '✓ High-Yield Exam Mode',
    dot: '#22D3EE',
    botExpr: 'happy',
    instruction: 'Provide high-yield MBBS/FMGE exam bullet points.',
  },
  {
    id: 'mcq-solver',
    label: '⚡ MCQ Solver',
    dot: '#FBBF24',
    botExpr: 'excited',
    instruction: 'Identify the single best answer and briefly explain why distractors are wrong.',
  },
  {
    id: 'clinical-diff',
    label: '🩺 Clinical Case Diff',
    dot: '#F59E0B',
    botExpr: 'clinical',
    instruction: 'Give top differential diagnoses, red-flag features, investigations, and management.',
  },
  {
    id: 'viva-drills',
    label: '📚 Viva Drills',
    dot: '#5EEAD4',
    botExpr: 'wink',
    instruction: 'Answer concisely like a university oral viva examiner check-list.',
  },
  {
    id: 'image-solver',
    label: '🧪 Image Solver',
    dot: '#67E8F9',
    botExpr: 'clinical',
    instruction: 'Analyze the clinical image, ECG, radiograph, or MCQ photo thoroughly.',
  },
];

const QUICK_PROMPTS = [
  {
    subject: 'Pathology',
    prompt: 'Explain HOCM pathophysiology',
    badgeBg: '#F3E8FF',
    badgeColor: '#7E22CE',
  },
  {
    subject: 'Pharmacology',
    prompt: 'Amoxicillin mechanism of action',
    badgeBg: '#DCFCE7',
    badgeColor: '#15803D',
  },
  {
    subject: 'Physiology',
    prompt: 'Frank-Starling law of the heart',
    badgeBg: '#FFEDD5',
    badgeColor: '#C2410C',
  },
  {
    subject: 'Anatomy',
    prompt: 'Cranial nerves summary',
    badgeBg: '#FFE4E6',
    badgeColor: '#BE123C',
  },
  {
    subject: 'Cardiology',
    prompt: 'ECG changes in acute STEMI',
    badgeBg: '#FEE2E2',
    badgeColor: '#B91C1C',
  },
  {
    subject: 'Biochemistry',
    prompt: 'Metabolic acidosis vs alkalosis',
    badgeBg: '#FEF3C7',
    badgeColor: '#B45309',
  },
];

export default function AskAIPage() {
  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem('samu_ai_page_chat');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [INITIAL_PAGE_MSG];
  });
  const location = useLocation();
  const [input, setInput] = useState(() => location.state?.prefill || location.state?.initialPrompt || '');
  const [language, setLanguage] = useState('English');
  const [studyMode, setStudyMode] = useState('high-yield');
  const [selectedImage, setSelectedImage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [replySpeaking, setReplySpeaking] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [showJumpBottom, setShowJumpBottom] = useState(false);

  const chatBoxRef = useRef(null);
  const newAiMsgRef = useRef(null);
  const fileInputRef = useRef(null);
  const prevMsgLenRef = useRef(messages.length);
  const initialMountRef = useRef(true);

  // Persist messages cleanly without triggering unwanted auto-scroll
  useEffect(() => {
    try {
      const toSave = messages.slice(-25).map(({ role, content, sourcePath, requiresUpgrade }) => ({
        role, content, sourcePath, requiresUpgrade
      }));
      sessionStorage.setItem('samu_ai_page_chat', JSON.stringify(toSave));
    } catch {}
  }, [messages]);

  // Scroll ONCE to the TOP of a newly created AI response bubble, then leave scroll to user
  useEffect(() => {
    if (initialMountRef.current) {
      initialMountRef.current = false;
      prevMsgLenRef.current = messages.length;
      return;
    }

    const addedCount = messages.length - prevMsgLenRef.current;
    prevMsgLenRef.current = messages.length;

    const lastMsg = messages[messages.length - 1];
    if (addedCount > 0 && lastMsg?.role === 'assistant') {
      requestAnimationFrame(() => {
        newAiMsgRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      setReplySpeaking(true);
      const t = setTimeout(() => setReplySpeaking(false), 2400);
      return () => clearTimeout(t);
    }
  }, [messages]);

  const handleChatScroll = () => {
    const el = chatBoxRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowJumpBottom(distFromBottom > 110);
  };

  const handleJumpToBottom = () => {
    const el = chatBoxRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  const processImageFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be smaller than 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSelectedImage({
        file,
        preview: reader.result,
        base64: reader.result.split(',')[1],
      });
      setStudyMode('image-solver');
    };
    reader.readAsDataURL(file);
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) processImageFile(file);
  };

  const handleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = language === 'Russian' ? 'ru-RU' : 'en-US';
    recognition.interimResults = false;
    setIsListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const removeImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClearChat = () => {
    setMessages([INITIAL_PAGE_MSG]);
    removeImage();
    try { sessionStorage.removeItem('samu_ai_page_chat'); } catch {}
  };

  const handleCopy = (idx, text) => {
    navigator.clipboard?.writeText(text || '');
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1500);
  };

  const activeModeObj = STUDY_MODES.find((m) => m.id === studyMode) || STUDY_MODES[0];

  const sendMessage = async (overrideText) => {
    const requestText = (overrideText ?? input).trim();
    const requestImage = overrideText ? null : selectedImage?.base64;
    const requestPreview = overrideText ? null : selectedImage?.preview;

    if ((!requestText && !requestImage) || isLoading) return;

    const userMessage = {
      role: 'user',
      content: requestText || 'Analyze this medical image',
      image: requestPreview,
    };
    setMessages((prev) => [...prev, userMessage]);

    if (!overrideText) {
      setInput('');
      setSelectedImage(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }

    setIsLoading(true);

    try {
      const recentHistory = messages.slice(-6).map((m) => ({ role: m.role, content: m.content }));
      const modeContext =
        studyMode !== 'high-yield'
          ? [{ role: 'user', content: `Preferred study format: ${activeModeObj.instruction}` }, ...recentHistory]
          : recentHistory;

      const data = await requestAI({
        question: requestText,
        language,
        history: modeContext,
        imageBase64: requestImage || null,
        prompt: requestText,
      });

      const replyContent = requestImage
        ? [
            data.question && data.question !== 'Image Analysis' ? `**Detected Question:** ${data.question}` : '',
            data.answer ? `**${data.answer}**` : '',
            data.explanation || data.response || data.reply || '',
          ].filter(Boolean).join('\n\n')
        : (data.response || data.reply || data.analysis || data.answer || "I'm sorry, I couldn't process that.");

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: replyContent,
          sourcePath: data.path || (data.source ? `Source: ${data.source}` : null),
        },
      ]);
    } catch (error) {
      console.error('AI Error:', error);
      if (error.status === 403) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: error.message || 'Active subscription required to use SAMU AI Tutor.',
            requiresUpgrade: true,
          },
        ]);
      } else if (error.status === 401) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: 'Your session expired. Please refresh the page or sign in again.',
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: `Sorry, I encountered an error: ${error.message}`,
          },
        ]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  const botExpression = isLoading
    ? 'thinking'
    : replySpeaking
      ? 'speaking'
      : activeModeObj.botExpr;

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        {/* ═══ HERO BANNER ═══════════════════════════════════════════ */}
        <div className={styles.header}>
          <div className={styles.headerGridOverlay} />
          <div className={styles.headerTopRow}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={17} />
              <span>Back</span>
            </Link>

            <div className={styles.headerControls}>
              <div className={styles.langSwitch}>
                {[
                  { key: 'English', label: 'EN' },
                  { key: 'Hinglish', label: 'Hinglish' },
                  { key: 'Russian', label: 'Russian' },
                ].map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    className={`${styles.langBtn} ${language === l.key ? styles.langBtnActive : ''}`}
                    onClick={() => setLanguage(l.key)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={styles.clearBtn}
                onClick={handleClearChat}
                title="Clear conversation history"
              >
                <RotateCcw size={14} />
                <span>Clear History</span>
              </button>
            </div>
          </div>

          <div className={styles.heroMainRow}>
            <div className={styles.heroMascotSlot}>
              <MedicalBot3D
                size={112}
                expression={botExpression}
                interactive
                showShadow
                showSparkles
                title="Move pointer for 3D tilt or tap to cycle expression"
              />
            </div>
            <div className={styles.heroTextCol}>
              <h1 className={styles.headerTitle}>SAMU AI Tutor</h1>
              <p className={styles.headerSub}>
                Your personal MBBS medical AI assistant — text Q&amp;A &amp; MCQ image solver.
              </p>

              {/* MBBS Study Mode Switches */}
              <div className={styles.studyModesRow}>
                {STUDY_MODES.map((m) => {
                  const active = studyMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`${styles.studyModeBtn} ${active ? styles.studyModeActive : ''}`}
                      onClick={() => {
                        setStudyMode(m.id);
                        if (m.id === 'image-solver' && !selectedImage) {
                          fileInputRef.current?.click();
                        }
                      }}
                    >
                      <span
                        className={styles.modeDot}
                        style={{
                          background: m.dot,
                          boxShadow: active ? `0 0 8px ${m.dot}` : 'none',
                        }}
                      />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* ═══ CATEGORIZED SAMPLE PROMPTS ════════════════════════════ */}
        <div className={styles.quickBtns}>
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item.prompt}
              type="button"
              className={styles.quickBtn}
              onClick={() => sendMessage(item.prompt)}
              disabled={isLoading}
            >
              <span
                className={styles.subjectBadge}
                style={{ background: item.badgeBg, color: item.badgeColor }}
              >
                {item.subject}
              </span>
              <span>• {item.prompt}</span>
            </button>
          ))}
        </div>

        {/* ═══ CHAT CONTAINER & MEDIA DROPZONE INTERFACE ════════════ */}
        <div className={styles.workspacePanel}>
          <div className={styles.workspaceGrid}>
            {/* Left Chat Flow Column */}
            <div className={styles.chatScrollShell}>
              <div
                className={styles.chatBox}
                ref={chatBoxRef}
                onScroll={handleChatScroll}
              >
                {messages.map((msg, idx) => {
                  const isNewestAi = idx === messages.length - 1 && msg.role === 'assistant';
                  return (
                    <div
                      key={idx}
                      ref={isNewestAi ? newAiMsgRef : null}
                      className={msg.role === 'user' ? styles.msgUser : styles.msgAI}
                    >
                      {msg.image && (
                        <img
                          src={msg.image}
                          alt="User upload"
                          style={{
                            maxWidth: '100%',
                            maxHeight: 260,
                            borderRadius: 10,
                            marginBottom: 8,
                            display: 'block',
                          }}
                        />
                      )}
                      {msg.role === 'assistant' ? formatAIResponse(msg.content) : msg.content}
                      {msg.requiresUpgrade && (
                        <Link to="/subscribe" className={styles.upgradeBtn}>
                          Unlock with Pro →
                        </Link>
                      )}
                      {msg.role === 'assistant' && idx > 0 && !msg.requiresUpgrade && (
                        <div className={styles.msgFooter}>
                          <span className={styles.sourceTag}>{msg.sourcePath || language}</span>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <BookmarkButton
                              variant="pill"
                              size={13}
                              item={{
                                content_type: 'ai_response',
                                content_id: `ai_${idx}_${String(msg.content || '').slice(0, 60)}`,
                                title: (messages[idx - 1]?.content || 'AI Tutor Explanation').slice(0, 140),
                                description: (msg.content || '').replace(/[#*`]/g, '').slice(0, 320),
                                subject: 'SAMU AI Tutor',
                                topic: msg.sourcePath || language,
                                target_route: '/ask-ai',
                                metadata: { language, sourcePath: msg.sourcePath },
                              }}
                            />
                            <button
                              type="button"
                              className={styles.copyBtn}
                              onClick={() => handleCopy(idx, msg.content)}
                            >
                              {copiedIdx === idx ? (
                                <><Check size={12} /> Copied</>
                              ) : (
                                <><Copy size={12} /> Copy</>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Start-Up Feature Quick-Cards before chats occur */}
                {messages.length <= 1 && !isLoading && (
                  <div className={styles.startupCardsGrid}>
                    <button
                      type="button"
                      className={styles.startupCard}
                      onClick={() => {
                        setStudyMode('image-solver');
                        fileInputRef.current?.click();
                      }}
                    >
                      <span
                        className={styles.startupCardBadge}
                        style={{ background: '#FEF3C7', color: '#B45309' }}
                      >
                        📸
                      </span>
                      <div className={styles.startupCardTitle}>📸 Solve Photo MCQs</div>
                      <div className={styles.startupCardSub}>
                        Upload screenshots, ECG strips, or radiology slides for instant step-by-step analysis.
                      </div>
                    </button>

                    <button
                      type="button"
                      className={styles.startupCard}
                      onClick={() => {
                        setStudyMode('mcq-solver');
                        sendMessage('Summarize beta-blocker mechanisms, selective vs non-selective drugs, and key adverse effects');
                      }}
                    >
                      <span
                        className={styles.startupCardBadge}
                        style={{ background: '#FEE2E2', color: '#B91C1C' }}
                      >
                        💊
                      </span>
                      <div className={styles.startupCardTitle}>💊 Drug MOA &amp; Side Effects</div>
                      <div className={styles.startupCardSub}>
                        Rapid high-yield pharmacology breakdowns, antidotes, and contraindications.
                      </div>
                    </button>

                    <button
                      type="button"
                      className={styles.startupCard}
                      onClick={() => {
                        setStudyMode('clinical-diff');
                        sendMessage('Present a high-yield clinical vignette with differential diagnoses for acute chest pain');
                      }}
                    >
                      <span
                        className={styles.startupCardBadge}
                        style={{ background: '#CCFBF1', color: '#0F766E' }}
                      >
                        🏥
                      </span>
                      <div className={styles.startupCardTitle}>🏥 Clinical Diagnosis cases</div>
                      <div className={styles.startupCardSub}>
                        Work through differentials, red-flag signs, and next-best investigation steps.
                      </div>
                    </button>
                  </div>
                )}

                {isLoading && (
                  <div className={styles.msgAI}>
                    <div className={styles.typing}>
                      <div className={styles.dot} />
                      <div className={styles.dot} />
                      <div className={styles.dot} />
                    </div>
                  </div>
                )}
              </div>

              {showJumpBottom && (
                <button
                  type="button"
                  className={styles.jumpBottomBtn}
                  onClick={handleJumpToBottom}
                >
                  <span>↓ Jump to Bottom</span>
                </button>
              )}
            </div>

            {/* Right-Aligned Media Dropzone */}
            <div className={styles.dropzoneColumn}>
              <div
                className={`${styles.dropzone} ${isDragging ? styles.dropzoneDragging : ''}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
              >
                {selectedImage ? (
                  <div className={styles.dropzonePreviewBox}>
                    <img
                      src={selectedImage.preview}
                      alt="Selected medical image preview"
                      className={styles.dropzonePreviewImg}
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeImage();
                      }}
                      style={{
                        background: '#F43F5E',
                        color: '#FFFFFF',
                        border: 'none',
                        borderRadius: 999,
                        padding: '5px 12px',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <X size={13} /> Remove Photo
                    </button>
                  </div>
                ) : (
                  <>
                    <div className={styles.dropzoneIcons}>
                      <Camera size={20} />
                      <Paperclip size={18} />
                    </div>
                    <div className={styles.dropzoneTitle}>
                      Drop MCQ image / ECG / X-ray
                    </div>
                    <div className={styles.dropzoneHint}>
                      PNG, JPG up to 5 MB • Instant OCR &amp; explanation
                    </div>
                    <span className={styles.dropzoneCallout}>
                      📂 Drag &amp; Drop Photo
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ═══ BOTTOM CHAT INPUT BAR ═════════════════════════════════ */}
        <form onSubmit={handleSubmit} className={styles.inputArea}>
          <button
            type="button"
            className={styles.inputIconBtn}
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            title="Attach MCQ or medical diagram (📎)"
            aria-label="Attach image"
          >
            <Paperclip size={18} />
          </button>
          <button
            type="button"
            className={`${styles.inputIconBtn} ${isListening ? styles.inputIconBtnActive : ''}`}
            onClick={handleVoiceInput}
            disabled={isLoading}
            title={isListening ? 'Listening...' : 'Voice input (🎙️)'}
            aria-label="Voice input"
          >
            <Mic size={18} />
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageSelect}
            accept="image/*"
            style={{ display: 'none' }}
          />

          <textarea
            className={styles.textArea}
            placeholder="Ask a medical question or attach an MCQ screenshot..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading}
            rows={1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
          />

          <button
            type="submit"
            className={styles.sendBtn}
            disabled={isLoading || (!input.trim() && !selectedImage)}
          >
            <Send size={16} />
            <span className={styles.sendBtnText}>Ask AI</span>
          </button>
        </form>
      </div>
    </div>
  );
}
