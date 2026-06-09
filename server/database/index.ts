import mongoose from 'mongoose';
import { config } from '../config';
import { createClient, RedisClientType } from 'redis';

let mongoConnection: typeof mongoose | null = null;
let redisClient: RedisClientType | null = null;

export const connectMongoDB = async (): Promise<typeof mongoose> => {
  if (mongoConnection) {
    return mongoConnection;
  }

  try {
    mongoose.set('strictQuery', false);
    mongoConnection = await mongoose.connect(config.mongodbUri, {
      maxPoolSize: 50,
      minPoolSize: 10,
      socketTimeoutMS: 45000,
      serverSelectionTimeoutMS: 5000,
      heartbeatFrequencyMS: 10000,
    });

    console.log('📦 MongoDB connected successfully');
    return mongoConnection;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    throw error;
  }
};

export const disconnectMongoDB = async (): Promise<void> => {
  if (mongoConnection) {
    await mongoose.disconnect();
    mongoConnection = null;
    console.log('📦 MongoDB disconnected');
  }
};

export const connectRedis = async (): Promise<RedisClientType> => {
  if (redisClient && redisClient.isOpen) {
    return redisClient;
  }

  try {
    redisClient = createClient({
      url: config.redisUrl,
      socket: {
        reconnectStrategy: (retries) => Math.min(retries * 50, 1000),
      },
    });

    redisClient.on('error', (err) => {
      console.error('❌ Redis Client Error:', err);
    });

    redisClient.on('connect', () => {
      console.log('🔴 Redis connected successfully');
    });

    redisClient.on('reconnecting', () => {
      console.log('🔴 Redis reconnecting...');
    });

    await redisClient.connect();
    return redisClient;
  } catch (error) {
    console.error('❌ Redis connection error:', error);
    throw error;
  }
};

export const disconnectRedis = async (): Promise<void> => {
  if (redisClient && redisClient.isOpen) {
    await redisClient.quit();
    redisClient = null;
    console.log('🔴 Redis disconnected');
  }
};

export const getRedisClient = (): RedisClientType => {
  if (!redisClient || !redisClient.isOpen) {
    throw new Error('Redis client is not connected');
  }
  return redisClient;
};

export const cacheSet = async (
  key: string,
  value: unknown,
  ttl: number = config.redisCacheTtl
): Promise<void> => {
  const client = getRedisClient();
  await client.setEx(key, ttl, JSON.stringify(value));
};

export const cacheGet = async <T>(key: string): Promise<T | null> => {
  const client = getRedisClient();
  const value = await client.get(key);
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};

export const cacheDel = async (key: string): Promise<void> => {
  const client = getRedisClient();
  await client.del(key);
};

export const cacheIncr = async (key: string, amount: number = 1): Promise<number> => {
  const client = getRedisClient();
  return client.incrBy(key, amount);
};

export const cacheZAdd = async (
  key: string,
  score: number,
  member: string
): Promise<number> => {
  const client = getRedisClient();
  return client.zAdd(key, { score, value: member });
};

export const cacheZRange = async (
  key: string,
  start: number,
  end: number,
  withScores: boolean = false
): Promise<string[]> => {
  const client = getRedisClient();
  return client.zRange(key, start, end, {
    reverse: true,
    withScores: withScores,
  } as any);
};

export const publish = async (channel: string, message: unknown): Promise<number> => {
  const client = getRedisClient();
  return client.publish(channel, JSON.stringify(message));
};

export default {
  connectMongoDB,
  disconnectMongoDB,
  connectRedis,
  disconnectRedis,
  getRedisClient,
  cacheSet,
  cacheGet,
  cacheDel,
  cacheIncr,
  cacheZAdd,
  cacheZRange,
  publish,
};
