const { TelegramClient, Api } = require('telegram');
const { StringSession } = require('telegram/sessions');
const { spawn } = require('child_process');
const http = require('http');
const bigInt = require('big-integer');
const {
  PORT,
  TELEGRAM_API_ID,
  TELEGRAM_API_HASH,
  TELEGRAM_SESSION_STRING,
  TELEGRAM_GROUP_ID,
  TELEGRAM_NOTES_GROUP_ID,
} = require('../config/env');
const paymentStore = require('./paymentStore');

let ffmpegPath = null;
try {
  ffmpegPath = require('ffmpeg-static');
} catch {
  ffmpegPath = null;
}

let activeTranscodes = 0;
const MAX_CONCURRENT_TRANSCODES = 2;

const QUALITY_PRESETS = {
  '144':  { height: 144,  vBitrate: '120k',  maxrate: '150k',  bufsize: '300k',  aBitrate: '48k',  ac: '1' },
  '240':  { height: 240,  vBitrate: '250k',  maxrate: '320k',  bufsize: '640k',  aBitrate: '64k',  ac: '2' },
  '360':  { height: 360,  vBitrate: '450k',  maxrate: '600k',  bufsize: '1200k', aBitrate: '96k',  ac: '2' },
  '480':  { height: 480,  vBitrate: '800k',  maxrate: '1000k', bufsize: '2000k', aBitrate: '96k',  ac: '2' },
  '720':  { height: 720,  vBitrate: '1500k', maxrate: '2000k', bufsize: '4000k', aBitrate: '128k', ac: '2' },
  '1024': { height: 1024, vBitrate: '2600k', maxrate: '3200k', bufsize: '6400k', aBitrate: '128k', ac: '2' },
};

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
  if (!msg || msg.action) return null;

  const rawCaption = (msg.message || '').trim();
  const captionLines = rawCaption ? rawCaption.split('\n').map((l) => l.trim()).filter(Boolean) : [];
  const dateIso = msg.date ? new Date(msg.date * 1000).toISOString() : null;

  // 1. Document / Video / PDF / PPT / DOCX / etc.
  if (msg.media && msg.media.document) {
    const doc = msg.media.document;
    const mimeType = doc.mimeType || '';
    const size = Number(doc.size || 0);
    const attrs = doc.attributes || [];

    let fileName = '';
    let isVideo = false;
    let isSticker = false;
    let duration = 0;

    for (const attr of attrs) {
      if (attr.className === 'DocumentAttributeFilename' && attr.fileName) {
        fileName = attr.fileName;
      }
      if (attr.className === 'DocumentAttributeVideo') {
        isVideo = true;
        duration = Number(attr.duration || 0);
      }
      if (attr.className === 'DocumentAttributeSticker') {
        isSticker = true;
      }
    }

    if (isSticker) return null;

    const lowerName = fileName.toLowerCase();
    const extMatch = lowerName.match(/\.([a-z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toUpperCase() : '';

    const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
    const isVideoFile =
      isVideo ||
      mimeType.startsWith('video/') ||
      /\.(mp4|mkv|webm|mov|avi)$/i.test(lowerName);
    const isImageFile =
      mimeType.startsWith('image/') ||
      /\.(jpe?g|png|gif|webp|bmp)$/i.test(lowerName);

    const category = isVideoFile
      ? 'video'
      : isPdf
        ? 'pdf'
        : isImageFile
          ? 'image'
          : 'document';

    const title =
      captionLines[0]?.slice(0, 120) ||
      fileName ||
      `${category.toUpperCase()} #${msg.id}`;
    const subCaption = captionLines.length > 1 ? captionLines.slice(1).join('\n') : '';

    return {
      id: msg.id,
      type: category,
      ext: ext || (isVideoFile ? 'VIDEO' : isPdf ? 'PDF' : isImageFile ? 'IMAGE' : 'FILE'),
      title,
      caption: subCaption,
      fileName,
      mimeType: mimeType || (isPdf ? 'application/pdf' : isVideoFile ? 'video/mp4' : 'application/octet-stream'),
      size,
      duration,
      date: dateIso,
      hasThumb: Boolean(doc.thumbs && doc.thumbs.length > 0),
    };
  }

  // 2. Telegram Photo
  if (msg.media && msg.media.photo) {
    const title = captionLines[0]?.slice(0, 120) || `Study Image #${msg.id}`;
    const subCaption = captionLines.length > 1 ? captionLines.slice(1).join('\n') : '';
    return {
      id: msg.id,
      type: 'image',
      ext: 'PHOTO',
      title,
      caption: subCaption,
      fileName: `photo_${msg.id}.jpg`,
      mimeType: 'image/jpeg',
      size: 0,
      duration: 0,
      date: dateIso,
      hasThumb: true,
    };
  }

  // 3. Text Note / Announcement
  if (rawCaption) {
    const title = captionLines[0]?.slice(0, 120) || `Note #${msg.id}`;
    const subCaption = captionLines.length > 1 ? captionLines.slice(1).join('\n') : '';
    return {
      id: msg.id,
      type: 'note',
      ext: 'NOTE',
      title,
      caption: subCaption,
      fullText: rawCaption,
      fileName: '',
      mimeType: 'text/plain',
      size: 0,
      duration: 0,
      date: dateIso,
      hasThumb: false,
    };
  }

  return null;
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
      if (type !== 'all') {
        if (type === 'note') {
          if (parsed.type !== 'note' && parsed.type !== 'image') continue;
        } else if (parsed.type !== type) {
          continue;
        }
      }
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
  if (!msg || !msg.media) {
    return res.status(404).json({ error: 'Media not found' });
  }

  if (msg.media.photo && !msg.media.document) {
    const buffer = await tgClient.downloadMedia(msg);
    if (!buffer) return res.status(404).json({ error: 'Image not found' });
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.set('Content-Type', 'image/jpeg');
    res.set('Content-Disposition', `${disposition}; filename="photo_${messageId}.jpg"`);
    res.set('Cache-Control', 'public, max-age=3600');
    return res.send(buffer);
  }

  if (!msg.media.document) {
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
  const lowerFile = fileName.toLowerCase();
  if (lowerFile.endsWith('.pdf')) {
    mimeType = 'application/pdf';
  } else if (lowerFile.endsWith('.pptx')) {
    mimeType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  } else if (lowerFile.endsWith('.ppt')) {
    mimeType = 'application/vnd.ms-powerpoint';
  } else if (lowerFile.endsWith('.docx')) {
    mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  } else if (lowerFile.endsWith('.doc')) {
    mimeType = 'application/msword';
  } else if (lowerFile.endsWith('.xlsx')) {
    mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  } else if (lowerFile.endsWith('.xls')) {
    mimeType = 'application/vnd.ms-excel';
  } else if (lowerFile.endsWith('.txt')) {
    mimeType = 'text/plain; charset=utf-8';
  }

  const isVideoStream = mimeType.startsWith('video/') || /\.(mp4|mkv|webm|mov|avi)$/i.test(fileName);
  // Block direct download or opening video stream URL directly in a browser tab
  if (isVideoStream && (req.query.download === '1' || (req.headers.accept && req.headers.accept.includes('text/html') && !req.headers.range))) {
    return res.status(403).json({ error: 'Video downloading is disabled.' });
  }

  const isDownload = !isVideoStream && req.query.download === '1';
  const disposition = isDownload ? 'attachment' : 'inline';

  const serveByteRange = async (inReq, outRes, fullRange = false) => {
    const rangeHeader = inReq.headers.range;
    if (rangeHeader && totalSize > 0) {
      const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
      if (!match) {
        return outRes.status(416).set('Content-Range', `bytes */${totalSize}`).end();
      }

      const start = parseInt(match[1], 10);
      const maxChunk = 4 * 1024 * 1024;
      const requestedEnd = match[2]
        ? parseInt(match[2], 10)
        : fullRange
          ? totalSize - 1
          : start + maxChunk - 1;
      const end = Math.min(requestedEnd, totalSize - 1);

      if (start >= totalSize || start > end) {
        return outRes.status(416).set('Content-Range', `bytes */${totalSize}`).end();
      }

      const chunkLength = end - start + 1;
      outRes.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkLength,
        'Content-Type': mimeType,
        'Content-Disposition': `${disposition}; filename="${encodeURIComponent(fileName)}"`,
        'Cache-Control': 'public, max-age=3600',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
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
        if (outRes.destroyed || outRes.writableEnded) break;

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

        outRes.write(buf);
        sentBytes += buf.length;
        if (sentBytes >= chunkLength) break;
      }

      if (!outRes.writableEnded) outRes.end();
      return;
    }

    outRes.writeHead(200, {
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
      if (outRes.destroyed || outRes.writableEnded) break;
      outRes.write(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    if (!outRes.writableEnded) outRes.end();
  };

  // Only run real-time ffmpeg transcoding when explicitly opted in via transcode=1;
  // otherwise always serve rock-solid HTTP 206 byte-range streams so seeking and 1h+ lectures never cut off.
  const requestedQuality = String(req.query.quality || '').replace(/p$/i, '').trim();
  const allowTranscode = req.query.transcode === '1';
  const preset = allowTranscode && isVideoStream ? QUALITY_PRESETS[requestedQuality] : null;
  if (preset && ffmpegPath && activeTranscodes < MAX_CONCURRENT_TRANSCODES) {
    const startSec = Math.max(0, Number(req.query.start) || 0);
    activeTranscodes += 1;

    // Ephemeral localhost-only byte-range server so ffmpeg can read moov atom & seek directly
    const internalServer = http.createServer((sReq, sRes) => {
      serveByteRange(sReq, sRes, true).catch((err) => {
        try {
          if (!sRes.headersSent) sRes.writeHead(500);
          if (!sRes.writableEnded) sRes.end();
        } catch {}
        console.warn('[telegramService] internal range error:', err.message);
      });
    });

    internalServer.on('error', (err) => {
      console.warn('[telegramService] internalServer error:', err.message);
    });

    try {
      await new Promise((resolve, reject) => {
        internalServer.once('error', reject);
        internalServer.listen(0, '127.0.0.1', resolve);
      });
    } catch (err) {
      activeTranscodes = Math.max(0, activeTranscodes - 1);
      try { internalServer.close(); } catch {}
      await serveByteRange(req, res);
      return;
    }

    const addr = internalServer.address();
    const internalUrl = `http://127.0.0.1:${addr.port}/video.mp4`;

    const ffArgs = [
      '-hide_banner',
      '-loglevel', 'error',
      ...(startSec > 0 ? ['-ss', String(startSec)] : []),
      '-i', internalUrl,
      '-vf', `scale=-2:${preset.height}`,
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-tune', 'zerolatency',
      '-x264-params', 'rc-lookahead=5:ref=1:bframes=0:scenecut=0',
      '-b:v', preset.vBitrate,
      '-maxrate', preset.maxrate,
      '-bufsize', preset.bufsize,
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', preset.aBitrate,
      '-ac', preset.ac,
      '-threads', '1',
      '-f', 'mp4',
      '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
      'pipe:1',
    ];

    const ff = spawn(ffmpegPath, ffArgs, { stdio: ['ignore', 'pipe', 'pipe'] });

    let sentAnyData = false;
    let stderrBuf = '';
    let cleaned = false;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      activeTranscodes = Math.max(0, activeTranscodes - 1);
      try {
        if (!ff.killed) ff.kill('SIGKILL');
      } catch {}
      try {
        internalServer.close();
      } catch {}
    };

    req.on('close', cleanup);
    res.on('close', cleanup);

    ff.stderr.on('data', (chunk) => {
      if (stderrBuf.length < 1024) stderrBuf += chunk.toString();
    });

    ff.stdout.on('data', (chunk) => {
      if (res.destroyed || res.writableEnded) {
        cleanup();
        return;
      }
      try {
        if (!sentAnyData) {
          sentAnyData = true;
          res.writeHead(200, {
            'Content-Type': 'video/mp4',
            'Cache-Control': 'no-store',
            'X-Stream-Quality': `${requestedQuality}p`,
          });
        }
        res.write(chunk);
      } catch {
        cleanup();
      }
    });

    ff.on('error', async (err) => {
      console.error('[telegramService] ffmpeg spawn error:', err.message);
      cleanup();
      if (!sentAnyData && !res.headersSent) {
        await serveByteRange(req, res).catch(() => {});
      } else if (!res.writableEnded) {
        res.end();
      }
    });

    ff.on('close', async (code) => {
      cleanup();
      if (!sentAnyData && !res.headersSent) {
        if (stderrBuf) {
          console.warn(`[telegramService] ffmpeg (${requestedQuality}p) fallback (${code}):`, stderrBuf.trim());
        }
        await serveByteRange(req, res).catch(() => {});
        return;
      }
      if (code && code !== 0 && stderrBuf) {
        console.warn(`[telegramService] ffmpeg (${requestedQuality}p) exited ${code}:`, stderrBuf.trim());
      }
      if (!res.writableEnded) res.end();
    });
    return;
  }

  await serveByteRange(req, res);
}

async function getThumbnail(messageId, res, channel = 'default') {
  const tgClient = await getClient();
  const entity = await getGroupEntity(channel);

  const msgs = await tgClient.getMessages(entity, { ids: [Number(messageId)] });
  const msg = msgs && msgs[0];
  if (!msg || !msg.media) {
    return res.status(404).end();
  }

  if (msg.media.photo && !msg.media.document) {
    const buffer = await tgClient.downloadMedia(msg);
    if (!buffer) return res.status(404).end();
    res.set('Content-Type', 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=86400');
    return res.send(buffer);
  }

  if (!msg.media.document || !msg.media.document.thumbs?.length) {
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
  getClient,
  getGroupEntity,
  getForumTopics,
  getGroupMedia,
  streamMedia,
  getThumbnail,
};
