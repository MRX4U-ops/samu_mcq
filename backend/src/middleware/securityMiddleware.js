const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const DEFAULT_ALLOWED_ORIGINS = [
  'https://mrx4u-ops.github.io',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  'http://localhost:8081',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
];

function getAllowedOrigins() {
  const extra = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

function isOriginAllowed(origin) {
  if (!origin) return true; // Native mobile apps (Expo/Android) and server-to-server calls
  const allowed = getAllowedOrigins();
  if (allowed.has(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.netlify\.app$/i.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error('CORS policy: Origin not allowed'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'user-id', 'x-user-id', 'x-webhook-signature', 'x-signature'],
  credentials: true,
  maxAge: 86400,
};

function keyByUserOrIp(req) {
  if (req.user?.id) return `u:${req.user.id}`;
  return ipKeyGenerator(req.ip || '127.0.0.1');
}

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

const mcqLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 90,
  keyGenerator: keyByUserOrIp,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many question requests. Please wait a moment before continuing.' },
});

const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  keyGenerator: keyByUserOrIp,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI rate limit reached. Please wait a few minutes.' },
});

const sessionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 240,
  keyGenerator: keyByUserOrIp,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many session requests. Please try again later.' },
});

const adminLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 250,
  keyGenerator: keyByUserOrIp,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Admin API rate limit exceeded.' },
});

module.exports = {
  corsOptions,
  isOriginAllowed,
  globalLimiter,
  mcqLimiter,
  aiLimiter,
  sessionLimiter,
  adminLimiter,
};
