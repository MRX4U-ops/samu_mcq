/**
 * lectureMcqService.js — Lecture-Based FMGE Question Bank Engine
 *
 * Manages per-video transcripts, structured topic maps, strict topic-matched
 * FMGE PYQs & Original FMGE-style MCQs, batch AI generation, grounded AI
 * explanations, and per-student performance tracking.
 */
const crypto = require('crypto');
const axios = require('axios');
const FormData = require('form-data');
const http = require('http');
const { spawn } = require('child_process');
const { supabaseAdmin } = require('../config/supabase');
const env = require('../config/env');

let ffmpegPath = null;
try {
  ffmpegPath = require('ffmpeg-static');
} catch {
  ffmpegPath = null;
}

const BUCKET = 'system-state';
const VIDEO_PREFIX = 'lecture-mcqs/videos/';
const PROGRESS_PREFIX = 'lecture-mcqs/progress/';
const AI_HISTORY_PREFIX = 'lecture-mcqs/ai-history/';
const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_STT_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

const videoCache = new Map();
const CACHE_TTL_MS = 60 * 1000;

let bucketReady = null;
async function ensureBucket() {
  if (!bucketReady && supabaseAdmin) {
    bucketReady = (async () => {
      try {
        const { data } = await supabaseAdmin.storage.listBuckets();
        if (!data?.some((b) => b.name === BUCKET)) {
          await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
        }
      } catch {}
    })();
  }
  return bucketReady;
}

async function readJson(filePath, fallback) {
  if (!supabaseAdmin) return fallback;
  await ensureBucket();
  try {
    const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(filePath);
    if (error || !data) return fallback;
    const text = await data.text();
    if (!text) return fallback;
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, payload) {
  if (!supabaseAdmin) return;
  await ensureBucket();
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(filePath, Buffer.from(JSON.stringify(payload), 'utf8'), {
      contentType: 'application/json',
      upsert: true,
    });
  if (error) throw new Error(`Lecture MCQ storage write failed: ${error.message}`);
}

function safeVideoKey(videoId) {
  return String(videoId || '').replace(/[^a-zA-Z0-9._-]/g, '_');
}

function sanitizeText(v, max = 4000) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/<[^>]*>/g, '').trim().slice(0, max);
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'which', 'what', 'when',
  'where', 'who', 'whom', 'whose', 'why', 'how', 'into', 'onto', 'upon', 'about',
  'after', 'before', 'during', 'above', 'below', 'between', 'among', 'following',
  'except', 'true', 'false', 'most', 'common', 'least', 'best', 'correct', 'wrong',
  'patient', 'presents', 'history', 'year', 'old', 'male', 'female', 'clinical',
  'management', 'diagnosis', 'treatment', 'mechanism', 'action', 'drug', 'drugs',
  'used', 'causes', 'cause', 'seen', 'associated', 'regarding', 'statement', 'statements',
  'not', 'are', 'was', 'were', 'has', 'have', 'had', 'can', 'could', 'would', 'should',
  'may', 'might', 'will', 'all', 'none', 'both', 'only', 'part', 'lecture', 'video',
]);

function tokenizeMedical(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

function jaccardSimilarity(textA, textB) {
  const a = new Set(tokenizeMedical(textA));
  const b = new Set(tokenizeMedical(textB));
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  return inter / (a.size + b.size - inter);
}

function defaultVideoRecord(videoId, meta = {}) {
  return {
    videoId: String(videoId),
    title: sanitizeText(meta.title || videoId, 300),
    subjectId: sanitizeText(meta.subjectId || '', 120),
    subjectName: sanitizeText(meta.subjectName || '', 180),
    courseId: sanitizeText(meta.courseId || '', 120),
    topicId: sanitizeText(meta.topicId || '', 120),
    channel: meta.channel === 'notes' ? 'notes' : 'default',
    durationSec: Number(meta.durationSec || 0),
    transcript: {
      text: '',
      segments: [],
      source: 'none',
      updatedAt: null,
    },
    topicMap: {
      mainTopic: '',
      subtopics: [],
      concepts: [],
      definitions: [],
      mechanisms: [],
      classifications: [],
      drugs: [],
      clinicalApplications: [],
      highYieldFacts: [],
      keywords: [],
      analyzedAt: null,
    },
    processingStatus: {
      state: 'idle',
      step: '',
      error: '',
      updatedAt: null,
    },
    mcqs: [],
    updatedAt: new Date().toISOString(),
  };
}

async function getVideoRecord(videoId, meta = {}) {
  const key = safeVideoKey(videoId);
  const cached = videoCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const stored = await readJson(`${VIDEO_PREFIX}${key}.json`, null);
  const record = stored || defaultVideoRecord(videoId, meta);
  if (meta.title && (!record.title || record.title === record.videoId)) {
    record.title = sanitizeText(meta.title, 300);
  }
  if (meta.subjectName && !record.subjectName) {
    record.subjectName = sanitizeText(meta.subjectName, 180);
  }
  if (meta.courseId && !record.courseId) {
    record.courseId = sanitizeText(meta.courseId, 120);
  }
  videoCache.set(key, { ts: Date.now(), data: record });
  return record;
}

async function saveVideoRecord(record) {
  const key = safeVideoKey(record.videoId);
  record.updatedAt = new Date().toISOString();
  await writeJson(`${VIDEO_PREFIX}${key}.json`, record);
  videoCache.set(key, { ts: Date.now(), data: record });
  return record;
}

/**
 * STRICT TOPIC MATCHING ENGINE
 * Ensures an MCQ genuinely belongs to the specific lecture's transcript & topicMap.
 * Prevents generic subject-wide questions from leaking into a narrow lecture.
 */
function scoreTopicRelevance(mcq, videoRecord) {
  const transcriptText = String(videoRecord?.transcript?.text || '');
  const tm = videoRecord?.topicMap || {};
  const corpusParts = [
    transcriptText,
    tm.mainTopic || '',
    ...(tm.subtopics || []),
    ...(tm.concepts || []),
    ...(tm.definitions || []),
    ...(tm.mechanisms || []),
    ...(tm.classifications || []),
    ...(tm.drugs || []),
    ...(tm.clinicalApplications || []),
    ...(tm.highYieldFacts || []),
    ...(tm.keywords || []),
    videoRecord?.title || '',
  ];
  const lectureCorpus = corpusParts.join(' ');
  const lectureTokens = new Set(tokenizeMedical(lectureCorpus));

  const mcqText = [
    mcq.subtopic || '',
    mcq.question || '',
    ...(Array.isArray(mcq.options) ? mcq.options : []),
    typeof mcq.explanation === 'string'
      ? mcq.explanation
      : [
          mcq.explanation?.coreConcept,
          mcq.explanation?.mechanism,
          mcq.explanation?.summary,
        ].join(' '),
  ].join(' ');

  const mcqTokens = tokenizeMedical(mcqText);
  if (mcqTokens.length === 0 || lectureTokens.size === 0) {
    return { approved: false, score: 0, reason: 'Insufficient lecture or question content for topic verification.' };
  }

  // Exact keyword/subtopic/concept hits against lecture corpus
  const lowerCorpus = lectureCorpus.toLowerCase();
  const subtopicLower = String(mcq.subtopic || '').toLowerCase().trim();
  const subtopicHit = subtopicLower.length >= 3 && (
    lowerCorpus.includes(subtopicLower) ||
    tokenizeMedical(subtopicLower).some((t) => lectureTokens.has(t))
  );

  // Check if question stem + core concept has meaningful overlap with lecture tokens
  const stemTokens = tokenizeMedical(`${mcq.question || ''} ${mcq.subtopic || ''}`);
  let stemOverlap = 0;
  for (const t of stemTokens) {
    if (lectureTokens.has(t)) stemOverlap += 1;
  }
  const stemRatio = stemTokens.length > 0 ? stemOverlap / stemTokens.length : 0;

  // Check for known out-of-scope pharmacology/medical clusters when NOT present in lectureCorpus
  const EXCLUSION_GROUPS = [
    ['beta blocker', 'propranolol', 'metoprolol', 'atenolol', 'carvedilol'],
    ['cholinergic', 'acetylcholine', 'muscarinic', 'nicotinic', 'pilocarpine', 'neostigmine', 'atropine'],
    ['antibiotic', 'penicillin', 'cephalosporin', 'aminoglycoside', 'macrolide', 'vancomycin', 'fluoroquinolone'],
    ['antipsychotic', 'haloperidol', 'clozapine', 'risperidone', 'olanzapine'],
    ['receptor classification', 'g-protein', 'gpcr', 'tyrosine kinase', 'ligand-gated ion channel'],
    ['volume of distribution', 'apparent volume of distribution', 'plasma protein binding', 'blood-brain barrier'],
    ['phase i metabolism', 'phase ii', 'cytochrome p450', 'cyp450', 'glucuronidation', 'first order kinetics', 'zero order kinetics'],
    ['renal clearance', 'glomerular filtration', 'tubular secretion', 'half-life', 'loading dose', 'maintenance dose'],
  ];

  const lowerMcqStem = `${mcq.question || ''} ${mcq.subtopic || ''}`.toLowerCase();
  for (const group of EXCLUSION_GROUPS) {
    const mcqMentionsGroup = group.some((term) => lowerMcqStem.includes(term));
    if (mcqMentionsGroup) {
      const lectureMentionsGroup = group.some((term) => lowerCorpus.includes(term));
      if (!lectureMentionsGroup) {
        return {
          approved: false,
          score: 12,
          reason: `Rejected by Strict Topic Matcher: question tests "${group[0]}" which is not covered in this lecture's transcript/topic map.`,
        };
      }
    }
  }

  let totalOverlap = 0;
  for (const t of mcqTokens) {
    if (lectureTokens.has(t)) totalOverlap += 1;
  }
  const overallRatio = totalOverlap / mcqTokens.length;
  const score = Math.min(
    100,
    Math.round((stemRatio * 55) + (overallRatio * 35) + (subtopicHit ? 20 : 0))
  );

  const approved = score >= 32 && stemOverlap >= 1;
  return {
    approved,
    score,
    reason: approved
      ? 'Matched lecture transcript and topic map.'
      : 'Low topic overlap with lecture transcript/subtopics.',
  };
}

function validateMcqStructure(mcq) {
  const question = sanitizeText(mcq.question, 1500);
  const options = Array.isArray(mcq.options) ? mcq.options.map((o) => sanitizeText(o, 500)).filter(Boolean) : [];
  const correctIndex = Number(mcq.correctIndex);

  if (question.length < 12) return { ok: false, error: 'Question stem too short' };
  if (options.length !== 4) return { ok: false, error: 'Exactly 4 non-empty options required' };
  if (new Set(options.map((o) => o.toLowerCase())).size < 4) {
    return { ok: false, error: 'Duplicate options detected' };
  }
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    return { ok: false, error: 'correctIndex must be 0..3' };
  }

  const isVerifiedPyq = mcq.questionType === 'verified_pyq';
  const fmgeYear = isVerifiedPyq && mcq.fmgeYear ? Number(mcq.fmgeYear) : null;
  if (isVerifiedPyq && (!fmgeYear || !sanitizeText(mcq.source, 200))) {
    return { ok: false, error: 'Verified PYQ must include both examination year and verified source' };
  }

  return { ok: true };
}

function normalizeMcqRecord(raw, videoRecord, relevance) {
  const isVerifiedPyq = raw.questionType === 'verified_pyq' && Boolean(raw.fmgeYear) && Boolean(raw.source);
  const exp = typeof raw.explanation === 'object' && raw.explanation !== null
    ? {
        coreConcept: sanitizeText(raw.explanation.coreConcept || '', 1000),
        mechanism: sanitizeText(raw.explanation.mechanism || '', 1000),
        clinicalRelevance: sanitizeText(raw.explanation.clinicalRelevance || '', 1000),
        differentiatingPoints: sanitizeText(raw.explanation.differentiatingPoints || '', 1000),
        whyOthersWrong: sanitizeText(raw.explanation.whyOthersWrong || '', 1200),
        highYieldFacts: sanitizeText(raw.explanation.highYieldFacts || '', 1000),
        mnemonic: sanitizeText(raw.explanation.mnemonic || '', 500),
        summary: sanitizeText(raw.explanation.summary || '', 1500),
      }
    : {
        coreConcept: sanitizeText(raw.explanation || '', 1500),
        mechanism: '',
        clinicalRelevance: '',
        differentiatingPoints: '',
        whyOthersWrong: '',
        highYieldFacts: '',
        mnemonic: '',
        summary: sanitizeText(raw.explanation || '', 1500),
      };

  return {
    id: raw.id || `lmcq_${crypto.randomBytes(6).toString('hex')}`,
    videoId: videoRecord.videoId,
    linkedVideoIds: Array.isArray(raw.linkedVideoIds) && raw.linkedVideoIds.length > 0
      ? [...new Set([videoRecord.videoId, ...raw.linkedVideoIds.map(String)])]
      : [videoRecord.videoId],
    courseId: videoRecord.courseId || '',
    subjectId: videoRecord.subjectId || '',
    subjectName: videoRecord.subjectName || '',
    topicId: videoRecord.topicId || '',
    subtopic: sanitizeText(raw.subtopic || videoRecord.topicMap?.mainTopic || videoRecord.title, 180),
    question: sanitizeText(raw.question, 1500),
    options: raw.options.map((o) => sanitizeText(o, 500)),
    correctIndex: Number(raw.correctIndex),
    explanation: exp,
    source: isVerifiedPyq
      ? sanitizeText(raw.source, 200)
      : sanitizeText(raw.source || 'SAMU AI FMGE Generator (Lecture-Grounded)', 200),
    fmgeYear: isVerifiedPyq ? Number(raw.fmgeYear) : null,
    questionType: isVerifiedPyq ? 'verified_pyq' : 'original_fmge',
    difficulty: ['easy', 'moderate', 'difficult'].includes(raw.difficulty) ? raw.difficulty : 'moderate',
    format: ['single_best', 'clinical_vignette', 'conceptual', 'image_based'].includes(raw.format)
      ? raw.format
      : 'single_best',
    transcriptRef: sanitizeText(raw.transcriptRef || '', 400),
    timestampSec: Number.isFinite(Number(raw.timestampSec)) ? Math.max(0, Number(raw.timestampSec)) : null,
    relevanceScore: relevance?.score ?? 100,
    relevanceStatus: relevance?.approved ? 'approved' : 'rejected',
    relevanceReason: relevance?.reason || '',
    reviewStatus: ['published', 'approved', 'pending', 'rejected'].includes(raw.reviewStatus)
      ? raw.reviewStatus
      : 'pending',
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

async function callGroqJson(systemPrompt, userPrompt, maxTokens = 3200) {
  if (!env.GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY is not configured on the backend.');
  }
  const resp = await axios.post(
    GROQ_CHAT_URL,
    {
      model: 'llama-3.3-70b-versatile',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.25,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
    },
    {
      headers: {
        Authorization: `Bearer ${env.GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 45000,
    }
  );
  const raw = resp.data?.choices?.[0]?.message?.content || '{}';
  return JSON.parse(raw);
}

/**
 * Extract structured topic map from transcript + lecture metadata.
 */
async function analyzeTranscript(videoId, transcriptText, meta = {}) {
  const record = await getVideoRecord(videoId, meta);
  const cleanText = sanitizeText(transcriptText, 40000);
  record.transcript = {
    text: cleanText,
    segments: record.transcript?.segments || [],
    source: meta.transcriptSource || record.transcript?.source || 'manual',
    updatedAt: new Date().toISOString(),
  };

  if (!cleanText) {
    throw new Error('Transcript text is empty. Add or transcribe the lecture first.');
  }

  record.processingStatus = {
    state: 'analyzing',
    step: 'Extracting medical concepts & structured topic map...',
    error: '',
    updatedAt: new Date().toISOString(),
  };
  await saveVideoRecord(record);

  const systemPrompt = `You are a senior MBBS/FMGE medical curriculum analyst.
Analyze ONLY the provided lecture transcript and title. Never invent concepts not taught in the transcript.
Return valid JSON with exact keys:
{
  "mainTopic": "string",
  "subtopics": ["string"],
  "concepts": ["string"],
  "definitions": ["string"],
  "mechanisms": ["string"],
  "classifications": ["string"],
  "drugs": ["string"],
  "clinicalApplications": ["string"],
  "highYieldFacts": ["string"],
  "keywords": ["string"]
}`;

  const userPrompt = `Lecture Title: ${record.title}
Subject: ${record.subjectName || 'Medical'}

Transcript:
${cleanText.slice(0, 18000)}`;

  try {
    const parsed = await callGroqJson(systemPrompt, userPrompt, 2000);
    record.topicMap = {
      mainTopic: sanitizeText(parsed.mainTopic || record.title, 200),
      subtopics: Array.isArray(parsed.subtopics) ? parsed.subtopics.map((s) => sanitizeText(s, 140)).filter(Boolean) : [],
      concepts: Array.isArray(parsed.concepts) ? parsed.concepts.map((s) => sanitizeText(s, 160)).filter(Boolean) : [],
      definitions: Array.isArray(parsed.definitions) ? parsed.definitions.map((s) => sanitizeText(s, 220)).filter(Boolean) : [],
      mechanisms: Array.isArray(parsed.mechanisms) ? parsed.mechanisms.map((s) => sanitizeText(s, 220)).filter(Boolean) : [],
      classifications: Array.isArray(parsed.classifications) ? parsed.classifications.map((s) => sanitizeText(s, 200)).filter(Boolean) : [],
      drugs: Array.isArray(parsed.drugs) ? parsed.drugs.map((s) => sanitizeText(s, 120)).filter(Boolean) : [],
      clinicalApplications: Array.isArray(parsed.clinicalApplications) ? parsed.clinicalApplications.map((s) => sanitizeText(s, 220)).filter(Boolean) : [],
      highYieldFacts: Array.isArray(parsed.highYieldFacts) ? parsed.highYieldFacts.map((s) => sanitizeText(s, 220)).filter(Boolean) : [],
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map((s) => sanitizeText(s, 80)).filter(Boolean) : [],
      analyzedAt: new Date().toISOString(),
    };
    record.processingStatus = {
      state: 'ready',
      step: 'Topic map extracted successfully.',
      error: '',
      updatedAt: new Date().toISOString(),
    };
    await saveVideoRecord(record);
    return record;
  } catch (err) {
    record.processingStatus = {
      state: 'error',
      step: 'Topic analysis failed',
      error: err.message,
      updatedAt: new Date().toISOString(),
    };
    await saveVideoRecord(record);
    throw err;
  }
}

/**
 * Transcribe Telegram video audio using ffmpeg audio extraction + Groq Whisper.
 * Extracts only low-bitrate mono audio (capped at 22 MB) so large videos don't OOM.
 */
async function transcribeTelegramVideo(videoId, meta = {}) {
  const record = await getVideoRecord(videoId, meta);
  if (!env.GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY is not configured for Speech-to-Text.');
  }
  if (!ffmpegPath) {
    throw new Error('ffmpeg-static is unavailable for audio extraction. Paste transcript manually.');
  }
  if (!String(videoId).startsWith('tg-')) {
    throw new Error('Automatic audio transcription currently supports Telegram library videos (tg-*). Paste transcript manually for external URLs.');
  }

  const msgId = String(videoId).replace(/^tg-/, '');
  const channel = meta.channel === 'notes' ? 'notes' : 'default';

  record.processingStatus = {
    state: 'transcribing',
    step: 'Extracting lecture audio stream for Whisper STT...',
    error: '',
    updatedAt: new Date().toISOString(),
  };
  await saveVideoRecord(record);

  const telegramService = require('./telegramService');
  const tgClient = await telegramService.getClient();
  const entity = await telegramService.getGroupEntity(channel);
  const msgs = await tgClient.getMessages(entity, { ids: [Number(msgId)] });
  const msg = msgs && msgs[0];
  if (!msg || !msg.media || !msg.media.document) {
    throw new Error('Telegram video media not found.');
  }

  const doc = msg.media.document;
  const totalSize = Number(doc.size || 0);
  const bigInt = require('big-integer');

  // Ephemeral localhost range server feeding ffmpeg only what it needs
  const internalServer = http.createServer(async (sReq, sRes) => {
    try {
      const rangeHeader = sReq.headers.range;
      if (rangeHeader && totalSize > 0) {
        const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
        if (!match) return sRes.writeHead(416).end();
        const start = parseInt(match[1], 10);
        const end = Math.min(match[2] ? parseInt(match[2], 10) : totalSize - 1, totalSize - 1);
        const chunkLength = end - start + 1;
        sRes.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${totalSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkLength,
          'Content-Type': 'video/mp4',
        });
        const alignOffset = Math.floor(start / 4096) * 4096;
        let skipBytes = start - alignOffset;
        let sentBytes = 0;
        const iter = tgClient.iterDownload({
          file: msg.media,
          offset: bigInt(alignOffset),
          requestSize: 512 * 1024,
          fileSize: doc.size,
        });
        for await (const chunk of iter) {
          if (sRes.destroyed || sRes.writableEnded) break;
          let buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (skipBytes > 0) {
            if (buf.length <= skipBytes) { skipBytes -= buf.length; continue; }
            buf = buf.subarray(skipBytes);
            skipBytes = 0;
          }
          const rem = chunkLength - sentBytes;
          if (buf.length > rem) buf = buf.subarray(0, rem);
          sRes.write(buf);
          sentBytes += buf.length;
          if (sentBytes >= chunkLength) break;
        }
        if (!sRes.writableEnded) sRes.end();
      } else {
        sRes.writeHead(200, { 'Content-Length': totalSize, 'Content-Type': 'video/mp4' });
        const iter = tgClient.iterDownload({ file: msg.media, offset: bigInt(0), requestSize: 512 * 1024, fileSize: doc.size });
        for await (const chunk of iter) {
          if (sRes.destroyed || sRes.writableEnded) break;
          sRes.write(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        if (!sRes.writableEnded) sRes.end();
      }
    } catch {
      if (!sRes.writableEnded) sRes.end();
    }
  });

  await new Promise((resolve, reject) => {
    internalServer.once('error', reject);
    internalServer.listen(0, '127.0.0.1', resolve);
  });

  const port = internalServer.address().port;
  const maxAudioBytes = 22 * 1024 * 1024; // Groq Whisper 25MB limit

  const audioBuffer = await new Promise((resolve, reject) => {
    const ff = spawn(ffmpegPath, [
      '-hide_banner', '-loglevel', 'error',
      '-i', `http://127.0.0.1:${port}/video.mp4`,
      '-vn', '-ac', '1', '-ar', '16000', '-b:a', '32k',
      '-fs', String(maxAudioBytes),
      '-f', 'mp3',
      'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    const chunks = [];
    let total = 0;
    let errTxt = '';
    ff.stdout.on('data', (c) => {
      if (total < maxAudioBytes) {
        chunks.push(c);
        total += c.length;
      }
    });
    ff.stderr.on('data', (c) => {
      if (errTxt.length < 1024) errTxt += c.toString();
    });
    ff.on('error', reject);
    ff.on('close', (code) => {
      try { internalServer.close(); } catch {}
      if (chunks.length === 0) {
        return reject(new Error(errTxt || `Audio extraction failed (code ${code})`));
      }
      resolve(Buffer.concat(chunks));
    });
  });

  record.processingStatus = {
    state: 'transcribing',
    step: 'Running Groq Whisper Speech-to-Text...',
    error: '',
    updatedAt: new Date().toISOString(),
  };
  await saveVideoRecord(record);

  const form = new FormData();
  form.append('file', audioBuffer, { filename: `${videoId}.mp3`, contentType: 'audio/mpeg' });
  form.append('model', 'whisper-large-v3-turbo');
  form.append('response_format', 'verbose_json');

  const sttResp = await axios.post(GROQ_STT_URL, form, {
    headers: {
      ...form.getHeaders(),
      Authorization: `Bearer ${env.GROQ_API_KEY}`,
    },
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    timeout: 120000,
  });

  const text = sanitizeText(sttResp.data?.text || '', 40000);
  const segments = Array.isArray(sttResp.data?.segments)
    ? sttResp.data.segments.map((s) => ({
        startSec: Math.round(Number(s.start || 0)),
        endSec: Math.round(Number(s.end || 0)),
        text: sanitizeText(s.text || '', 400),
      }))
    : [];

  record.transcript = {
    text,
    segments,
    source: 'whisper',
    updatedAt: new Date().toISOString(),
  };
  await saveVideoRecord(record);
  return analyzeTranscript(videoId, text, { ...meta, transcriptSource: 'whisper' });
}

/**
 * Batch generate original FMGE-style MCQs strictly from the lecture transcript & topicMap.
 */
async function generateBatchMcqs(videoId, options = {}) {
  const count = Math.min(50, Math.max(1, Number(options.count) || 10));
  const difficulty = ['easy', 'moderate', 'difficult', 'mixed'].includes(options.difficulty)
    ? options.difficulty
    : 'mixed';
  const format = ['single_best', 'clinical_vignette', 'conceptual', 'mixed'].includes(options.format)
    ? options.format
    : 'mixed';
  const autoPublish = Boolean(options.autoPublish);
  const selectedSubtopics = Array.isArray(options.subtopics) ? options.subtopics.filter(Boolean) : [];

  const record = await getVideoRecord(videoId, options.meta || {});
  const transcriptText = String(record.transcript?.text || '');
  if (!transcriptText && (!record.topicMap?.subtopics || record.topicMap.subtopics.length === 0)) {
    throw new Error('Lecture transcript or topic map is required before generating MCQs.');
  }

  record.processingStatus = {
    state: 'generating',
    step: `Generating ${count} topic-specific FMGE MCQs...`,
    error: '',
    updatedAt: new Date().toISOString(),
  };
  await saveVideoRecord(record);

  const subtopicsToUse = selectedSubtopics.length > 0
    ? selectedSubtopics
    : (record.topicMap?.subtopics?.length > 0 ? record.topicMap.subtopics : [record.title]);

  const existingStems = (record.mcqs || []).map((m) => m.question).slice(0, 25);

  const systemPrompt = `You are a senior FMGE / NBE medical examination item writer.
STRICT RULES:
1. Generate ONLY original FMGE-standard MCQs strictly from the provided lecture transcript and topic map.
2. NEVER include topics not taught in this lecture (e.g., if the lecture is Pharmacokinetics Absorption Part 1, do NOT ask about Distribution, Elimination, Drug Receptors, Beta Blockers, Cholinergics, or Antibiotics unless explicitly present in the transcript).
3. NEVER claim an AI-generated question is an actual historical FMGE PYQ; set questionType="original_fmge" and fmgeYear=null.
4. Each MCQ must have exactly 4 distinct plausible options, one single best answer (correctIndex 0..3), and a comprehensive MBBS-level explanation.
5. Return valid JSON: { "questions": [ { "subtopic": "", "difficulty": "easy|moderate|difficult", "format": "single_best|clinical_vignette|conceptual", "question": "", "options": ["","","",""], "correctIndex": 0, "transcriptRef": "short exact quote/concept from transcript", "explanation": { "coreConcept": "", "mechanism": "", "clinicalRelevance": "", "differentiatingPoints": "", "whyOthersWrong": "", "highYieldFacts": "", "mnemonic": "", "summary": "" } } ] }`;

  const generated = [];
  const rejected = [];
  const batchSize = Math.min(10, count);
  const rounds = Math.ceil(count / batchSize);

  try {
    for (let r = 0; r < rounds; r += 1) {
      const need = Math.min(batchSize, count - generated.length);
      if (need <= 0) break;

      const userPrompt = `Lecture Title: ${record.title}
Subject: ${record.subjectName || 'Medical'}
Target Subtopics (spread evenly, no duplicates): ${subtopicsToUse.join(', ')}
Difficulty Preference: ${difficulty}
Question Format Preference: ${format}
Count Needed: ${need}

Extracted Topic Map:
${JSON.stringify(record.topicMap || {}, null, 0).slice(0, 4000)}

Transcript Excerpt:
${transcriptText.slice(0, 12000)}

Avoid duplicating these existing stems:
${existingStems.concat(generated.map((g) => g.question)).slice(-20).join('\n')}`;

      const parsed = await callGroqJson(systemPrompt, userPrompt, 3800);
      const list = Array.isArray(parsed?.questions) ? parsed.questions : [];

      for (const raw of list) {
        const val = validateMcqStructure({ ...raw, questionType: 'original_fmge', fmgeYear: null });
        if (!val.ok) {
          rejected.push({ question: raw.question, reason: val.error });
          continue;
        }
        const isDup = [...record.mcqs, ...generated].some(
          (ex) => jaccardSimilarity(ex.question, raw.question) > 0.62
        );
        if (isDup) {
          rejected.push({ question: raw.question, reason: 'Near-duplicate stem' });
          continue;
        }
        const relevance = scoreTopicRelevance(raw, record);
        if (!relevance.approved) {
          rejected.push({ question: raw.question, reason: relevance.reason });
          continue;
        }
        generated.push(
          normalizeMcqRecord(
            {
              ...raw,
              questionType: 'original_fmge',
              fmgeYear: null,
              reviewStatus: autoPublish ? 'published' : 'pending',
            },
            record,
            relevance
          )
        );
      }
    }

    record.mcqs = [...(record.mcqs || []), ...generated];
    record.processingStatus = {
      state: 'ready',
      step: `Generated ${generated.length} topic-verified MCQs (${rejected.length} filtered out).`,
      error: '',
      updatedAt: new Date().toISOString(),
    };
    await saveVideoRecord(record);

    return {
      addedCount: generated.length,
      rejectedCount: rejected.length,
      rejected,
      mcqs: generated,
    };
  } catch (err) {
    record.processingStatus = {
      state: 'error',
      step: 'MCQ generation failed',
      error: err.message,
      updatedAt: new Date().toISOString(),
    };
    await saveVideoRecord(record);
    throw err;
  }
}

/**
 * Import verified FMGE PYQs (or authorised questions) with strict topic matching.
 */
async function importVerifiedPyqs(videoId, items = [], options = {}) {
  const record = await getVideoRecord(videoId, options.meta || {});
  const autoPublish = Boolean(options.autoPublish);
  const accepted = [];
  const rejected = [];

  for (const raw of Array.isArray(items) ? items : []) {
    const val = validateMcqStructure(raw);
    if (!val.ok) {
      rejected.push({ question: raw?.question || '', reason: val.error });
      continue;
    }
    const isDup = [...(record.mcqs || []), ...accepted].some(
      (ex) => jaccardSimilarity(ex.question, raw.question) > 0.65
    );
    if (isDup) {
      rejected.push({ question: raw.question, reason: 'Duplicate question already exists in this lecture' });
      continue;
    }
    const relevance = scoreTopicRelevance(raw, record);
    if (!relevance.approved && !options.bypassTopicCheck) {
      rejected.push({ question: raw.question, reason: relevance.reason, score: relevance.score });
      continue;
    }
    accepted.push(
      normalizeMcqRecord(
        {
          ...raw,
          reviewStatus: autoPublish ? 'published' : (raw.reviewStatus || 'approved'),
        },
        record,
        relevance
      )
    );
  }

  record.mcqs = [...(record.mcqs || []), ...accepted];
  await saveVideoRecord(record);
  return { addedCount: accepted.length, rejectedCount: rejected.length, rejected, mcqs: accepted };
}

async function getStudentProgress(userId) {
  const key = safeVideoKey(userId);
  return await readJson(`${PROGRESS_PREFIX}${key}.json`, { videos: {} });
}

async function saveStudentProgress(userId, progress) {
  const key = safeVideoKey(userId);
  await writeJson(`${PROGRESS_PREFIX}${key}.json`, progress);
}

function summarizeVideoProgress(videoProgress, publishedMcqs) {
  const attempts = videoProgress?.attempts || {};
  const publishedIds = new Set(publishedMcqs.map((m) => m.id));
  let attempted = 0;
  let correct = 0;
  let incorrect = 0;
  let timeSpentSec = 0;
  const incorrectIds = [];
  const flaggedIds = [];

  for (const [qid, att] of Object.entries(attempts)) {
    if (!publishedIds.has(qid)) continue;
    if (att.flagged) flaggedIds.push(qid);
    if (att.selectedIndex !== undefined && att.selectedIndex !== null) {
      attempted += 1;
      if (att.isCorrect) correct += 1;
      else {
        incorrect += 1;
        incorrectIds.push(qid);
      }
      timeSpentSec += Number(att.timeSpentSec || 0);
    }
  }

  const total = publishedMcqs.length;
  const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
  const revisionStatus =
    attempted === 0
      ? 'Not Started'
      : accuracy < 75 || incorrect > 0
        ? 'Recommended'
        : 'Mastered';

  return {
    totalQuestions: total,
    attempted,
    correct,
    incorrect,
    unattempted: Math.max(0, total - attempted),
    accuracy,
    timeSpentSec,
    incorrectIds,
    flaggedIds,
    revisionStatus,
    attempts,
  };
}

async function getStudentVideoPackage(userId, videoId, query = {}) {
  const record = await getVideoRecord(videoId, { title: query.title, subjectName: query.subjectName });
  const published = (record.mcqs || []).filter((m) => m.reviewStatus === 'published');

  const verifiedPyqCount = published.filter((m) => m.questionType === 'verified_pyq').length;
  const originalCount = published.filter((m) => m.questionType !== 'verified_pyq').length;
  const totalCount = published.length;

  const progressAll = await getStudentProgress(userId);
  const videoProg = progressAll.videos?.[record.videoId] || { attempts: {} };
  const performance = summarizeVideoProgress(videoProg, published);

  let list = published;
  if (query.filter === 'incorrect') {
    const incSet = new Set(performance.incorrectIds);
    list = list.filter((m) => incSet.has(m.id));
  } else if (query.filter === 'flagged') {
    const flagSet = new Set(performance.flaggedIds);
    list = list.filter((m) => flagSet.has(m.id));
  } else if (query.subtopic && query.subtopic !== 'all') {
    list = list.filter((m) => m.subtopic === query.subtopic);
  }

  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 50));
  const start = (page - 1) * limit;
  const items = list.slice(start, start + limit);

  return {
    videoId: record.videoId,
    title: record.title,
    subjectName: record.subjectName,
    counts: {
      verifiedPyqCount,
      originalCount,
      totalCount,
    },
    topicMap: record.topicMap,
    hasTranscript: Boolean(record.transcript?.text),
    transcriptPreview: record.transcript?.text ? record.transcript.text.slice(0, 800) : '',
    mcqs: items,
    pagination: {
      page,
      limit,
      total: list.length,
      hasMore: start + limit < list.length,
    },
    performance,
  };
}

async function recordStudentAttempt(userId, videoId, { questionId, selectedIndex, timeSpentSec = 0 }) {
  const record = await getVideoRecord(videoId);
  const published = (record.mcqs || []).filter((m) => m.reviewStatus === 'published');
  const mcq = published.find((m) => m.id === questionId);
  if (!mcq) throw Object.assign(new Error('Published lecture MCQ not found'), { status: 404 });

  const idx = Number(selectedIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx > 3) {
    throw Object.assign(new Error('selectedIndex must be 0..3'), { status: 400 });
  }

  const isCorrect = idx === mcq.correctIndex;
  const progressAll = await getStudentProgress(userId);
  if (!progressAll.videos) progressAll.videos = {};
  if (!progressAll.videos[record.videoId]) progressAll.videos[record.videoId] = { attempts: {} };

  const prev = progressAll.videos[record.videoId].attempts[questionId] || {};
  progressAll.videos[record.videoId].attempts[questionId] = {
    ...prev,
    selectedIndex: idx,
    isCorrect,
    timeSpentSec: Number(prev.timeSpentSec || 0) + Math.max(0, Number(timeSpentSec) || 0),
    attemptsCount: Number(prev.attemptsCount || 0) + 1,
    lastAttemptAt: new Date().toISOString(),
  };

  await saveStudentProgress(userId, progressAll);
  const performance = summarizeVideoProgress(progressAll.videos[record.videoId], published);

  return {
    questionId,
    selectedIndex: idx,
    correctIndex: mcq.correctIndex,
    isCorrect,
    explanation: mcq.explanation,
    source: mcq.source,
    fmgeYear: mcq.fmgeYear,
    questionType: mcq.questionType,
    performance,
  };
}

async function toggleStudentFlag(userId, videoId, questionId) {
  const record = await getVideoRecord(videoId);
  const published = (record.mcqs || []).filter((m) => m.reviewStatus === 'published');
  const progressAll = await getStudentProgress(userId);
  if (!progressAll.videos) progressAll.videos = {};
  if (!progressAll.videos[record.videoId]) progressAll.videos[record.videoId] = { attempts: {} };

  const prev = progressAll.videos[record.videoId].attempts[questionId] || {};
  const nextFlagged = !prev.flagged;
  progressAll.videos[record.videoId].attempts[questionId] = {
    ...prev,
    flagged: nextFlagged,
  };
  await saveStudentProgress(userId, progressAll);
  const performance = summarizeVideoProgress(progressAll.videos[record.videoId], published);
  return { questionId, flagged: nextFlagged, performance };
}

/**
 * Grounded AI explanation for a lecture MCQ in chosen language & depth.
 */
async function explainMcqWithAi(userId, videoId, { questionId, language = 'English', depth = 'detailed_mbbs', followUp = '' }) {
  const record = await getVideoRecord(videoId);
  const mcq = (record.mcqs || []).find((m) => m.id === questionId);
  if (!mcq) throw Object.assign(new Error('MCQ not found'), { status: 404 });

  const histKey = safeVideoKey(userId);
  const historyStore = await readJson(`${AI_HISTORY_PREFIX}${histKey}.json`, { items: {} });
  const cacheKey = `${videoId}:${questionId}:${language}:${depth}`;

  if (!followUp && historyStore.items?.[cacheKey]) {
    return { ...historyStore.items[cacheKey], cached: true };
  }

  const depthInstructions = {
    short_exam: 'Give a crisp, high-yield FMGE exam-oriented bullet summary (key takeaway + buzzwords).',
    simple: 'Explain in very clear, beginner-friendly simple language step by step.',
    detailed_mbbs: 'Give a thorough MBBS-level explanation covering core mechanism, pathophysiology/pharmacology, why each option is right or wrong, clinical examples, and exam pearls.',
    clinical_examples: 'Focus on real clinical vignettes, bedside scenarios, and practical patient examples.',
    memory_tricks: 'Provide memorable mnemonics, memory hooks, and rapid-recall tables.',
  };

  const correctOption = mcq.options[mcq.correctIndex];
  const systemPrompt = `You are SAMU AI Medical Tutor for MBBS & FMGE students.
GROUNDING RULES:
- Base your explanation strictly on the verified MCQ, verified correct answer ("${correctOption}"), verified explanation, and the lecture context provided.
- NEVER contradict or change the verified correct answer.
- If the student asks a follow-up outside the lecture scope, answer accurately but clearly label a separate section: "Beyond This Lecture:".
- Language requested: ${language} (if Hinglish, write natural Hindi+English in Roman script; if Hindi, write clear Hindi with standard medical terms).
- Style: ${depthInstructions[depth] || depthInstructions.detailed_mbbs}`;

  const userPrompt = `Lecture: ${record.title}
Subtopic: ${mcq.subtopic}
Lecture Topic Map: ${JSON.stringify(record.topicMap || {}).slice(0, 2000)}
Transcript Reference: ${mcq.transcriptRef || record.transcript?.text?.slice(0, 1200) || 'N/A'}

Question: ${mcq.question}
Options:
A) ${mcq.options[0]}
B) ${mcq.options[1]}
C) ${mcq.options[2]}
D) ${mcq.options[3]}
Verified Correct Answer: ${['A', 'B', 'C', 'D'][mcq.correctIndex]}) ${correctOption}
Verified Explanation: ${JSON.stringify(mcq.explanation)}
${followUp ? `\nStudent Follow-up Question: ${sanitizeText(followUp, 800)}` : ''}`;

  let answerText = '';
  let provider = 'fallback';
  if (env.GROQ_API_KEY) {
    try {
      const resp = await axios.post(
        GROQ_CHAT_URL,
        {
          model: 'llama-3.3-70b-versatile',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.3,
          max_tokens: 1400,
        },
        {
          headers: {
            Authorization: `Bearer ${env.GROQ_API_KEY}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );
      answerText = resp.data?.choices?.[0]?.message?.content || '';
      provider = 'groq';
    } catch (err) {
      console.warn('[lectureMcqService] Groq AI explain fallback:', err.message);
    }
  }

  if (!answerText) {
    const exp = mcq.explanation || {};
    answerText = [
      `**Correct Answer:** ${['A', 'B', 'C', 'D'][mcq.correctIndex]}) ${correctOption}`,
      exp.coreConcept ? `**Core Concept:** ${exp.coreConcept}` : '',
      exp.mechanism ? `**Mechanism:** ${exp.mechanism}` : '',
      exp.whyOthersWrong ? `**Why Other Options Are Incorrect:** ${exp.whyOthersWrong}` : '',
      exp.highYieldFacts ? `**FMGE High-Yield:** ${exp.highYieldFacts}` : '',
      exp.mnemonic ? `**Memory Trick:** ${exp.mnemonic}` : '',
    ].filter(Boolean).join('\n\n');
  }

  const result = {
    questionId,
    language,
    depth,
    answer: answerText,
    provider,
    createdAt: new Date().toISOString(),
  };

  if (!followUp) {
    historyStore.items[cacheKey] = result;
    await writeJson(`${AI_HISTORY_PREFIX}${histKey}.json`, historyStore).catch(() => {});
  }

  return result;
}

module.exports = {
  getVideoRecord,
  saveVideoRecord,
  scoreTopicRelevance,
  validateMcqStructure,
  normalizeMcqRecord,
  jaccardSimilarity,
  analyzeTranscript,
  transcribeTelegramVideo,
  generateBatchMcqs,
  importVerifiedPyqs,
  getStudentVideoPackage,
  recordStudentAttempt,
  toggleStudentFlag,
  explainMcqWithAi,
};
