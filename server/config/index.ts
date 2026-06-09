import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/magic-library',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  
  jwtSecret: process.env.JWT_SECRET || 'development-secret-key-change-in-production',
  jwtExpire: process.env.JWT_EXPIRE || '7d',
  
  socketCorsOrigin: process.env.SOCKET_IO_CORS_ORIGIN || 'http://localhost:5173',
  
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '1000', 10),
  
  redisCacheTtl: parseInt(process.env.REDIS_CACHE_TTL || '3600', 10),
  matchmakingTimeout: parseInt(process.env.MATCHMAKING_TIMEOUT || '30000', 10),
  concurrentBattlesLimit: parseInt(process.env.CONCURRENT_BATTLES_LIMIT || '500', 10),
  
  enableCache: process.env.ENABLE_CACHE !== 'false',
  CACHE_TTL_SHORT: parseInt(process.env.CACHE_TTL_SHORT || '60', 10),
  CACHE_TTL_MEDIUM: parseInt(process.env.CACHE_TTL_MEDIUM || '300', 10),
  CACHE_TTL_LONG: parseInt(process.env.CACHE_TTL_LONG || '3600', 10),
  
  minPriceRatio: parseFloat(process.env.MIN_PRICE_RATIO || '0.5'),
  maxPriceRatio: parseFloat(process.env.MAX_PRICE_RATIO || '2.0'),
  priceHistoryDays: parseInt(process.env.PRICE_HISTORY_DAYS || '7', 10),
  
  matchKnowledgeRange: parseFloat(process.env.MATCH_KNOWLEDGE_RANGE || '0.3'),
  weeklyCompetitionDay: parseInt(process.env.WEEKLY_COMPETITION_DAY || '6', 10),
  weeklyCompetitionHour: parseInt(process.env.WEEKLY_COMPETITION_HOUR || '20', 10),
  
  timezone: process.env.TIMEZONE || 'Asia/Shanghai',
  enableScheduler: process.env.ENABLE_SCHEDULER !== 'false',
};

export const ELEMENT_TYPES = ['fire', 'ice', 'lightning', 'earth', 'wind', 'light', 'dark', 'arcane'] as const;
export type ElementType = typeof ELEMENT_TYPES[number];

export const RARITY_TYPES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const;
export type RarityType = typeof RARITY_TYPES[number];

export const LIBRARY_STYLES = ['classical', 'mystical'] as const;
export type LibraryStyle = typeof LIBRARY_STYLES[number];

export const ROLE_TYPES = ['curator', 'librarian', 'member'] as const;
export type RoleType = typeof ROLE_TYPES[number];

export const RARITY_MULTIPLIERS: Record<RarityType, number> = {
  common: 1,
  uncommon: 1.5,
  rare: 2.5,
  epic: 4,
  legendary: 7,
  mythic: 12,
};

export const ELEMENT_BONUSES: Record<ElementType, number> = {
  fire: 1.1,
  ice: 1.05,
  lightning: 1.15,
  earth: 1.08,
  wind: 1.03,
  light: 1.12,
  dark: 1.1,
  arcane: 1.2,
};

export const CONFIG = config;
export default config;
