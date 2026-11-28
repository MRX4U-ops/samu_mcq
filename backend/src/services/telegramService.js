const { TelegramClient, Api } = require('telegram');
const { StringSession } = require('telegram/sessions');
const bigInt = require('big-integer');
const {
  TELEGRAM_API_ID,
  TELEGRAM_API_HASH,
  TELEGRAM_SESSION_STRING,
  TELEGRAM_GROUP_ID,
  TELEGRAM_NOTES_GROUP_ID,
} = require('../config/env');
const paymentStore = require('./paymentStore');

let client = null;
let connectingPromise = null;
const entityCache = new Map();
const feedCache = new Map();
const CACHE_TTL_MS = 5 * 1000; // 5s short cache so Telegram adds/deletes sync live

async function resolveRawGroupId(channel = 'default') {
  if (channel === 'notes') {
    try {
      const settings = await paymentStore.getGlobalSettings();
      const fromSettings = (settings?.telegramNotesGroupId || '').trim();
      if (fromSettings) return fromSettings;
    } catch {
      // Fallback to env var if settings read fails
    }
    return TELEGRAM_NOTES_GROUP_ID;
  }
  return TELEGRAM_GROUP_ID;
}

async function isConfigured(channel = 'default') {
  const rawId = await resolveRawGroupId(channel);
  return Boolean(
    TELEGRAM_API_ID &&
    TELEGRAM_API_HASH &&
    TELEGRAM_SESSION_STRING &&
    rawId
  );
}

function clearChannelCache(channel = 'notes') {
  entityCache.delete(channel);
  for (const key of feedCache.keys()) {
    if (key.startsWith(`${channel}:`)) {
      feedCache.delete(key);
    }
  }
}

async function getClient() {
  if (!TELEGRAM_API_ID || !TELEGRAM_API_HASH || !TELEGRAM_SESSION_STRING) {
    throw new Error(
      'Telegram MTProto is not configured. Set TELEGRAM_API_ID, TELEGRAM_API_HASH, and TELEGRAM_SESSION_STRING.'
    );
  }

  if (client && client.connected) {
    return client;
  }

  if (connectingPromise) {
    return connectingPromise;
  }

  connectingPromise = (async () => {
    try {
      const session = new StringSession(TELEGRAM_SESSION_STRING);
      const tgClient = new TelegramClient(session, TELEGRAM_API_ID, TELEGRAM_API_HASH, {
        connectionRetries: 5,
      });
      await tgClient.connect();
      client = tgClient;
      return client;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

async function getGroupEntity(channel = 'default') {
  if (entityCache.has(channel)) return entityCache.get(channel);
  const tgClient = await getClient();

  const rawId = await resolveRawGroupId(channel);
  if (!rawId) {
    throw new Error(`Telegram ${channel} channel is not configured yet.`);
  }
  try {
    // Support @username, t.me/link, or numeric chat/channel ID
    const target = /^-?\d+$/.test(rawId) ? bigInt(rawId) : rawId;
    const entity = await tgClient.getEntity(target);
    entityCache.set(channel, entity);
    return entity;
  } catch (err) {
    // Fallback: search dialogs by matching ID or title
    const dialogs = await tgClient.getDialogs({ limit: 100 });
    const normalized = rawId.toLowerCase();
    const match =
      dialogs.find((d) => {
        const idStr = d.id ? d.id.toString() : '';
        return (
          idStr === rawId ||
          idStr === rawId.replace(/^-100/, '') ||
          (d.title && d.title.toLowerCase() === normalized)
        );
      }) ||
      dialogs.find((d) => d.title && d.title.toLowerCase().startsWith(normalized));
    if (match && match.entity) {
      entityCache.set(channel, match.entity);
      return match.entity;
    }
    throw new Error(`Could not resolve Telegram group "${rawId}": ${err.message}`);
  }
}

function parseMediaMessage(msg) {
  if (!msg || !msg.media || !msg.media.document) return null;

  const doc = msg.media.document;
  const mimeType = doc.mimeType || '';
  const size = Number(doc.size || 0);
  const attrs = doc.attributes || [];

  let fileName = '';
  let isVideo = false;
  let duration = 0;

  for (const attr of attrs) {
    if (attr.className === 'DocumentAttributeFilename' && attr.fileName) {
      fileName = attr.fileName;
    }
    if (attr.className === 'DocumentAttributeVideo') {
      isVideo = true;
      duration = Number(attr.duration || 0);
    }
  }

  const lowerName = fileName.toLowerCase();
  const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
  const isVideoFile =
    isVideo ||
    mimeType.startsWith('video/') ||
    /\.(mp4|mkv|webm|mov|avi)$/i.test(lowerName);

  if (!isVideoFile && !isPdf) {
    // Also allow common study document formats
    const isStudyDoc = /\.(docx?|pptx?|xlsx?|txt)$/i.test(lowerName);
    if (!isStudyDoc) return null;
  }

  const category = isVideoFile ? 'video' : isPdf ? 'pdf' : 'document';
  const rawCaption = (msg.message || '').trim();
  const captionLines = rawCaption ? rawCaption.split('\n').map((l) => l.trim()).filter(Boolean) : [];
  const title =
    captionLines[0]?.slice(0, 120) ||
    fileName ||
    `${category.toUpperCase()} #${msg.id}`;
  const subCaption = captionLines.length > 1 ? captionLines.slice(1).join('\n') : '';

  return {
    id: msg.id,
    type: category,
    title,
    caption: subCaption,
    fileName,
    mimeType: mimeType || (isPdf ? 'application/pdf' : 'video/mp4'),
    size,
    duration,
    date: msg.date ? new Date(msg.date * 1000).toISOString() : null,
    hasThumb: Boolean(doc.thumbs && doc.thumbs.length > 0),
  };
}

async function getForumTopics({ channel = 'default', forceRefresh = false } = {}) {
  const cacheKey = `${channel}:topics`;
  const cached = feedCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const tgClient = await getClient();
  const entity = await getGroupEntity(channel);

  try {
    const res = await tgClient.invoke(
      new Api.channels.GetForumTopics({
        channel: entity,
        offsetDate: 0,
        offsetId: 0,
        offsetTopic: 0,
        limit: 100,
      })
    );

    const topics = (res.topics || [])
      .filter((t) => t && t.title)
      .map((t) => ({
        id: t.id,
        title: t.title,
        topMessage: t.topMessage || 0,
      }));

    const result = {
      groupTitle: entity.title || TELEGRAM_GROUP_ID,
      topics,
    };
    feedCache.set(cacheKey, { ts: Date.now(), data: result });
    return result;
  } catch (err) {
    // Group may not have Topics/Forum enabled
    return {
      groupTitle: entity.title || TELEGRAM_GROUP_ID,
      topics: [],
    };
  }
}

function sortMediaSequence(items) {
  // Exact Telegram top-to-bottom order (oldest message first -> newest message last)
  return [...items].sort((a, b) => a.id - b.id);
}

async function getGroupMedia({ channel = 'default', limit = 200, offsetId = 0, type = 'all', topicId = 0, forceRefresh = false } = {}) {
  const cacheKey = `${channel}:${limit}:${offsetId}:${type}:${topicId}`;
  const cached = feedCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const tgClient = await getClient();
  const entity = await getGroupEntity(channel);

  const isTopicQuery = Boolean(topicId && Number(topicId) > 0);
  const maxItems = isTopicQuery ? Math.min(limit, 500) : Math.min(limit, 100);

  const items = [];
  let currentOffset = offsetId ? Number(offsetId) : 0;
  let lastBatchCount = 0;
  let oldestMessageId = null;

  // Paginate through batches of 100 so all items in a subject topic are retrieved
  const maxRounds = isTopicQuery ? 6 : 2;
  for (let round = 0; round < maxRounds; round++) {
    const batchSize = 100;
    const queryOpts = {
      limit: batchSize,
      offsetId: currentOffset || undefined,
    };
    if (isTopicQuery) {
      queryOpts.replyTo = Number(topicId);
    }

    const messages = await tgClient.getMessages(entity, queryOpts);
    lastBatchCount = messages.length;
    if (messages.length === 0) break;

    for (const msg of messages) {
      oldestMessageId = msg.id;
      const parsed = parseMediaMessage(msg);
      if (!parsed) continue;
      if (type !== 'all' && parsed.type !== type) continue;
      items.push(parsed);
      if (items.length >= maxItems) break;
    }

    currentOffset = oldestMessageId;
    if (items.length >= maxItems || messages.length < batchSize) {
      break;
    }
  }

  // Put lectures in proper 1, 2, 3... sequence when viewing a subject topic
  const finalItems = isTopicQuery ? sortMediaSequence(items) : items;

  const result = {
    groupTitle: entity.title || TELEGRAM_GROUP_ID,
    items: finalItems,
    nextOffsetId: oldestMessageId,
    hasMore: !isTopicQuery && lastBatchCount === 100,
  };

  feedCache.set(cacheKey, { ts: Date.now(), data: result });
  return result;
}

async function streamMedia(messageId, req, res, channel = 'default') {
  const tgClient = await getClient();
  const entity = await getGroupEntity(channel);

  const msgs = await tgClient.getMessages(entity, { ids: [Number(messageId)] });
  const msg = msgs && msgs[0];
  if (!msg || !msg.media || !msg.media.document) {
    return res.status(404).json({ error: 'Media not found' });
  }

  const doc = msg.media.document;
  const totalSize = Number(doc.size || 0);
  let mimeType = doc.mimeType || 'application/octet-stream';

  let fileName = `media_${messageId}`;
  for (const attr of doc.attributes || []) {
    if (attr.className === 'DocumentAttributeFilename' && attr.fileName) {
      fileName = attr.fileName;
    }
  }
  if (fileName.toLowerCase().endsWith('.pdf')) {
    mimeType = 'application/pdf';
  }

  const isVideoStream = mimeType.startsWith('video/') || /\.(mp4|mkv|webm|mov|avi)$/i.test(fileName);
  // Block direct download or opening video stream URL directly in a browser tab
  if (isVideoStream && (req.query.download === '1' || (req.headers.accept && req.headers.accept.includes('text/html') && !req.headers.range))) {
    return res.status(403).json({ error: 'Video downloading is disabled.' });
  }

  const isDownload = !isVideoStream && req.query.download === '1';
  const disposition = isDownload ? 'attachment' : 'inline';

  const rangeHeader = req.headers.range;
  if (rangeHeader && totalSize > 0) {
    const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
    if (!match) {
      return res.status(416).set('Content-Range', `bytes */${totalSize}`).end();
    }

    const start = parseInt(match[1], 10);
    // Stream up to 2MB per range chunk for responsive seeking
    const maxChunk = 2 * 1024 * 1024;
    const requestedEnd = match[2] ? parseInt(match[2], 10) : start + maxChunk - 1;
    const end = Math.min(requestedEnd, totalSize - 1);

    if (start >= totalSize || start > end) {
      return res.status(416).set('Content-Range', `bytes */${totalSize}`).end();
    }

    const chunkLength = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${totalSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkLength,
      'Content-Type': mimeType,
      'Content-Disposition': `${disposition}; filename="${encodeURIComponent(fileName)}"`,
      'Cache-Control': 'public, max-age=3600',
    });

    // GramJS iterDownload requires offset aligned to 4096 bytes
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
      if (res.destroyed || res.writableEnded) break;

      let buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      if (skipBytes > 0) {
        if (buf.length <= skipBytes) {
          skipBytes -= buf.length;
          continue;
        }
        buf = buf.subarray(skipBytes);
        skipBytes = 0;
      }

      const remaining = chunkLength - sentBytes;
      if (buf.length > remaining) {
        buf = buf.subarray(0, remaining);
      }

      res.write(buf);
      sentBytes += buf.length;
      if (sentBytes >= chunkLength) break;
    }

    res.end();
    return;
  }

  // Full file stream (used by PDFs or direct downloads)
  res.writeHead(200, {
    'Accept-Ranges': 'bytes',
    'Content-Length': totalSize,
    'Content-Type': mimeType,
    'Content-Disposition': `${disposition}; filename="${encodeURIComponent(fileName)}"`,
    'Cache-Control': 'public, max-age=3600',
  });

  const iter = tgClient.iterDownload({
    file: msg.media,
    offset: bigInt(0),
    requestSize: 512 * 1024,
    fileSize: doc.size,
  });

  for await (const chunk of iter) {
    if (res.destroyed || res.writableEnded) break;
    res.write(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  res.end();
}

async function getThumbnail(messageId, res, channel = 'default') {
  const tgClient = await getClient();
  const entity = await getGroupEntity(channel);

  const msgs = await tgClient.getMessages(entity, { ids: [Number(messageId)] });
  const msg = msgs && msgs[0];
  if (!msg || !msg.media || !msg.media.document || !msg.media.document.thumbs?.length) {
    return res.status(404).end();
  }

  const buffer = await tgClient.downloadMedia(msg, { thumb: 0 });
  if (!buffer) return res.status(404).end();

  res.set('Content-Type', 'image/jpeg');
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(buffer);
}

module.exports = {
  isConfigured,
  clearChannelCache,
  getForumTopics,
  getGroupMedia,
  streamMedia,
  getThumbnail,
};
