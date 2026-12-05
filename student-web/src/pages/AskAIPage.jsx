import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Send, Image as ImageIcon, X, ChevronLeft, BrainCircuit, RotateCcw, Copy, Check } from 'lucide-react';
import Navbar from '../components/Navbar';
import BookmarkButton from '../components/BookmarkButton';
import { useAuth } from '../context/AuthContext';
import { formatAIResponse } from '../utils/formatAIResponse';
import { requestAI } from '../utils/aiClient';
import MedicalBot3D, { BOT_EXPRESSIONS } from '../components/MedicalBot3D';
import styles from './AskAIPage.module.css';

const INITIAL_PAGE_MSG = {
  role: 'assistant',
  content: 'Hello! I am **SAMU AI**. Ask me any medical question or upload an image of an MCQ or diagram for a high-yield clinical explanation.',
};

const QUICK_PROMPTS = [
  'Explain HOCM pathophysiology',
  'Amoxicillin mechanism of action',
  'Frank-Starling law of the heart',
  'Cranial nerves summary',
  'ECG changes in acute STEMI',
  'Metabolic acidosis vs alkalosis',
];

export default function AskAIPage() {
  const { user } = useAuth();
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
  const [selectedImage, setSelectedImage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [botExpr, setBotExpr] = useState('happy');
  const [copiedIdx, setCopiedIdx] = useState(null);
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const hasMountedRef = useRef(false);

  // Sync AI bot expression when replies arrive
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (messages.length > 1 && last?.role === 'assistant' && !isLoading) {
      setBotExpr('speaking');
      const timer = setTimeout(() => setBotExpr('happy'), 2500);
      return () => clearTimeout(timer);
    }
  }, [messages, isLoading]);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  useEffect(() => {
    try {
      const toSave = messages.slice(-25).map(({ role, content, sourcePath, requiresUpgrade }) => ({
        role, content, sourcePath, requiresUpgrade
      }));
      sessionStorage.setItem('samu_ai_page_chat', JSON.stringify(toSave));
    } catch {}
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    scrollToBottom();
  }, [messages, isLoading]);

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert("Image must be smaller than 5MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setSelectedImage({
        file,
        preview: reader.result,
        base64: reader.result.split(',')[1]
      });
    };
    reader.readAsDataURL(file);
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

  const sendMessage = async (overrideText) => {
    const requestText = (overrideText ?? input).trim();
    const requestImage = overrideText ? null : selectedImage?.base64;
    const requestPreview = overrideText ? null : selectedImage?.preview;

    if ((!requestText && !requestImage) || isLoading) return;

    const userMessage = {
      role: 'user',
      content: requestText || 'Analyze this medical image',
      image: requestPreview
    };
    setMessages(prev => [...prev, userMessage]);

    if (!overrideText) {
      setInput('');
      setSelectedImage(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }

    setIsLoading(true);

    try {
      const recentHistory = messages.slice(-6).map(m => ({ role: m.role, content: m.content }));
      const data = await requestAI({
        question: requestText,
        language,
        history: recentHistory,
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

      setMessages(prev => [...prev, {
        role: 'assistant',
        content: replyContent,
        sourcePath: data.path || (data.source ? `Source: ${data.source}` : null)
      }]);
    } catch (error) {
      console.error('AI Error:', error);
      if (error.status === 403) {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: error.message || 'Active subscription required to use SAMU AI Tutor.',
          requiresUpgrade: true
        }]);
      } else if (error.status === 401) {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: 'Your session expired. Please refresh the page or sign in again.'
        }]);
      } else {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: `Sorry, I encountered an error: ${error.message}`
        }]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.headerTopRow}>
            <Link to="/home" className={styles.backBtn}>
              <ChevronLeft size={18} />
              <span>Back</span>
            </Link>
            <div className={styles.headerControls}>
              <div className={styles.langSwitch}>
                {[
                  { key: 'English', label: 'EN' },
                  { key: 'Hinglish', label: 'Hinglish' },
                  { key: 'Malayalam', label: 'മലയാളം' }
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
              <button type="button" className={styles.clearBtn} onClick={handleClearChat} title="Clear conversation">
                <RotateCcw size={15} />
                <span>Clear</span>
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <div
              style={{
                width: 108,
                height: 108,
                borderRadius: 24,
                background: 'rgba(255, 255, 255, 0.12)',
                border: '1.5px solid rgba(103, 232, 249, 0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <MedicalBot3D
                size={98}
                expression={isLoading ? 'thinking' : botExpr}
                onExpressionChange={setBotExpr}
                showShadow={false}
                title="Move pointer for 3D tilt or tap to switch expression"
              />
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <h1 className={styles.headerTitle}>SAMU AI Tutor</h1>
              <p className={styles.headerSub}>Your personal MBBS medical AI assistant — text Q&A & MCQ image solver.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {BOT_EXPRESSIONS.map((expr) => {
                  const active = (isLoading ? 'thinking' : botExpr) === expr;
                  return (
                    <button
                      key={expr}
                      type="button"
                      onClick={() => setBotExpr(expr)}
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'capitalize',
                        padding: '3px 9px',
                        borderRadius: 999,
                        border: active ? '1px solid #67E8F9' : '1px solid rgba(255, 255, 255, 0.22)',
                        background: active ? 'rgba(34, 211, 238, 0.28)' : 'rgba(255, 255, 255, 0.1)',
                        color: active ? '#A5F3FC' : 'rgba(255, 255, 255, 0.85)',
                        cursor: 'pointer',
                      }}
                    >
                      {expr}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className={styles.quickBtns}>
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              className={styles.quickBtn}
              onClick={() => sendMessage(q)}
              disabled={isLoading}
            >
              {q}
            </button>
          ))}
        </div>

        <div className={styles.chatBox}>
          {messages.map((msg, idx) => (
            <div key={idx} className={msg.role === 'user' ? styles.msgUser : styles.msgAI}>
              {msg.image && (
                <img src={msg.image} alt="User upload" style={{ maxWidth: '100%', maxHeight: 260, borderRadius: 10, marginBottom: 8, display: 'block' }} />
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
                    <button type="button" className={styles.copyBtn} onClick={() => handleCopy(idx, msg.content)}>
                      {copiedIdx === idx ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
          
          {isLoading && (
            <div className={styles.msgAI}>
              <div className={styles.typing}>
                <div className={styles.dot} />
                <div className={styles.dot} />
                <div className={styles.dot} />
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {selectedImage && (
          <div style={{ padding: '0 16px 8px', display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <img src={selectedImage.preview} alt="Preview" style={{ height: 60, borderRadius: 8, border: '2px solid #4f46e5' }} />
              <button 
                type="button"
                onClick={removeImage} 
                style={{ position: 'absolute', top: -8, right: -8, background: '#f43f5e', color: '#fff', border: 'none', borderRadius: '50%', width: 24, height: 24, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.inputArea}>
          <button 
            type="button" 
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            title="Upload MCQ or medical diagram"
            style={{ background: 'transparent', border: 'none', color: '#4f46e5', cursor: 'pointer', padding: 8 }}
          >
            <ImageIcon size={22} />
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
            style={{ paddingTop: 8 }}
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
            <Send size={18} />
          </button>
        </form>

      </div>
    </div>
  );
}
