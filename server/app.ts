import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config';
import { apiLimiter } from './middleware/rateLimiter';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { socketAuthMiddleware } from './middleware/auth';
import { performanceMonitor } from './services/performanceMonitor';
import { realTimeSync } from './services/realTimeSync';
import authRoutes from './routes/auth';
import userRoutes from './routes/user';
import libraryRoutes from './routes/library';
import bookRoutes from './routes/book';
import battleRoutes from './routes/battle';
import tradeRoutes from './routes/trade';
import guildRoutes from './routes/guild';
import dailyRoutes from './routes/daily';
import leaderboardRoutes from './routes/leaderboard';
import reportRoutes from './routes/report';
import performanceRoutes from './routes/performance';
import socketHandler from './sockets';

const app = express();
const server = http.createServer(app);

const io = new SocketIOServer(server, {
  cors: {
    origin: config.socketCorsOrigin,
    credentials: true,
  },
  transports: ['websocket', 'polling'],
  pingTimeout: 30000,
  pingInterval: 25000,
  maxHttpBufferSize: 1e6,
});

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https:"],
      imgSrc: ["'self'", "data:", "https:", "http:"],
      connectSrc: ["'self'", "wss:", "ws:", "http:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

app.use(compression({
  level: 6,
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  },
}));

app.use(cors({
  origin: config.socketCorsOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use((req, res, next) => {
  const startTime = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const isError = res.statusCode >= 400;
    performanceMonitor.recordRequest(duration, isError);
    
    global.onlineUserCount = realTimeSync.getOnlineUsers().length;
  });
  next();
});

app.use(apiLimiter);

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/libraries', libraryRoutes);
app.use('/api/books', bookRoutes);
app.use('/api/battles', battleRoutes);
app.use('/api/trades', tradeRoutes);
app.use('/api/guilds', guildRoutes);
app.use('/api/daily', dailyRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/performance', performanceRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

io.use(socketAuthMiddleware);

realTimeSync.init(io);

io.on('connection', (socket) => {
  socketHandler(io, socket);
});

export { app, server, io };
export default app;
