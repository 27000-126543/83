import rateLimit from 'express-rate-limit';
import { config } from '../config';

export const apiLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: '请求过于频繁，请稍后再试',
    status: 429,
  },
  keyGenerator: (req) => {
    return req.ip || req.socket.remoteAddress || 'unknown';
  },
  skip: (req) => {
    if (config.nodeEnv === 'development') {
      return req.path.startsWith('/health');
    }
    return false;
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: '登录尝试次数过多，请15分钟后再试',
    status: 429,
  },
});

export const battleLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: '比赛操作过于频繁',
    status: 429,
  },
});

export default {
  apiLimiter,
  authLimiter,
  battleLimiter,
};
