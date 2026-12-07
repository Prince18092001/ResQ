require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const { connectDB } = require('./config/db');
const { seedIfEmpty } = require('./seed/seedData');
const { getVisionClassifier } = require('./services/aiCoordinator');

const authRoutes = require('./routes/authRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const resourceRoutes = require('./routes/resourceRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

const app = express();
const server = http.createServer(app);

const rawClientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = new Set([
  ...rawClientUrls,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

function corsOriginCheck(origin, callback) {
  if (!origin) return callback(null, true);
  const cleanOrigin = origin.replace(/\/+$/, '');
  if (allowedOrigins.has(cleanOrigin) || /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(cleanOrigin)) {
    return callback(null, true);
  }
  return callback(new Error(`CORS blocked for origin: ${origin}`));
}

const io = new Server(server, {
  cors: {
    origin: corsOriginCheck,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

app.set('io', io);

app.use(
  cors({
    origin: corsOriginCheck,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'ResQ Emergency Coordination API', health: '/api/health' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'ResQ Emergency Coordination API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/analytics', analyticsRoutes);

io.on('connection', (socket) => {
  console.log(`[Socket.IO] Client connected: ${socket.id}`);
  socket.on('disconnect', () => {
    console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB();
    await seedIfEmpty();
    server.listen(PORT, () => {
      console.log(`[Server] ResQ Backend running on http://localhost:${PORT}`);
      // Warm up local CLIP Vision AI in background so first photo analysis is fast
      getVisionClassifier();
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  }
}

start();
