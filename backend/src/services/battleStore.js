const crypto = require('crypto');
const axios = require('axios');
const { supabaseAdmin } = require('../config/supabase');

const STATE_BUCKET = 'system-state';
const CONFIG_FILE = 'battles/config.json';
const INDEX_FILE = 'battles/index.json';

const DEFAULT_BATTLE_CONFIG = {
  enabled: true,
  maxParticipants: 20,
  maxQuestions: 50,
  allowedQuestionTypes: ['test_question', 'situational_task'],
  allowedTimers: [10, 15, 20, 30],
  updatedAt: null,
  updatedBy: null,
};

let bucketReady = null;
async function ensureBucket() {
  if (!bucketReady) {
    bucketReady = (async () => {
      try {
        const { data: existing } = await supabaseAdmin.storage.listBuckets();
        const names = new Set((existing || []).map((b) => b.name));
        if (!names.has(STATE_BUCKET)) {
          await supabaseAdmin.storage.createBucket(STATE_BUCKET, {
            public: false,
            fileSizeLimit: 5 * 1024 * 1024,
            allowedMimeTypes: ['application/json'],
          });
        }
      } catch (e) {
        console.warn('[battleStore] ensureBucket:', e.message);
      }
    })();
  }
  return bucketReady;
}

async function readJson(filePath, fallback) {
  await ensureBucket();
  try {
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from(STATE_BUCKET)
      .createSignedUrl(filePath, 30);
    if (!signErr && signed?.signedUrl) {
      const sep = signed.signedUrl.includes('?') ? '&' : '?';
      const resp = await axios.get(`${signed.signedUrl}${sep}_cb=${Date.now()}`, {
        timeout: 8000,
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (resp.data !== undefined && resp.data !== null) return resp.data;
    }
    const { data, error } = await supabaseAdmin.storage.from(STATE_BUCKET).download(filePath);
    if (error || !data) return fallback;
    return JSON.parse(await data.text());
  } catch {
    return fallback;
  }
}

async function writeJson(filePath, value) {
  await ensureBucket();
  const payload = Buffer.from(JSON.stringify(value, null, 2), 'utf8');
  const { error } = await supabaseAdmin.storage.from(STATE_BUCKET).upload(filePath, payload, {
    contentType: 'application/json',
    upsert: true,
  });
  if (error) throw error;
}

// Cryptographically random, unambiguous 6-char room code (e.g., MED482 / K7P9W3)
function generateUniqueCode(existingSet) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[bytes[i] % chars.length];
    }
    if (!existingSet.has(code)) return code;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

async function getBattleConfig() {
  const saved = await readJson(CONFIG_FILE, null);
  return { ...DEFAULT_BATTLE_CONFIG, ...(saved || {}) };
}

async function updateBattleConfig(patch, adminUser) {
  const cur = await getBattleConfig();
  const next = {
    ...cur,
    ...(typeof patch.enabled === 'boolean' ? { enabled: patch.enabled } : {}),
    ...(patch.maxParticipants !== undefined
      ? { maxParticipants: Math.min(20, Math.max(2, Number(patch.maxParticipants) || 20)) }
      : {}),
    ...(patch.maxQuestions !== undefined
      ? { maxQuestions: Math.min(100, Math.max(1, Number(patch.maxQuestions) || 50)) }
      : {}),
    ...(Array.isArray(patch.allowedQuestionTypes) && patch.allowedQuestionTypes.length > 0
      ? { allowedQuestionTypes: patch.allowedQuestionTypes }
      : {}),
    updatedAt: new Date().toISOString(),
    updatedBy: adminUser?.email || adminUser?.id || 'admin',
  };
  await writeJson(CONFIG_FILE, next);
  return next;
}

async function listRoomSummaries() {
  const list = await readJson(INDEX_FILE, []);
  return Array.isArray(list) ? list : [];
}

async function saveRoomRecord(roomRecord) {
  await writeJson(`battles/rooms/${roomRecord.room.code}.json`, roomRecord);
  const index = await listRoomSummaries();
  const summary = {
    id: roomRecord.room.id,
    code: roomRecord.room.code,
    battleName: roomRecord.room.battleName,
    hostUserId: roomRecord.room.hostUserId,
    hostName: roomRecord.room.hostName,
    courseTitle: roomRecord.room.courseTitle,
    subjectTitle: roomRecord.room.subjectTitle,
    topicsSummary: roomRecord.room.topicsSummary,
    questionType: roomRecord.room.questionType,
    questionCount: roomRecord.questions.length,
    maxPlayers: roomRecord.room.maxPlayers,
    timePerQuestion: roomRecord.room.timePerQuestion,
    participantCount: roomRecord.participants.length,
    status: roomRecord.room.status,
    createdAt: roomRecord.room.createdAt,
    startedAt: roomRecord.room.startedAt || null,
    endedAt: roomRecord.room.endedAt || null,
  };
  const next = [summary, ...index.filter((r) => r.code !== summary.code)].slice(0, 200);
  await writeJson(INDEX_FILE, next);
  return summary;
}

async function loadRoomRecord(code) {
  return readJson(`battles/rooms/${String(code).toUpperCase()}.json`, null);
}

async function appendUserBattleHistory(userId, entry) {
  const path = `battles/history/${userId}.json`;
  const list = await readJson(path, []);
  const arr = Array.isArray(list) ? list : [];
  const next = [entry, ...arr.filter((x) => x.roomCode !== entry.roomCode)].slice(0, 100);
  await writeJson(path, next);
  return next;
}

async function getUserBattleHistory(userId) {
  const list = await readJson(`battles/history/${userId}.json`, []);
  return Array.isArray(list) ? list : [];
}

async function issueWinnerCertificate(userId, certData) {
  const path = `battles/certificates/${userId}.json`;
  const list = await readJson(path, []);
  const arr = Array.isArray(list) ? list : [];
  const existing = arr.find((c) => c.roomCode === certData.roomCode);
  if (existing) return existing;

  const cert = {
    id: crypto.randomUUID(),
    certificateCode: `CERT-${certData.roomCode}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    issuedAt: new Date().toISOString(),
    ...certData,
    userId,
  };
  await writeJson(path, [cert, ...arr]);

  // Also increment global cert counter in summary if needed
  return cert;
}

async function getUserCertificates(userId) {
  const list = await readJson(`battles/certificates/${userId}.json`, []);
  return Array.isArray(list) ? list : [];
}

module.exports = {
  DEFAULT_BATTLE_CONFIG,
  generateUniqueCode,
  getBattleConfig,
  updateBattleConfig,
  listRoomSummaries,
  saveRoomRecord,
  loadRoomRecord,
  appendUserBattleHistory,
  getUserBattleHistory,
  issueWinnerCertificate,
  getUserCertificates,
};
