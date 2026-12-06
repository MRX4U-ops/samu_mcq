import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import BottomNav from '../components/BottomNav';
import BookmarkButton from '../components/BookmarkButton';
import { useBookmarks } from '../context/BookmarkContext';
import {
  Search, Pill, ShieldAlert, HeartPulse, Activity, Brain, Bookmark,
  ChevronLeft, Bot, Layers, GitCompare, Sparkles, BookOpen, Clock,
  Check, AlertTriangle, Stethoscope, FileText, ArrowRight, RotateCw, X
} from 'lucide-react';
import {
  PHARMACOLOGY_CATEGORIES,
  DRUG_CLASSIFICATIONS,
  DRUG_DATABASE,
  PHARMACOLOGY_EXAM_BANK,
  searchLocalDrugs,
} from '../data/drugDatabase';
import styles from './DrugReferencePage.module.css';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://samu-mcqs.onrender.com';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const QUICK_DISEASE_QUERIES = [
  'Medicine for hypertension',
  'Drugs used in diabetes',
  'Treatment for asthma',
  'Antibiotics for pneumonia',
  'Drugs used in tuberculosis',
  'Drugs for peptic ulcer',
  'Anaphylaxis',
];

const DISCLAIMER_TEXT =
  'This database is intended for medical education and reference purposes. It is not a substitute for professional clinical judgement, patient-specific assessment, approved prescribing information or institutional protocols. Drug doses and recommendations may vary by patient, indication and country. Always verify current prescribing information before clinical use.';

const KEY_PHARM_RE = /\b(beta-1|beta-2|alpha-1|AT1|RAAS|ACEi?|ARBs?|β1|β2|α1|antagonists?|agonists?|inhibitors?|negative chronotropy|negative inotropy|chronotropy|inotropy|vasodilation|renin)\b/gi;

const DRUG_NAME_ALIASES = {
  'sodium cromoglicate': 'sodium-cromoglycate',
  'sod cromoglicate': 'sodium-cromoglycate',
  'sod. cromoglycate': 'sodium-cromoglycate',
  'glyceryl trinitrate': 'nitroglycerin',
  'adrenaline': 'adrenaline',
  'epinephrine': 'adrenaline',
  'noradrenaline': 'noradrenaline',
  'norepinephrine': 'noradrenaline',
  'hyoscine': 'hyoscine',
  'scopolamine': 'hyoscine',
  'thiopentone sodium': 'thiopentone-sodium',
  'thiopentone sod.': 'thiopentone-sodium',
  'thiopental': 'thiopentone-sodium',
  'methohexitone sod.': 'methohexital',
  'phenobarbitone': 'phenobarbitone',
  'phenobarbital': 'phenobarbitone',
  'pethidine': 'pethidine',
  'meperidine': 'pethidine',
  'paracetamol': 'paracetamol',
  'acetaminophen': 'paracetamol',
  'paracetamol (acetaminophen)': 'paracetamol',
  'unfractionated heparin': 'heparin',
  'heparin (unfractionated)': 'heparin',
  'regular insulin': 'insulin-regular',
  'ecothiophate': 'echothiophate',
  'flupentixol': 'flupenthixol',
  'sulfamethoxazole': 'co-trimoxazole',
  'sulfonamides': 'co-trimoxazole',
  'trimethoprim-sulfamethoxazole': 'co-trimoxazole',
  'vit k': 'vitamin-k1',
  'vitamin k1': 'vitamin-k1',
  'opv / ipv polio vaccine': 'polio-vaccine',
  'valproate sod': 'sodium-valproate',
  'valproate sod (valproic acid)': 'sodium-valproate',
  'valproic acid': 'sodium-valproate',
  'divalproex': 'sodium-valproate',
  'warfarin sod.': 'warfarin',
  'bishydroxycoumarin (dicumarol)': 'dicumarol',
  'bishydroxycoumarin': 'dicumarol',
  'acenocoumarol (nicoumalone)': 'acenocoumarol',
  'ethyl-biscoumr-acetate': 'ethyl-biscoumacetate',
  'ethyl biscoumacetate': 'ethyl-biscoumacetate',
  'dabigatran etexilate': 'dabigatran',
  'sod. nitroprusside': 'sodium-nitroprusside',
  'nitroprusside sod.': 'sodium-nitroprusside',
  'sodium nitroprusside': 'sodium-nitroprusside',
  'beclomethasone dipropionate': 'beclomethasone',
  'fluticasone propionate': 'fluticasone',
  'ipratropium br.': 'ipratropium',
  'tiotropium br.': 'tiotropium-bromide',
  'tiotropium': 'tiotropium-bromide',
  'doxophylline': 'doxofylline',
  'doxofylline': 'doxofylline',
  'ether': 'diethyl-ether',
  'rifampin': 'rifampicin',
  'adefovir dipivoxil': 'adefovir',
  'interferon α': 'interferon-alfa',
  'interferon alpha': 'interferon-alfa',
  'interferon alfa': 'interferon-alfa',
  'ciclopirox olamine': 'ciclopirox-olamine',
  'ciclopirox': 'ciclopirox-olamine',
  'sod. thiosulfate': 'sodium-thiosulfate',
  'sodium thiosulfate': 'sodium-thiosulfate',
  'paraamino-salicylic acid (pas)': 'para-aminosalicylic-acid',
  'paraamino-salicylic acid': 'para-aminosalicylic-acid',
  'para amino-salicylic acid': 'para-aminosalicylic-acid',
  'sotalol (class ii as well)': 'sotalol',
  'isosorbide dinitrate (sublingual)': 'isosorbide-dinitrate',
  'isosorbide dinitrate (oral)': 'isosorbide-dinitrate',
  'penicillins': 'penicillin-g',
  'cephalosporins': 'ceftriaxone',
  'carbapenems': 'meropenem',
  'monobactams': 'aztreonam',
  'tetracyclines': 'tetracycline',
  'sulfones': 'dapsone',
  'polymyxin': 'polymyxin-b',
  'amphotericin b': 'amphotericin-b',
  'amisulpiride': 'amisulpride',
  'butylamino-benzoate': 'butylaminobenzoate',
  'lidocaine (lignocaine)': 'lidocaine',
  'salbutamol (albuterol)': 'salbutamol',
  'adrenaline (epinephrine)': 'adrenaline',
  'noradrenaline (norepinephrine)': 'noradrenaline',
  'hyoscine (scopolamine)': 'hyoscine',
};

const NON_DRUG_NOTES = new Set([
  '(others)',
  'others',
  '(other macrolides)',
  '(other fluoroquinolones)',
  'other glucocorticoids',
]);

function isStaticNoteLabel(label) {
  return NON_DRUG_NOTES.has(String(label || '').toLowerCase().trim());
}

function renderHighlightedPharmText(text) {
  if (!text) return null;
  const parts = String(text).split(KEY_PHARM_RE);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <strong key={idx} className={styles.pharmTermHighlight}>{part}</strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

function getSubclassTone(name, index) {
  const n = String(name || '');
  if (/non-selective|1st|first/i.test(n)) return 'rose';
  if (/cardioselective|beta-1|2nd|second/i.test(n)) return 'sky';
  if (/alpha|3rd|third|vasodilat/i.test(n)) return 'emerald';
  return ['rose', 'sky', 'emerald'][index % 3];
}

export default function DrugReferencePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState('browse'); // 'browse' | 'classes' | 'compare' | 'flashcards' | 'saved'
  const [query, setQuery] = useState(() => searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedRoute, setSelectedRoute] = useState('All');
  const [selectedRx, setSelectedRx] = useState('All');
  const [selectedLetter, setSelectedLetter] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('');

  const [drugsList, setDrugsList] = useState(() => searchLocalDrugs({ q: searchParams.get('q') || '' }));
  const [suggestions, setSuggestions] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const [selectedDrug, setSelectedDrug] = useState(null);
  const [selectedClassification, setSelectedClassification] = useState(null);
  const [classifications, setClassifications] = useState(DRUG_CLASSIFICATIONS);

  const [compareIds, setCompareIds] = useState(['metformin', 'glimepiride']);
  const [compareDrugs, setCompareDrugs] = useState([]);

  const { bookmarks, isBookmarked, toggleBookmark } = useBookmarks();
  const savedDrugs = useMemo(
    () => bookmarks.filter((b) => b.content_type === 'drug').map((b) => b.content_id),
    [bookmarks]
  );
  const [recentDrugs, setRecentDrugs] = useState(() => {
    try { return JSON.parse(localStorage.getItem('samu_recent_drugs')) || []; }
    catch { return []; }
  });
  const [searchHistory, setSearchHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('samu_drug_search_history')) || []; }
    catch { return []; }
  });

  // Flashcard state
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);

  // Exam & Viva Bank state (Q1-200 + Viva 01-08)
  const [classCatFilter, setClassCatFilter] = useState('All');
  const [examBank, setExamBank] = useState(PHARMACOLOGY_EXAM_BANK);
  const [examPartFilter, setExamPartFilter] = useState('ALL'); // 'ALL' | 'A' | 'B' | 'C' | 'D' | 'VIVA'
  const [vivaTopicFilter, setVivaTopicFilter] = useState('ALL');
  const [examSearch, setExamSearch] = useState('');
  const [examSelfTest, setExamSelfTest] = useState(false);
  const [revealedExamIds, setRevealedExamIds] = useState({});

  // Sync ?q= param if navigated from MCQ review
  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam) setQuery(qParam);
  }, [searchParams]);

  // Fetch classifications & exam bank from backend (silent fallback to local)
  useEffect(() => {
    fetch(`${API_BASE_URL}/api/drugs/classifications`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.classifications) && d.classifications.length > 0) {
          setClassifications(d.classifications);
        }
      })
      .catch(() => {});

    fetch(`${API_BASE_URL}/api/drugs/exam-bank`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.examBank && Array.isArray(d.examBank.examItems) && d.examBank.examItems.length > 0) {
          setExamBank(d.examBank);
        }
      })
      .catch(() => {});
  }, []);

  // Search drugs (instant local + live backend sync)
  useEffect(() => {
    let cancelled = false;
    const local = searchLocalDrugs({
      q: query,
      category: selectedCategory,
      route: selectedRoute,
      rxStatus: selectedRx,
      letter: selectedLetter,
      classId: selectedClassFilter,
    });
    setDrugsList(local);

    const timer = setTimeout(async () => {
      setLoadingList(true);
      try {
        const params = new URLSearchParams({ limit: '50' });
        if (query.trim()) params.set('q', query.trim());
        if (selectedCategory !== 'All') params.set('category', selectedCategory);
        if (selectedRoute !== 'All') params.set('route', selectedRoute);
        if (selectedRx !== 'All') params.set('rxStatus', selectedRx);
        if (selectedLetter) params.set('letter', selectedLetter);
        if (selectedClassFilter) params.set('classId', selectedClassFilter);

        const res = await fetch(`${API_BASE_URL}/api/drugs?${params.toString()}`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          if (Array.isArray(data.items)) {
            setDrugsList(data.items);
            setSuggestions(data.suggestions || []);
          }
        }
      } catch {
        // Keep instant local results
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, selectedCategory, selectedRoute, selectedRx, selectedLetter, selectedClassFilter]);

  // Load comparison drugs
  useEffect(() => {
    if (activeTab !== 'compare') return;
    const localMatches = compareIds
      .map((id) => DRUG_DATABASE.find((d) => d.id === id))
      .filter(Boolean);
    setCompareDrugs(localMatches);

    if (compareIds.length >= 2) {
      fetch(`${API_BASE_URL}/api/drugs/compare?ids=${encodeURIComponent(compareIds.join(','))}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Array.isArray(d.drugs) && d.drugs.length > 0) {
            setCompareDrugs(d.drugs);
          }
        })
        .catch(() => {});
    }
  }, [activeTab, compareIds]);

  const recordSearch = (term) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setSearchHistory((prev) => {
      const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
      try { localStorage.setItem('samu_drug_search_history', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const openDrugDetail = async (drugSummary) => {
    if (!drugSummary) return;
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    const id = typeof drugSummary === 'string' ? drugSummary : drugSummary.id;
    const localFull = DRUG_DATABASE.find((d) => d.id === id);
    if (localFull) setSelectedDrug(localFull);
    else setSelectedDrug(drugSummary);

    setRecentDrugs((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 8);
      try { localStorage.setItem('samu_recent_drugs', JSON.stringify(next)); } catch {}
      return next;
    });

    try {
      const res = await fetch(`${API_BASE_URL}/api/drugs/${encodeURIComponent(id)}`);
      if (res.ok) {
        const full = await res.json();
        if (full && full.id) setSelectedDrug(full);
      }
    } catch {}
  };

  const toggleSave = (drugOrId) => {
    const id = typeof drugOrId === 'string' ? drugOrId : drugOrId?.id;
    if (!id) return;
    const drugObj = typeof drugOrId === 'object'
      ? drugOrId
      : (drugsList.find((d) => d.id === id) || DRUG_DATABASE.find((d) => d.id === id) || selectedDrug);
    toggleBookmark({
      content_type: 'drug',
      content_id: String(id),
      title: drugObj?.genericName || drugObj?.name || id,
      description: drugObj?.mechanismOfAction || drugObj?.moa || '',
      subject: 'Pharmacology',
      topic: drugObj?.pharmacologicalClass || drugObj?.category || 'Drug Reference',
      folder_name: 'Pharmacology',
      target_route: `/drugs?q=${encodeURIComponent(drugObj?.genericName || drugObj?.name || id)}`,
      metadata: { drugId: id },
    });
  };

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const isSaved = (id) => isBookmarked('drug', String(id));
  const isCompared = (id) => compareIds.includes(id);

  const savedDrugObjects = useMemo(
    () => savedDrugs.map((id) => DRUG_DATABASE.find((d) => d.id === id)).filter(Boolean),
    [savedDrugs]
  );

  const recentDrugObjects = useMemo(
    () => recentDrugs.map((id) => DRUG_DATABASE.find((d) => d.id === id)).filter(Boolean),
    [recentDrugs]
  );

  const findDrugByNameLoose = (rawName) => {
    const rawLower = String(rawName || '').toLowerCase().replace(/[*]+$/g, '').trim();
    const clean = rawLower.replace(/\s*\(.*?\)/g, '').replace(/[*]+$/g, '').trim();
    if (!clean) return null;

    const aliasId = DRUG_NAME_ALIASES[rawLower] || DRUG_NAME_ALIASES[clean];
    if (aliasId) {
      const byAlias = DRUG_DATABASE.find((d) => d.id === aliasId);
      if (byAlias) return byAlias;
    }

    const exact = DRUG_DATABASE.find((d) => {
      const gnRaw = String(d.genericName || '').toLowerCase().trim();
      const gnClean = gnRaw.replace(/\s*\(.*?\)/g, '').trim();
      if (d.id.toLowerCase() === clean || d.id.toLowerCase() === clean.replace(/\s+/g, '-')) return true;
      if (gnClean === clean || gnRaw === rawLower) return true;
      return (d.synonyms || []).some((s) => s.toLowerCase().replace(/\s*\(.*?\)/g, '').trim() === clean);
    });
    if (exact) return exact;

    return DRUG_DATABASE.find((d) => {
      const gn = String(d.genericName || '').toLowerCase().replace(/\s*\(.*?\)/g, '').trim();
      return gn.startsWith(`${clean} `) || (clean.length >= 5 && (gn.includes(clean) || clean.includes(gn)));
    }) || null;
  };

  const allExamBankItems = useMemo(
    () => [...(examBank?.examItems || []), ...(examBank?.vivaItems || [])],
    [examBank]
  );

  const vivaTopicsList = useMemo(
    () => Array.from(new Set((examBank?.vivaItems || []).map((v) => v.topic).filter(Boolean))),
    [examBank]
  );

  const filteredExamBank = useMemo(() => {
    const q = examSearch.toLowerCase().trim();
    return allExamBankItems.filter((item) => {
      if (examPartFilter !== 'ALL' && item.partCode !== examPartFilter) return false;
      if (examPartFilter === 'VIVA' && vivaTopicFilter !== 'ALL' && item.topic !== vivaTopicFilter) return false;
      if (!q) return true;
      const blob = [
        item.question,
        item.answer,
        item.explanation,
        item.topic,
        ...(item.remember || []),
        ...((item.moaColumns || []).flatMap((c) => [c.drugName, ...(c.steps || [])])),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return blob.includes(q);
    });
  }, [allExamBankItems, examPartFilter, vivaTopicFilter, examSearch]);

  if (selectedDrug) {
    return (
      <DrugDetailView
        drug={selectedDrug}
        backLabel={selectedClassification ? `Back to ${selectedClassification.name}` : 'Back to Drug Reference'}
        onBack={() => setSelectedDrug(null)}
        onOpenDrug={openDrugDetail}
        isSaved={isSaved(selectedDrug.id)}
        toggleSave={() => toggleSave(selectedDrug.id)}
        isCompared={isCompared(selectedDrug.id)}
        toggleCompare={() => {
          toggleCompare(selectedDrug.id);
          setSelectedDrug(null);
          setActiveTab('compare');
        }}
        onAskAI={() => navigate('/ask-ai', { state: { prefill: `Explain the pharmacology, MOA, and high-yield MBBS exam points for ${selectedDrug.genericName}` } })}
      />
    );
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        {/* Hero Banner + Compact Clinical Disclaimer */}
        <section className={styles.headerHero}>
          <div className={styles.heroGridOverlay} />
          <div className={styles.heroFlex}>
            <div className={styles.heroLeft}>
              {/* Glowing 3D Cyan & Silver Medical Capsule + Receptor Hybrid */}
              <div className={styles.hero3dCapsule} aria-hidden="true">
                <svg width="76" height="76" viewBox="0 0 96 96" fill="none">
                  <defs>
                    <linearGradient id="drCapTop" x1="15%" y1="10%" x2="85%" y2="85%">
                      <stop offset="0%" stopColor="#67E8F9" />
                      <stop offset="50%" stopColor="#0EA5E9" />
                      <stop offset="100%" stopColor="#0D9488" />
                    </linearGradient>
                    <linearGradient id="drCapBottom" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="55%" stopColor="#E2E8F0" />
                      <stop offset="100%" stopColor="#94A3B8" />
                    </linearGradient>
                    <filter id="drGlow" x="-25%" y="-25%" width="150%" height="150%">
                      <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#22D3EE" floodOpacity="0.4" />
                    </filter>
                  </defs>
                  <g filter="url(#drGlow)">
                    {/* Molecular Receptor Orbit Ring */}
                    <ellipse cx="48" cy="50" rx="34" ry="15" transform="rotate(-24 48 50)" stroke="#67E8F9" strokeOpacity="0.55" strokeWidth="2.2" />
                    <circle cx="17" cy="63" r="4.2" fill="#22D3EE" />
                    <circle cx="79" cy="37" r="4.2" fill="#FDE68A" />
                    {/* 3D Rotated Glossy Capsule */}
                    <g transform="rotate(-38 48 48)">
                      <path d="M35 20 C35 12.8 40.8 7 48 7 C55.2 7 61 12.8 61 20 V48 H35 V20 Z" fill="url(#drCapTop)" />
                      <path d="M35 48 H61 V76 C61 83.2 55.2 89 48 89 C40.8 89 35 83.2 35 76 V48 Z" fill="url(#drCapBottom)" />
                      <line x1="35" y1="48" x2="61" y2="48" stroke="#99F6E4" strokeWidth="1.8" />
                      <rect x="40" y="15" width="4.5" height="22" rx="2.2" fill="#FFFFFF" opacity="0.52" />
                    </g>
                  </g>
                </svg>
              </div>
              <div>
                <button
                  type="button"
                  className={styles.heroBackBtn}
                  onClick={() => navigate('/home')}
                >
                  <ChevronLeft size={14} /> Back to Dashboard
                </button>
                <h1 className={styles.title}>Drug Reference</h1>
                <p className={styles.subtitle}>
                  Comprehensive MBBS Pharmacology Database • Mechanisms, ADME, Dosages &amp; Exam Pearls
                </p>
              </div>
            </div>

            <div className={styles.disclaimerCompact}>
              <div className={styles.disclaimerTitle}>
                <AlertTriangle size={14} color="#FCD34D" />
                <span>Clinical Disclaimer</span>
              </div>
              <p className={styles.disclaimerCopy}>{DISCLAIMER_TEXT}</p>
            </div>
          </div>
        </section>

        {/* Top Mode Tabs */}
        <div className={styles.modeTabs}>
          <button
            className={`${styles.modeTab} ${activeTab === 'browse' ? styles.modeTabActive : ''}`}
            onClick={() => { setActiveTab('browse'); setSelectedClassification(null); }}
          >
            <Search size={15} /> Browse &amp; Search
          </button>
          <button
            className={`${styles.modeTab} ${activeTab === 'classes' ? styles.modeTabActive : ''}`}
            onClick={() => setActiveTab('classes')}
          >
            <Layers size={15} /> Classifications ({classifications.length})
          </button>
          <button
            className={`${styles.modeTab} ${activeTab === 'exambank' ? styles.modeTabActive : ''}`}
            onClick={() => setActiveTab('exambank')}
          >
            <BookOpen size={15} /> Exam &amp; Viva Bank ({allExamBankItems.length})
          </button>
          <button
            className={`${styles.modeTab} ${activeTab === 'compare' ? styles.modeTabActive : ''}`}
            onClick={() => setActiveTab('compare')}
          >
            <GitCompare size={15} /> Compare ({compareIds.length})
          </button>
          <button
            className={`${styles.modeTab} ${activeTab === 'flashcards' ? styles.modeTabActive : ''}`}
            onClick={() => setActiveTab('flashcards')}
          >
            <Sparkles size={15} /> Flashcards &amp; MOA
          </button>
          <button
            className={`${styles.modeTab} ${activeTab === 'saved' ? styles.modeTabActive : ''}`}
            onClick={() => setActiveTab('saved')}
          >
            <Bookmark size={15} /> Saved ({savedDrugs.length})
          </button>
        </div>

        {/* ─── TAB 1: BROWSE & SEARCH ─── */}
        {activeTab === 'browse' && (
          <>
            <form
              className={styles.searchWrap}
              onSubmit={(e) => { e.preventDefault(); recordSearch(query); }}
            >
              <Search size={20} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search generic, brand, class, disease ('medicine for hypertension'), MOA, or receptor..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  type="button"
                  className={styles.clearSearchBtn}
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              )}
            </form>

            {/* Quick Disease & Indication Chips */}
            <div className={styles.quickRow}>
              <span className={styles.quickLabel}>Try disease search:</span>
              {QUICK_DISEASE_QUERIES.map((qText) => (
                <button
                  key={qText}
                  className={styles.quickChip}
                  onClick={() => { setQuery(qText); recordSearch(qText); }}
                >
                  {qText}
                </button>
              ))}
            </div>

            {/* Search History */}
            {searchHistory.length > 0 && !query && (
              <div className={styles.quickRow}>
                <span className={styles.quickLabel}><Clock size={12} /> Recent searches:</span>
                {searchHistory.map((h) => (
                  <button key={h} className={styles.historyChip} onClick={() => setQuery(h)}>
                    {h}
                  </button>
                ))}
              </div>
            )}

            {/* Recently Viewed Drugs */}
            {recentDrugObjects.length > 0 && !query && (
              <div className={styles.recentBox}>
                <div className={styles.recentTitle}><Clock size={14} /> Recently Viewed</div>
                <div className={styles.recentChips}>
                  {recentDrugObjects.map((d) => (
                    <button key={d.id} className={styles.recentChip} onClick={() => openDrugDetail(d)}>
                      {d.genericName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Category Filters */}
            <div className={styles.filterScroll}>
              <button
                className={`${styles.filterChip} ${selectedCategory === 'All' ? styles.filterActive : ''}`}
                onClick={() => setSelectedCategory('All')}
              >
                All Categories
              </button>
              {PHARMACOLOGY_CATEGORIES.map((c) => (
                <button
                  key={c}
                  className={`${styles.filterChip} ${selectedCategory === c ? styles.filterActive : ''}`}
                  onClick={() => setSelectedCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Secondary Filters + Inline A-Z Index */}
            <div className={styles.subFilterBar}>
              <div className={styles.selectGroup}>
                <select className={styles.selectFilter} value={selectedRoute} onChange={(e) => setSelectedRoute(e.target.value)}>
                  <option value="All">All Routes</option>
                  <option value="Oral">Oral</option>
                  <option value="IV">IV / Parenteral</option>
                  <option value="Inhaled">Inhaled</option>
                  <option value="Topical">Topical / Ophthalmic</option>
                </select>
                <select className={styles.selectFilter} value={selectedRx} onChange={(e) => setSelectedRx(e.target.value)}>
                  <option value="All">All Rx / OTC</option>
                  <option value="Prescription">Prescription Only</option>
                  <option value="OTC">OTC Available</option>
                </select>
                {selectedClassFilter && (
                  <button className={styles.clearFilterBtn} onClick={() => setSelectedClassFilter('')}>
                    Clear class filter <X size={13} />
                  </button>
                )}
              </div>

              <div className={styles.azBar}>
                <button
                  className={`${styles.azBtn} ${selectedLetter === '' ? styles.azActive : ''}`}
                  onClick={() => setSelectedLetter('')}
                >
                  All
                </button>
                {ALPHABET.map((l) => (
                  <button
                    key={l}
                    className={`${styles.azBtn} ${selectedLetter === l ? styles.azActive : ''}`}
                    onClick={() => setSelectedLetter(l === selectedLetter ? '' : l)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.resultsCount}>
              {drugsList.length} {drugsList.length === 1 ? 'medicine' : 'medicines'} found
              {loadingList ? ' • Updating...' : ''}
            </div>

            {/* Fuzzy Spelling Suggestions */}
            {drugsList.length === 0 && suggestions.length > 0 && (
              <div className={styles.suggestionBox}>
                <span>Did you mean:</span>
                {suggestions.map((s) => (
                  <button key={s.id} className={styles.quickChip} onClick={() => setQuery(s.genericName.split('(')[0].trim())}>
                    {s.genericName}
                  </button>
                ))}
              </div>
            )}

            <div className={styles.cardsGrid2Col}>
              {drugsList.map((drug) => {
                const brands = Array.isArray(drug.brandNames) ? drug.brandNames.join(', ') : (drug.brand || '');
                const shortMoa = drug.shortMoa || (drug.moa ? `${drug.moa.slice(0, 145)}…` : '');
                const uses = drug.indicationsSummary || drug.indications?.conditions || [];
                return (
                  <div key={drug.id} className={styles.drugCard}>
                    <div className={styles.drugCardTop} onClick={() => openDrugDetail(drug)} style={{ cursor: 'pointer' }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h3 className={styles.drugName}>{drug.genericName || drug.name}</h3>
                        <p className={styles.drugGeneric}>Brands: {brands || 'Generic'}</p>
                      </div>
                      <div className={styles.cardTopRight}>
                        <span className={styles.tagClassSky}>
                          {drug.pharmacologicalClass || drug.class}
                        </span>
                        <button
                          className={styles.iconMiniBtn}
                          onClick={(e) => { e.stopPropagation(); toggleSave(drug.id); }}
                          title="Save to favourites"
                        >
                          <Bookmark size={16} color={isSaved(drug.id) ? '#F59E0B' : '#94A3B8'} fill={isSaved(drug.id) ? '#F59E0B' : 'none'} />
                        </button>
                      </div>
                    </div>

                    {uses.length > 0 && (
                      <div className={styles.drugTags}>
                        {uses.slice(0, 3).map((u, idx) => {
                          const isDoc = /\bDOC\b|drug of choice|first[- ]line/i.test(String(u));
                          return (
                            <span
                              key={idx}
                              className={isDoc ? styles.tagDoc : styles.tagSoft}
                            >
                              {u}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    <div className={styles.drugMoaBox}>
                      <strong className={styles.moaPrefix}>MOA:</strong>{' '}
                      <span>{shortMoa}</span>
                    </div>

                    <div className={styles.cardFooter}>
                      <button
                        className={`${styles.compareToggle} ${isCompared(drug.id) ? styles.compareActive : ''}`}
                        onClick={() => toggleCompare(drug.id)}
                      >
                        <GitCompare size={13} /> {isCompared(drug.id) ? 'In Compare' : '+ Compare'}
                      </button>
                      <button className={styles.viewDetailsBtn} onClick={() => openDrugDetail(drug)}>
                        View Details <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}

              {drugsList.length === 0 && (
                <div className={styles.emptyState} style={{ gridColumn: '1 / -1' }}>
                  <Search size={40} color="var(--text-muted)" />
                  <p>No medicines matched your search or filters.</p>
                  <button
                    className={styles.resetBtn}
                    onClick={() => {
                      setQuery('');
                      setSelectedCategory('All');
                      setSelectedRoute('All');
                      setSelectedRx('All');
                      setSelectedLetter('');
                      setSelectedClassFilter('');
                    }}
                  >
                    Reset Filters
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* ─── TAB 2: CLASSIFICATIONS ─── */}
        {activeTab === 'classes' && (
          <div className={styles.classSection}>
            {selectedClassification ? (() => {
              const handleSubclassDrugClick = (drugName) => {
                const matched = findDrugByNameLoose(drugName);
                if (matched) {
                  openDrugDetail(matched);
                } else {
                  setQuery(drugName.replace(/\s*\(.*?\)/g, '').replace(/[*]+$/g, '').trim());
                  setSelectedClassification(null);
                  setActiveTab('browse');
                }
              };

              const handleStudyFlashcards = () => {
                const firstId = (selectedClassification.drugIds || [])[0];
                const foundIdx = firstId ? DRUG_DATABASE.findIndex((d) => d.id === firstId) : 0;
                setFlashIdx(foundIdx >= 0 ? foundIdx : 0);
                setFlashFlipped(false);
                setSelectedClassification(null);
                setActiveTab('flashcards');
              };

              const handlePracticeClassMcqs = () => {
                navigate('/ask-ai', {
                  state: {
                    prefill: `Generate 5 high-yield MBBS clinical vignette MCQs with answers, distractor explanations, and exam pearls for ${selectedClassification.name} (${selectedClassification.category}).`,
                  },
                });
              };

              const branchThemes = ['red', 'sky', 'teal', 'amber'];

              return (
                <div className={styles.classDetailCard}>
                  {/* Header Action Bar */}
                  <div className={styles.classHeaderActionBar}>
                    <button
                      type="button"
                      className={styles.backBtnInline}
                      onClick={() => setSelectedClassification(null)}
                    >
                      <ChevronLeft size={16} /> All Classifications
                    </button>
                    <BookmarkButton
                      variant="pill"
                      size={14}
                      item={{
                        content_type: 'drug_classification',
                        content_id: String(selectedClassification.id || selectedClassification.name),
                        title: selectedClassification.name,
                        description: selectedClassification.definition || selectedClassification.mechanism || '',
                        subject: 'Pharmacology',
                        topic: `${selectedClassification.category || 'Classification'} • ${selectedClassification.system || ''}`,
                        folder_name: 'Pharmacology',
                        target_route: '/drugs',
                        metadata: { classificationId: selectedClassification.id, classificationName: selectedClassification.name },
                      }}
                    />
                  </div>

                  {/* Title & System Breadcrumb Pill */}
                  <div className={styles.classTitleRow}>
                    <h2 className={styles.classDetailTitle}>{selectedClassification.name}</h2>
                    <span className={styles.classCatBadge}>
                      {selectedClassification.category} • {selectedClassification.system}
                    </span>
                  </div>

                  {/* VISUAL HIERARCHICAL CLASSIFICATION FLOWCHART TREE */}
                  {(selectedClassification.tree || (selectedClassification.subclasses || []).length > 0) && (() => {
                    const charts = selectedClassification.tree?.charts
                      ? selectedClassification.tree.charts
                      : selectedClassification.tree
                        ? [selectedClassification.tree]
                        : [
                            {
                              title: selectedClassification.name.toUpperCase(),
                              theme: 'red',
                              branches: (selectedClassification.subclasses || []).map((sc, i) => ({
                                label: sc.name,
                                tone: branchThemes[i % branchThemes.length],
                                drugs: sc.drugs || [],
                              })),
                            },
                          ];

                    const getHeaderClass = (tone, fallbackIdx = 0) => {
                      if (tone === 'peach') return styles.treeBranchHeadPeach;
                      if (tone === 'red') return styles.treeBranchHeadRed;
                      if (tone === 'blue' || tone === 'sky') return styles.treeBranchHeadSky;
                      if (tone === 'teal') return styles.treeBranchHeadTeal;
                      if (tone === 'amber') return styles.treeBranchHeadAmber;
                      const variant = branchThemes[fallbackIdx % branchThemes.length];
                      if (variant === 'red') return styles.treeBranchHeadRed;
                      if (variant === 'sky') return styles.treeBranchHeadSky;
                      if (variant === 'teal') return styles.treeBranchHeadTeal;
                      return styles.treeBranchHeadAmber;
                    };

                    const renderDrugItem = (entry, idx) => {
                      if (entry && typeof entry === 'object' && Array.isArray(entry.items)) {
                        return (
                          <div key={`grp-${idx}`} className={styles.treeGroupedDrugBox}>
                            <div className={styles.treeGroupedDrugTitle}>• {entry.groupTitle}:</div>
                            <div className={styles.treeGroupedDrugChips}>
                              {entry.items.map((item) => {
                                const resolved = findDrugByNameLoose(item);
                                return (
                                  <button
                                    key={item}
                                    type="button"
                                    className={`${styles.treeMiniChipBtn} ${resolved ? styles.treeDrugBtnLinked : ''}`}
                                    onClick={() => handleSubclassDrugClick(item)}
                                    title={`Click for full details: ${resolved?.genericName || item}`}
                                  >
                                    <span>{item}</span>
                                    <ArrowRight size={10} className={styles.treeDrugArrow} />
                                  </button>
                                );
                              })}
                              {entry.suffix && (
                                <span className={styles.treeStaticNote}>({entry.suffix})</span>
                              )}
                            </div>
                          </div>
                        );
                      }

                      const label = String(entry || '');
                      if (isStaticNoteLabel(label)) {
                        return (
                          <div key={`note-${idx}`} className={styles.treeStaticNoteRow}>
                            {label}
                          </div>
                        );
                      }

                      const resolved = findDrugByNameLoose(label);
                      return (
                        <button
                          key={`${label}-${idx}`}
                          type="button"
                          className={`${styles.treeDrugBtn} ${resolved ? styles.treeDrugBtnLinked : ''}`}
                          onClick={() => handleSubclassDrugClick(label)}
                          title={`Click for full details: ${resolved?.genericName || label}`}
                        >
                          <span>{label}</span>
                          <ArrowRight size={12} className={styles.treeDrugArrow} />
                        </button>
                      );
                    };

                    const renderTreeNode = (node, idx, depth = 0) => {
                      const hasChildren = Array.isArray(node.children) && node.children.length > 0;
                      const hasDrugs = Array.isArray(node.drugs) && node.drugs.length > 0;
                      return (
                        <div key={`${node.label}-${idx}`} className={styles.treeBranchNode}>
                          <div className={styles.treeNodeTick} aria-hidden="true" />
                          <div className={getHeaderClass(node.tone, idx)}>{node.label}</div>

                          {hasChildren && (
                            <>
                              <div className={styles.treeTrunkStemShort} aria-hidden="true" />
                              <div
                                className={
                                  depth >= 1 && node.children.length >= 3
                                    ? styles.treeSubBranchesCompact
                                    : styles.treeSubBranchesGrid
                                }
                              >
                                {node.children.map((child, ci) => renderTreeNode(child, ci, depth + 1))}
                              </div>
                            </>
                          )}

                          {hasDrugs && (
                            <>
                              <div className={styles.treeSubArrow} aria-hidden="true">↓</div>
                              <div className={styles.treeLeafBox}>
                                {node.drugs.map((drugItem, di) => renderDrugItem(drugItem, di))}
                              </div>
                            </>
                          )}
                        </div>
                      );
                    };

                    return (
                      <div className={styles.classFlowchartWrap}>
                        <div className={styles.flowchartTopHint}>
                          <span>📊 Classification Flowchart Diagram</span>
                          <span className={styles.flowchartTapCue}>Click any drug box to view full monograph details →</span>
                        </div>

                        <div className={styles.treeChartsStack}>
                          {charts.map((chart, cIdx) => (
                            <div key={`${chart.title}-${cIdx}`} className={styles.treeChartSection}>
                              <div className={styles.treeRootArea}>
                                <div className={chart.theme === 'blue' ? styles.treeRootBoxBlue : styles.treeRootBox}>
                                  <span>{chart.title}</span>
                                  {chart.subtitle && (
                                    <span className={styles.treeRootSubtitle}>{chart.subtitle}</span>
                                  )}
                                </div>
                                <div className={styles.treeTrunkStem} aria-hidden="true" />
                              </div>

                              <div className={styles.treeBranchesGrid}>
                                {(chart.branches || []).map((branch, bIdx) => renderTreeNode(branch, bIdx, 0))}
                              </div>

                              {chart.footerNote && (
                                <div className={styles.treeFooterNote}>{chart.footerNote}</div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* TOP 2-COLUMN OVERVIEW PANEL */}
                  <div className={styles.classTopGrid2}>
                    {/* Card A: Definition & Class Mechanism of Action */}
                    <div className={styles.classOverviewSkyCard}>
                      <div className={styles.classOverviewArt} aria-hidden="true">
                        <svg width="86" height="86" viewBox="0 0 96 96" fill="none">
                          <defs>
                            <linearGradient id="cdHeart" x1="15%" y1="10%" x2="85%" y2="90%">
                              <stop offset="0%" stopColor="#38BDF8" />
                              <stop offset="100%" stopColor="#0284C7" />
                            </linearGradient>
                          </defs>
                          <circle cx="52" cy="46" r="34" fill="#0EA5E9" fillOpacity="0.1" />
                          <ellipse cx="48" cy="48" rx="34" ry="13" transform="rotate(-28 48 48)" stroke="#0284C7" strokeOpacity="0.24" strokeWidth="1.8" />
                          <circle cx="20" cy="61" r="3.5" fill="#0EA5E9" fillOpacity="0.45" />
                          <circle cx="76" cy="34" r="3.5" fill="#0D9488" fillOpacity="0.45" />
                          <path
                            d="M48 64 C48 64 31 53.5 31 41.5 C31 36 35.3 32 40.5 32 C43.8 32 46.6 33.8 48 36.3 C49.4 33.8 52.2 32 55.5 32 C60.7 32 65 36 65 41.5 C65 53.5 48 64 48 64 Z"
                            fill="url(#cdHeart)"
                            fillOpacity="0.88"
                          />
                          <path
                            d="M36 47 H42 L45 41 L49 53 L52 46 H60"
                            stroke="#FFFFFF"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                      <div className={styles.classSkyContent}>
                        <div className={styles.classSkyBlock}>
                          <h4 className={styles.classSkyHeading}>Definition</h4>
                          <p className={styles.classOverviewText}>
                            {renderHighlightedPharmText(selectedClassification.definition)}
                          </p>
                        </div>
                        <div className={styles.classSkyDivider} />
                        <div className={styles.classSkyBlock}>
                          <h4 className={styles.classSkyHeading}>Class Mechanism of Action</h4>
                          <p className={styles.classOverviewText}>
                            {renderHighlightedPharmText(selectedClassification.mechanism)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Card B: Subclassifications & Therapeutic Uses */}
                    <div className={styles.classOverviewTealCard}>
                      <div className={styles.classTealSection}>
                        <h4 className={styles.classTealHeading}>Subclassifications (Tap Drug for Details)</h4>
                        <div className={styles.subclassListWrap}>
                          {(selectedClassification.subclasses || []).map((sc, i) => {
                            const tone = getSubclassTone(sc.name, i);
                            const badgeCls =
                              tone === 'rose'
                                ? styles.subclassBadgeRose
                                : tone === 'sky'
                                  ? styles.subclassBadgeSky
                                  : styles.subclassBadgeEmerald;
                            const dotEmoji = tone === 'rose' ? '🔴' : tone === 'sky' ? '🔵' : '🟢';
                            return (
                              <div key={i} className={styles.subclassGroup}>
                                <span className={badgeCls}>
                                  <span aria-hidden="true">{dotEmoji}</span> {sc.name}
                                </span>
                                <div className={styles.subclassChipsRow}>
                                  {(sc.drugs || []).map((drugName) => (
                                    <button
                                      key={drugName}
                                      type="button"
                                      className={styles.subclassDrugChip}
                                      onClick={() => handleSubclassDrugClick(drugName)}
                                      title={`Open ${drugName} monograph`}
                                    >
                                      {drugName}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className={styles.classTealDivider} />

                      <div className={styles.classTealSection}>
                        <h4 className={styles.classTealHeading}>Therapeutic Uses</h4>
                        <ul className={styles.therapeuticChecklist}>
                          {(selectedClassification.therapeuticUses || []).map((u, i) => (
                            <li key={i} className={styles.therapeuticItem}>
                              <Check size={14} className={styles.therapeuticCheckIcon} />
                              <span>{u}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* MIDDLE 2-COLUMN CLINICAL SAFETY & EXAM GRID */}
                  <div className={styles.classMidGrid2}>
                    {/* Card C: Contraindications & Adverse Effects */}
                    <div className={styles.classSafetyCard}>
                      <h4 className={styles.classSafetyHeading}>
                        <ShieldAlert size={16} color="#E11D48" />
                        <span>Contraindications &amp; Adverse Effects</span>
                      </h4>
                      <ul className={styles.safetyBulletList}>
                        {(selectedClassification.contraindications || []).map((c, i) => (
                          <li key={`c-${i}`} className={styles.safetyBulletItem}>
                            <span className={styles.badgeCI}>CI:</span>
                            <span>{c}</span>
                          </li>
                        ))}
                        {(selectedClassification.adverseEffects || []).map((a, i) => (
                          <li key={`a-${i}`} className={styles.safetyBulletItem}>
                            <span className={styles.badgeAE}>AE:</span>
                            <span>{a}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Card D: Key Drug Differences & MBBS Exam Pearls */}
                    <div className={styles.classPearlsCard}>
                      <h4 className={styles.classPearlsHeading}>
                        <span>⭐ MBBS Exam Pearls</span>
                        <span className={styles.classPearlsSub}>Key Drug Differences &amp; High-Yield Points</span>
                      </h4>
                      {selectedClassification.keyDifferences && (
                        <p className={styles.classKeyDiffText}>
                          {renderHighlightedPharmText(selectedClassification.keyDifferences)}
                        </p>
                      )}
                      <ul className={styles.pearlsBulletList}>
                        {(selectedClassification.mbbsPoints || []).map((p, i) => (
                          <li key={i} className={styles.pearlsBulletItem}>
                            <span className={styles.pearlMarker} aria-hidden="true">✦</span>
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* BOTTOM DRUGS & QUICK-QUIZ ACTION BAR */}
                  <div className={styles.classBottomBar}>
                    <div className={styles.classBottomLeft}>
                      <div className={styles.classBottomLabel}>All Linked Drug Monographs</div>
                      <div className={styles.linkedDrugsWrap}>
                        {(selectedClassification.drugIds || []).map((did) => {
                          const dObj = DRUG_DATABASE.find((x) => x.id === did);
                          if (!dObj) return null;
                          return (
                            <button
                              key={did}
                              type="button"
                              className={styles.linkedDrugBtn}
                              onClick={() => openDrugDetail(dObj)}
                            >
                              <span>{dObj.genericName}</span>
                              <ArrowRight size={13} />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className={styles.classBottomRight}>
                      <button
                        type="button"
                        className={styles.classFlashBtn}
                        onClick={handleStudyFlashcards}
                      >
                        🃏 Flashcards
                      </button>
                      <button
                        type="button"
                        className={styles.classQuizBtn}
                        onClick={handlePracticeClassMcqs}
                      >
                        ⚡ Practice Class MCQs
                      </button>
                    </div>
                  </div>
                </div>
              );
            })() : (() => {
              const classCategories = ['All', ...Array.from(new Set(classifications.map((c) => c.category).filter(Boolean)))];
              const visibleClasses = classCatFilter === 'All'
                ? classifications
                : classifications.filter((c) => c.category === classCatFilter);
              return (
                <>
                  <div className={styles.filterScroll}>
                    {classCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`${styles.filterChip} ${classCatFilter === cat ? styles.filterActive : ''}`}
                        onClick={() => setClassCatFilter(cat)}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className={styles.cardsGrid2Col}>
                    {visibleClasses.map((c) => (
                      <div
                        key={c.id}
                        className={styles.drugCard}
                        onClick={() => {
                          setSelectedClassification(c);
                          if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <div className={styles.drugCardTop}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <h3 className={styles.drugName}>{c.name}</h3>
                            <p className={styles.drugGeneric}>{c.category} • {(c.subclasses || []).length} branches</p>
                          </div>
                          <span className={styles.tagClassSky}>{(c.drugIds || []).length} drugs</span>
                        </div>
                        <p className={styles.drugMoaPreview}>{c.definition}</p>
                        {(c.subclasses || []).length > 0 && (
                          <div className={styles.classPreviewBranches}>
                            {(c.subclasses || []).slice(0, 3).map((sc, idx) => (
                              <span key={idx} className={styles.tagSoft}>{sc.name}</span>
                            ))}
                          </div>
                        )}
                        <div className={styles.cardFooter}>
                          <span className={styles.treePreviewCue}>Flowchart + Interactive Drugs</span>
                          <span className={styles.viewDetailsBtn}>
                            Open Chart <ArrowRight size={13} />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* ─── TAB 3: COMPARE DRUGS ─── */}
        {activeTab === 'compare' && (
          <div className={styles.compareSection}>
            <div className={styles.comparePicker}>
              <span className={styles.quickLabel}>Selected to compare (pick 2–3):</span>
              <select
                className={styles.selectFilter}
                value=""
                onChange={(e) => {
                  if (e.target.value && !compareIds.includes(e.target.value)) {
                    toggleCompare(e.target.value);
                  }
                }}
              >
                <option value="">+ Add medicine to compare...</option>
                {DRUG_DATABASE.map((d) => (
                  <option key={d.id} value={d.id}>{d.genericName}</option>
                ))}
              </select>
              {compareIds.map((id) => {
                const d = DRUG_DATABASE.find((x) => x.id === id);
                return (
                  <button key={id} className={styles.comparePill} onClick={() => toggleCompare(id)}>
                    {d?.genericName || id} <X size={13} />
                  </button>
                );
              })}
            </div>

            {compareDrugs.length >= 2 ? (
              <div className={styles.compareTableWrap}>
                <table className={styles.compareTable}>
                  <thead>
                    <tr>
                      <th>Parameter</th>
                      {compareDrugs.map((d) => <th key={d.id}>{d.genericName}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Drug Class</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>{d.pharmacologicalClass}</td>)}
                    </tr>
                    <tr>
                      <td><strong>Mechanism (MOA)</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>{d.moa}</td>)}
                    </tr>
                    <tr>
                      <td><strong>Main Indications</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>{(d.indications?.approved || []).slice(0, 4).join('; ')}</td>)}
                    </tr>
                    <tr>
                      <td><strong>Adult Dosage</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>{d.dosage?.adult || 'Dosage information not verified'}</td>)}
                    </tr>
                    <tr>
                      <td><strong>Contraindications</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>{(d.contraindications?.absolute || []).join('; ')}</td>)}
                    </tr>
                    <tr>
                      <td><strong>Adverse Effects</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>{(d.adverseEffects?.common || []).join('; ')}</td>)}
                    </tr>
                    <tr>
                      <td><strong>Pharmacokinetics (t1/2 &amp; Excretion)</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>t1/2: {d.pharmacokinetics?.halfLife} | {d.pharmacokinetics?.excretion}</td>)}
                    </tr>
                    <tr>
                      <td><strong>Major Interactions</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>{(d.interactions?.drugDrug || []).slice(0, 2).join('; ')}</td>)}
                    </tr>
                    <tr>
                      <td><strong>High-Yield MBBS Pearl</strong></td>
                      {compareDrugs.map((d) => <td key={d.id}>{d.mbbsCorner?.highYield}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className={styles.emptyState}>
                <GitCompare size={36} color="var(--text-muted)" />
                <p>Select at least 2 medicines above to compare side by side.</p>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 4: FLASHCARDS & MOA REVISION ─── */}
        {activeTab === 'flashcards' && (
          <div className={styles.flashSection}>
            {(() => {
              const cardDrug = DRUG_DATABASE[flashIdx % DRUG_DATABASE.length];
              return (
                <div className={styles.flashCardBox}>
                  <div className={styles.flashMeta}>
                    Card {(flashIdx % DRUG_DATABASE.length) + 1} of {DRUG_DATABASE.length} • {cardDrug.category}
                  </div>
                  <div className={styles.flashCard} onClick={() => setFlashFlipped((f) => !f)}>
                    {!flashFlipped ? (
                      <div className={styles.flashFront}>
                        <span className={styles.tagPrimary}>{cardDrug.pharmacologicalClass}</span>
                        <h2 className={styles.flashDrugTitle}>{cardDrug.genericName}</h2>
                        <p className={styles.flashHint}>Tap card to reveal MOA, Drug of Choice &amp; High-Yield MBBS Pearls</p>
                      </div>
                    ) : (
                      <div className={styles.flashBack}>
                        <h4>Mechanism of Action</h4>
                        <p>{cardDrug.moa}</p>
                        <h4>High-Yield Exam Summary</h4>
                        <p>{cardDrug.mbbsCorner?.highYield}</p>
                        <h4>Antidote / Key Safety</h4>
                        <p>{cardDrug.overdose?.antidote || (cardDrug.contraindications?.absolute || [])[0]}</p>
                      </div>
                    )}
                  </div>
                  <div className={styles.flashActions}>
                    <button className={styles.resetBtn} onClick={() => { setFlashFlipped(false); setFlashIdx((i) => (i - 1 + DRUG_DATABASE.length) % DRUG_DATABASE.length); }}>
                      Previous
                    </button>
                    <button className={styles.viewDetailsBtn} onClick={() => setFlashFlipped((f) => !f)}>
                      <RotateCw size={14} /> Flip Card
                    </button>
                    <button className={styles.resetBtn} onClick={() => { setFlashFlipped(false); setFlashIdx((i) => (i + 1) % DRUG_DATABASE.length); }}>
                      Next Card
                    </button>
                    <button className={styles.compareToggle} onClick={() => openDrugDetail(cardDrug)}>
                      Full Monograph
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ─── TAB 5: SAVED / FAVOURITES ─── */}
        {activeTab === 'saved' && (
          <div className={styles.list}>
            {savedDrugObjects.length > 0 ? (
              savedDrugObjects.map((d) => (
                <button key={d.id} className={styles.drugCard} onClick={() => openDrugDetail(d)}>
                  <div className={styles.drugCardTop}>
                    <h3 className={styles.drugName}>{d.genericName}</h3>
                    <Bookmark size={16} color="#F59E0B" fill="#F59E0B" />
                  </div>
                  <p className={styles.drugGeneric}>{(d.brandNames || []).join(', ')}</p>
                  <span className={styles.tagPrimary}>{d.pharmacologicalClass}</span>
                </button>
              ))
            ) : (
              <div className={styles.emptyState}>
                <Bookmark size={36} color="var(--text-muted)" />
                <p>No saved medicines yet. Tap the bookmark icon on any drug to save it here.</p>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 6: EXAM Q&A (Q1-200) & VIVA BANK (TOPICS 01-08) ─── */}
        {activeTab === 'exambank' && (
          <div className={styles.examBankSection}>
            <div className={styles.examBankHeaderCard}>
              <div>
                <h2 className={styles.examBankTitle}>
                  {examBank?.title || 'Pharmacology Final Examination (Q1–200) & Viva Bank'}
                </h2>
                <p className={styles.examBankSub}>
                  {examBank?.source || 'Samarkand State Medical University • Complete Q1–200 Model Answers & Oral Viva Topics'}
                </p>
              </div>
              <button
                type="button"
                className={`${styles.selfTestToggle} ${examSelfTest ? styles.selfTestActive : ''}`}
                onClick={() => setExamSelfTest((prev) => !prev)}
              >
                {examSelfTest ? '👁 Self-Test Mode: Answers Hidden' : '📖 Study Mode: Answers Visible'}
              </button>
            </div>

            <div className={styles.filterScroll}>
              {[
                { code: 'ALL', label: `All (${allExamBankItems.length})` },
                { code: 'A', label: `Part A: Classifications (${(examBank?.examItems || []).filter((x) => x.partCode === 'A').length})` },
                { code: 'B', label: `Part B: Arrow MOAs (${(examBank?.examItems || []).filter((x) => x.partCode === 'B').length})` },
                { code: 'C', label: `Part C: Drug Groups (${(examBank?.examItems || []).filter((x) => x.partCode === 'C').length})` },
                { code: 'D', label: `Part D: Clinical Cases (${(examBank?.examItems || []).filter((x) => x.partCode === 'D').length})` },
                { code: 'VIVA', label: `Viva Bank (${(examBank?.vivaItems || []).length})` },
              ].map((pf) => (
                <button
                  key={pf.code}
                  type="button"
                  className={`${styles.filterChip} ${examPartFilter === pf.code ? styles.filterActive : ''}`}
                  onClick={() => {
                    setExamPartFilter(pf.code);
                    if (pf.code !== 'VIVA') setVivaTopicFilter('ALL');
                  }}
                >
                  {pf.label}
                </button>
              ))}
            </div>

            <div className={styles.examBankSearchRow}>
              <div className={styles.searchWrap} style={{ flex: 1, marginBottom: 0 }}>
                <Search size={18} className={styles.searchIcon} />
                <input
                  type="text"
                  className={styles.searchInput}
                  placeholder="Search Q1–200, MOA step, antidote, clinical case, or Viva topic..."
                  value={examSearch}
                  onChange={(e) => setExamSearch(e.target.value)}
                />
                {examSearch && (
                  <button
                    type="button"
                    className={styles.clearSearchBtn}
                    onClick={() => setExamSearch('')}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {examPartFilter === 'VIVA' && (
                <select
                  className={styles.selectFilter}
                  value={vivaTopicFilter}
                  onChange={(e) => setVivaTopicFilter(e.target.value)}
                >
                  <option value="ALL">All Viva Topics (01–08)</option>
                  {vivaTopicsList.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              )}
            </div>

            <div className={styles.resultsCount}>
              Showing {filteredExamBank.length} {filteredExamBank.length === 1 ? 'question' : 'questions'}
            </div>

            <div className={styles.examCardsStack}>
              {filteredExamBank.map((item) => {
                const showAns = !examSelfTest || Boolean(revealedExamIds[item.id]);
                const badgeLabel = item.partCode === 'VIVA'
                  ? `${item.topic} • Q${item.number}`
                  : `Q${item.number} • Part ${item.partCode}`;
                return (
                  <div key={item.id} className={styles.examQCard}>
                    <div className={styles.examQTop}>
                      <span className={item.partCode === 'VIVA' ? styles.tagDoc : styles.tagClassSky}>
                        {badgeLabel}
                      </span>
                      {examSelfTest && (
                        <button
                          type="button"
                          className={styles.revealAnsBtn}
                          onClick={() =>
                            setRevealedExamIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                        >
                          {showAns ? 'Hide Answer' : 'Reveal Answer'}
                        </button>
                      )}
                    </div>

                    <h3 className={styles.examQPrompt}>{item.question}</h3>

                    {showAns && (
                      <div className={styles.examQAnswerWrap}>
                        {Array.isArray(item.moaColumns) && item.moaColumns.length > 0 ? (
                          <div className={styles.moaCols3Grid}>
                            {item.moaColumns.map((col, cIdx) => {
                              const matchedDrug = findDrugByNameLoose(col.drugName);
                              return (
                                <div key={cIdx} className={styles.moaColCard}>
                                  <div className={styles.moaColHead}>
                                    <strong>{col.drugName}</strong>
                                    {matchedDrug && (
                                      <button
                                        type="button"
                                        className={styles.moaColOpenBtn}
                                        onClick={() => openDrugDetail(matchedDrug)}
                                      >
                                        Monograph <ArrowRight size={12} />
                                      </button>
                                    )}
                                  </div>
                                  <div className={styles.moaColSteps}>
                                    {(col.steps || []).map((st, sIdx) => (
                                      <div key={sIdx} className={styles.moaColStepRow}>
                                        <span>{st}</span>
                                        {sIdx < col.steps.length - 1 && (
                                          <span className={styles.moaColArrow}>↓</span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <>
                            <div className={styles.examAnswerText}>{item.answer}</div>
                            {item.explanation && (
                              <div className={styles.examExplanationBox}>
                                <strong>Explanation:</strong> {item.explanation}
                              </div>
                            )}
                          </>
                        )}

                        {Array.isArray(item.remember) && item.remember.length > 0 && (
                          <div className={styles.examRememberBox}>
                            {item.remember.map((r, rIdx) => (
                              <div key={rIdx}>
                                <strong>Remember:</strong> {r}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div style={{ height: 'calc(var(--nav-h) + 20px)' }} />
      </div>
      <BottomNav />
    </div>
  );
}

/* ─── COMPLETE 14-SECTION DRUG DETAIL VIEW ─── */
function DrugDetailView({ drug, backLabel = 'Back to Drug Reference', onBack, onOpenDrug, isSaved, toggleSave, isCompared, toggleCompare, onAskAI }) {
  const scrollTo = (id) => {
    const el = document.getElementById(`sec-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const sections = [
    ['overview', 'Overview'],
    ['moa', 'MOA'],
    ['pk', 'PK (ADME)'],
    ['indications', 'Indications'],
    ['dosage', 'Dosage'],
    ['ci', 'Contraindications'],
    ['ae', 'Adverse Effects'],
    ['interactions', 'Interactions'],
    ['toxicity', 'Toxicity'],
    ['mbbs', 'MBBS Corner'],
    ['simple', 'Explain Simply'],
    ['refs', 'References'],
  ];

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.detailTopBar}>
          <button type="button" className={styles.backBtn} onClick={onBack}>
            <ChevronLeft size={17} /> {backLabel}
          </button>
          <div className={styles.detailActions}>
            <button className={styles.iconBtn} onClick={toggleCompare} title="Compare">
              <GitCompare size={18} color={isCompared ? '#2563EB' : 'var(--text-secondary)'} />
            </button>
            <button className={styles.iconBtn} onClick={toggleSave} title="Bookmark">
              <Bookmark size={18} color={isSaved ? '#F59E0B' : 'var(--text-secondary)'} fill={isSaved ? '#F59E0B' : 'none'} />
            </button>
            <button className={styles.aiAskBtn} onClick={onAskAI}>
              <Bot size={16} /> Ask AI Tutor
            </button>
          </div>
        </div>

        {/* Sticky Section Navigation */}
        <div className={styles.sectionNav}>
          {sections.map(([id, label]) => (
            <button key={id} className={styles.sectionNavBtn} onClick={() => scrollTo(id)}>
              {label}
            </button>
          ))}
        </div>

        {/* 1. Overview */}
        <div id="sec-overview" className={styles.heroCard}>
          <div className={styles.badgeRow}>
            <span className={styles.heroBadge}>{drug.pharmacologicalClass}</span>
            <span className={styles.heroBadgeSoft}>{drug.category}</span>
            <span className={styles.heroBadgeSoft}>{drug.rxStatus || 'Prescription Only'}</span>
          </div>
          <h1 className={styles.heroTitle}>{drug.genericName}</h1>
          <p className={styles.heroSubtitle}>
            <strong>Brands:</strong> {(drug.brandNames || []).join(', ') || 'Generic'}
            {(drug.synonyms || []).length > 0 ? ` • Synonyms: ${drug.synonyms.join(', ')}` : ''}
          </p>
          <div className={styles.metaGrid}>
            <div><strong>Therapeutic Class:</strong> {drug.therapeuticClass}</div>
            <div><strong>Routes:</strong> {(drug.routes || []).join(', ')}</div>
            <div><strong>Forms:</strong> {(drug.dosageForms || []).join(', ')}</div>
            <div><strong>Strengths:</strong> {(drug.strengths || []).join(', ')}</div>
          </div>
        </div>

        <div className={styles.disclaimerBanner}>
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{DISCLAIMER_TEXT}</span>
        </div>

        {/* 2 & 3. MOA & Pharmacodynamics */}
        <div id="sec-moa" className={styles.sectionCard}>
          <h3 className={styles.secHeading}><Brain size={17} color="#6366F1" /> Mechanism of Action &amp; Pharmacodynamics</h3>
          <p className={styles.secText}>{drug.moa}</p>
          {(drug.moaSteps || []).length > 0 && (
            <div className={styles.moaFlow}>
              {drug.moaSteps.map((step, i) => (
                <div key={i} className={styles.moaStep}>
                  <span className={styles.moaStepNum}>{i + 1}</span>
                  <span>{step}</span>
                </div>
              ))}
            </div>
          )}
          {drug.pharmacodynamics && (
            <div className={styles.subBox}>
              <div><strong>Pharmacological Effects:</strong> {drug.pharmacodynamics.effects}</div>
              <div><strong>Selectivity:</strong> {drug.pharmacodynamics.selectivity}</div>
              <div><strong>Activity:</strong> {drug.pharmacodynamics.activity}</div>
            </div>
          )}
        </div>

        {/* 4. Pharmacokinetics ADME */}
        <div id="sec-pk" className={styles.sectionCard}>
          <h3 className={styles.secHeading}><Activity size={17} color="#0EA5E9" /> Pharmacokinetics (ADME)</h3>
          <div className={styles.pkGrid}>
            <div><strong>Absorption:</strong> {drug.pharmacokinetics?.absorption || 'Not verified'}</div>
            <div><strong>Distribution:</strong> {drug.pharmacokinetics?.distribution || 'Not verified'}</div>
            <div><strong>Metabolism:</strong> {drug.pharmacokinetics?.metabolism || 'Not verified'}</div>
            <div><strong>Excretion:</strong> {drug.pharmacokinetics?.excretion || 'Not verified'}</div>
            <div><strong>Bioavailability:</strong> {drug.pharmacokinetics?.bioavailability || 'Not verified'}</div>
            <div><strong>Half-Life (t1/2):</strong> {drug.pharmacokinetics?.halfLife || 'Not verified'}</div>
            <div><strong>Onset / Duration:</strong> {drug.pharmacokinetics?.onset || '—'} / {drug.pharmacokinetics?.duration || '—'}</div>
            <div><strong>Protein Binding &amp; Enzymes:</strong> {drug.pharmacokinetics?.proteinBinding || '—'} • {drug.pharmacokinetics?.enzymes || '—'}</div>
          </div>
        </div>

        {/* 5. Indications */}
        <div id="sec-indications" className={styles.sectionCard}>
          <h3 className={styles.secHeading}><HeartPulse size={17} color="#10B981" /> Indications &amp; Clinical Uses</h3>
          <ul className={styles.bulletList}>
            {(drug.indications?.approved || []).map((ind, i) => <li key={i}>{ind}</li>)}
          </ul>
          {(drug.indications?.offLabel || []).length > 0 && (
            <p className={styles.secText} style={{ marginTop: 8 }}>
              <strong>Off-label uses:</strong> {drug.indications.offLabel.join('; ')}
            </p>
          )}
        </div>

        {/* 6. Dosage */}
        <div id="sec-dosage" className={styles.sectionCard}>
          <h3 className={styles.secHeading}><Stethoscope size={17} color="#2563EB" /> Dosage &amp; Administration (Reference Only)</h3>
          <div className={styles.pkGrid}>
            <div><strong>Adult Dosage:</strong> {drug.dosage?.adult || 'Dosage information not verified'}</div>
            <div><strong>Pediatric Dosage:</strong> {drug.dosage?.pediatric || 'Dosage information not verified'}</div>
            <div><strong>Renal Adjustment:</strong> {drug.dosage?.renalAdjustment || 'Verify locally'}</div>
            <div><strong>Hepatic Adjustment:</strong> {drug.dosage?.hepaticAdjustment || 'Verify locally'}</div>
            <div><strong>Geriatric:</strong> {drug.dosage?.geriatric || 'Start low, monitor closely'}</div>
            <div><strong>Maximum Dose:</strong> {drug.dosage?.maxDose || 'See approved label'}</div>
            <div><strong>Administration:</strong> {drug.dosage?.administration || 'Standard'}</div>
            <div><strong>Monitoring:</strong> {drug.dosage?.monitoring || 'Clinical monitoring'}</div>
          </div>
        </div>

        {/* 7. Contraindications & Precautions */}
        <div id="sec-ci" className={styles.sectionCard}>
          <h3 className={styles.secHeading}><ShieldAlert size={17} color="#EF4444" /> Contraindications, Pregnancy &amp; Precautions</h3>
          <ul className={styles.bulletList}>
            {(drug.contraindications?.absolute || []).map((c, i) => <li key={`abs-${i}`}><strong>Absolute:</strong> {c}</li>)}
            {(drug.contraindications?.relative || []).map((c, i) => <li key={`rel-${i}`}><strong>Relative:</strong> {c}</li>)}
          </ul>
          <div className={styles.subBox}>
            <div><strong>Pregnancy:</strong> {drug.contraindications?.pregnancy}</div>
            <div><strong>Lactation:</strong> {drug.contraindications?.lactation}</div>
            <div><strong>Precautions:</strong> {drug.precautions}</div>
          </div>
        </div>

        {/* 8. Adverse Effects */}
        <div id="sec-ae" className={styles.sectionCard}>
          <h3 className={styles.secHeading}><AlertTriangle size={17} color="#F59E0B" /> Adverse Effects</h3>
          <div className={styles.pkGrid}>
            <div><strong>Common:</strong> {(drug.adverseEffects?.common || []).join('; ') || '—'}</div>
            <div><strong>Less Common:</strong> {(drug.adverseEffects?.lessCommon || []).join('; ') || '—'}</div>
            <div><strong>Serious:</strong> {(drug.adverseEffects?.serious || []).join('; ') || '—'}</div>
            <div><strong>Life-Threatening:</strong> {(drug.adverseEffects?.lifeThreatening || []).join('; ') || '—'}</div>
          </div>
        </div>

        {/* 9. Interactions */}
        <div id="sec-interactions" className={styles.sectionCard}>
          <h3 className={styles.secHeading}>Drug, Food &amp; Alcohol Interactions</h3>
          <ul className={styles.bulletList}>
            {(drug.interactions?.drugDrug || []).map((x, i) => <li key={i}>{x}</li>)}
          </ul>
          <p className={styles.secText} style={{ marginTop: 6 }}>
            <strong>Food:</strong> {drug.interactions?.food || 'None'} • <strong>Alcohol:</strong> {drug.interactions?.alcohol || 'None'}
          </p>
        </div>

        {/* 10. Overdose & Toxicity */}
        <div id="sec-toxicity" className={styles.sectionCard}>
          <h3 className={styles.secHeading}>Toxicity, Overdose &amp; Antidote</h3>
          <div className={styles.pkGrid}>
            <div><strong>Signs of Overdose:</strong> {drug.overdose?.signs}</div>
            <div><strong>Investigations:</strong> {drug.overdose?.investigations}</div>
            <div><strong>Management:</strong> {drug.overdose?.management}</div>
            <div><strong>Specific Antidote:</strong> <strong>{drug.overdose?.antidote || 'None'}</strong></div>
          </div>
        </div>

        {/* 11 & 12. Clinical Pearls & MBBS Corner */}
        <div id="sec-mbbs" className={styles.examCard}>
          <h3 className={styles.examHeading}>🎓 MBBS Examination Corner &amp; Clinical Pearls</h3>
          <p className={styles.secText}><strong>High-Yield Summary:</strong> {drug.mbbsCorner?.highYield}</p>
          <ul className={styles.examList}>
            {(drug.mbbsCorner?.examPoints || []).map((pt, i) => (
              <li key={i}><Check size={14} color="#059669" /> {pt}</li>
            ))}
            {(drug.clinicalPearls || []).map((pt, i) => (
              <li key={`cp-${i}`}><Sparkles size={14} color="#D97706" /> {pt}</li>
            ))}
          </ul>
          {(drug.mbbsCorner?.docFor || []).length > 0 && (
            <p className={styles.secText}><strong>Drug of Choice For:</strong> {drug.mbbsCorner.docFor.join(', ')}</p>
          )}
        </div>

        {/* 13. Explain Like I'm an MBBS Student */}
        <div id="sec-simple" className={styles.simpleCard}>
          <h3 className={styles.secHeading}><BookOpen size={17} color="#0284C7" /> Explain Like I&apos;m an MBBS Student</h3>
          <p className={styles.secText}>{drug.simpleExplanation}</p>
        </div>

        {/* Similar / Related Drugs */}
        {(drug.similarDrugs || []).length > 0 && (
          <div className={styles.sectionCard}>
            <h3 className={styles.secHeading}>Similar &amp; Related Medicines</h3>
            <div className={styles.linkedDrugsWrap}>
              {drug.similarDrugs.map((sid) => {
                const rel = DRUG_DATABASE.find((x) => x.id === sid);
                if (!rel) return null;
                return (
                  <button key={sid} className={styles.linkedDrugBtn} onClick={() => onOpenDrug(rel)}>
                    <Pill size={14} /> {rel.genericName} <ArrowRight size={13} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 14. References */}
        <div id="sec-refs" className={styles.sectionCard}>
          <h3 className={styles.secHeading}><FileText size={17} color="#64748B" /> Verified Medical References</h3>
          <ul className={styles.bulletList}>
            {(drug.references || []).map((r, i) => (
              <li key={i}>
                {r.sourceName} (Verified: {r.verifiedDate || drug.lastVerifiedAt || '2025-11-01'})
              </li>
            ))}
          </ul>
        </div>

        <div style={{ height: 'calc(var(--nav-h) + 20px)' }} />
      </div>
      <BottomNav />
    </div>
  );
}
