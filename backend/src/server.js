const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const http = require('http');
const socketIo = require('socket.io');
const { PORT } = require('./config/env');
const socketService = require('./services/socketService');

// Route Imports
const academicRoutes = require('./routes/academicRoutes');
const aiRoutes = require('./routes/aiRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const battleRoutes = require('./routes/battleRoutes');
const userRoutes = require('./routes/userRoutes');
const supportRoutes = require('./routes/supportRoutes');
const adminRoutes = require('./routes/adminRoutes');
const telegramRoutes = require('./routes/telegramRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const notificationService = require('./services/notificationService');
const clinicalCaseRoutes = require('./routes/clinicalCaseRoutes');
const clinicalCaseStore = require('./services/clinicalCaseStore');
const communityRoutes = require('./routes/communityRoutes');
const leaderboardRoutes = require('./routes/leaderboardRoutes');
const drugRoutes = require('./routes/drugRoutes');
const bookmarkRoutes = require('./routes/bookmarkRoutes');
const libraryRoutes = require('./routes/libraryRoutes');
const learningRoutes = require('./routes/learningRoutes');
const lectureMcqRoutes = require('./routes/lectureMcqRoutes');
const resumeRoutes = require('./routes/resumeRoutes');

const {
  corsOptions,
  isOriginAllowed,
  globalLimiter,
  aiLimiter,
  adminLimiter,
} = require('./middleware/securityMiddleware');

// Initialize Express app
const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);
server.requestTimeout = 30000;
server.headersTimeout = 35000;

const io = socketIo(server, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error('CORS policy: Origin not allowed'));
    },
    credentials: true,
  },
});

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  hsts: { maxAge: 31536000, includeSubDomains: true },
}));
app.use(cors(corsOptions));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/api', globalLimiter);
app.use('/api/ai', express.json({ limit: '10mb' }), aiLimiter);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ limit: '2mb', extended: true }));

// Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'SAMU MCQs API is running (Free Production Mode)',
    status: 'online',
    db: 'Supabase/Postgres'
  });
});

app.use('/api/ai', aiRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/battle', battleRoutes);
app.use('/api/users', userRoutes);
app.use('/api/bookmarks', bookmarkRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/learning', learningRoutes);
app.use('/api/lecture-mcqs', lectureMcqRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/admin', adminLimiter, adminRoutes);
app.use('/api/telegram', telegramRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/clinical-cases', clinicalCaseRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/drugs', drugRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api', academicRoutes);

// Global Error Handler (no stack/internal detail leakage)
app.use((err, req, res, next) => {
  console.error('[Server Error]', err.message);
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload too large' });
  }
  if (err.message && err.message.startsWith('CORS policy:')) {
    return res.status(403).json({ error: err.message });
  }
  res.status(err.status || 500).json({ error: 'Internal Server Error' });
});

// Socket.io initialization
socketService(io);

// Start server
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 SAMU MCQs Backend running on port ${PORT}`);
  notificationService.startScheduler();
  clinicalCaseStore.startScheduler();
});
