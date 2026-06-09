import { cacheGet, cacheSet } from '../database';
import User from '../models/User';
import MagicBook from '../models/MagicBook';
import Library from '../models/Library';
import Guild from '../models/Guild';
import QuestionBank from '../models/QuestionBank';
import { CONFIG } from '../config';

export interface WarmupConfig {
  enableUserCache?: boolean;
  enableBookCache?: boolean;
  enableLibraryCache?: boolean;
  enableGuildCache?: boolean;
  enableQuestionCache?: boolean;
  enableLeaderboardCache?: boolean;
  batchSize?: number;
  maxUsers?: number;
  maxBooks?: number;
}

export interface WarmupStats {
  usersCached: number;
  booksCached: number;
  librariesCached: number;
  guildsCached: number;
  questionsCached: number;
  leaderboardsCached: number;
  totalTime: number;
  errors: string[];
}

class CacheWarmer {
  private isWarming = false;
  private warmupInterval: NodeJS.Timeout | null = null;
  private defaultConfig: WarmupConfig = {
    enableUserCache: true,
    enableBookCache: true,
    enableLibraryCache: true,
    enableGuildCache: true,
    enableQuestionCache: true,
    enableLeaderboardCache: true,
    batchSize: 100,
    maxUsers: 1000,
    maxBooks: 5000,
  };

  async warmup(config: WarmupConfig = {}): Promise<WarmupStats> {
    if (this.isWarming) {
      throw new Error('Cache warmup already in progress');
    }

    this.isWarming = true;
    const startTime = Date.now();
    const stats: WarmupStats = {
      usersCached: 0,
      booksCached: 0,
      librariesCached: 0,
      guildsCached: 0,
      questionsCached: 0,
      leaderboardsCached: 0,
      totalTime: 0,
      errors: [],
    };

    const fullConfig = { ...this.defaultConfig, ...config };

    try {
      console.log('🔥 开始缓存预热...');

      if (fullConfig.enableQuestionCache) {
        await this.warmupQuestions(stats);
      }

      if (fullConfig.enableUserCache) {
        await this.warmupActiveUsers(stats, fullConfig);
      }

      if (fullConfig.enableBookCache) {
        await this.warmupPopularBooks(stats, fullConfig);
      }

      if (fullConfig.enableLibraryCache) {
        await this.warmupTopLibraries(stats);
      }

      if (fullConfig.enableGuildCache) {
        await this.warmupTopGuilds(stats);
      }

      if (fullConfig.enableLeaderboardCache) {
        await this.warmupLeaderboards(stats);
      }

      stats.totalTime = Date.now() - startTime;
      console.log(`✅ 缓存预热完成，耗时 ${stats.totalTime}ms`);
      console.log(`📊 预热统计:`, {
        users: stats.usersCached,
        books: stats.booksCached,
        libraries: stats.librariesCached,
        guilds: stats.guildsCached,
        questions: stats.questionsCached,
      });

    } catch (error: any) {
      console.error('❌ 缓存预热失败:', error);
      stats.errors.push(error.message);
    } finally {
      this.isWarming = false;
    }

    return stats;
  }

  private async warmupQuestions(stats: WarmupStats) {
    try {
      const questions = await QuestionBank.find({ isActive: true }).lean();
      console.log(`📚 预加载 ${questions.length} 道题目...`);

      const cachePromises = questions.map(async (q) => {
        try {
          const key = `question:${q.id}`;
          await cacheSet(key, q, CONFIG.CACHE_TTL_LONG);
        } catch (error) {
          // Ignore individual cache errors
        }
      });

      await Promise.all(cachePromises);
      stats.questionsCached = questions.length;
    } catch (error: any) {
      stats.errors.push(`Questions: ${error.message}`);
    }
  }

  private async warmupActiveUsers(stats: WarmupStats, config: WarmupConfig) {
    try {
      const users = await User.find({ isOnline: true })
        .sort({ level: -1 })
        .limit(config.maxUsers || 1000)
        .lean();

      console.log(`👥 预加载 ${users.length} 个活跃用户...`);

      for (let i = 0; i < users.length; i += config.batchSize!) {
        const batch = users.slice(i, i + config.batchSize!);
        const cachePromises = batch.map(async (user) => {
          try {
            const key = `user:${user._id}`;
            await cacheSet(key, user, CONFIG.CACHE_TTL_MEDIUM);
          } catch (error) {
            // Ignore
          }
        });
        await Promise.all(cachePromises);
        stats.usersCached += batch.length;
        await this.delay(100);
      }
    } catch (error: any) {
      stats.errors.push(`Users: ${error.message}`);
    }
  }

  private async warmupPopularBooks(stats: WarmupStats, config: WarmupConfig) {
    try {
      const books = await MagicBook.find({ isFragment: false, isBorrowed: false })
        .sort({ knowledgeValue: -1 })
        .limit(config.maxBooks || 5000)
        .lean();

      console.log(`📖 预加载 ${books.length} 本热门书籍...`);

      for (let i = 0; i < books.length; i += config.batchSize!) {
        const batch = books.slice(i, i + config.batchSize!);
        const cachePromises = batch.map(async (book) => {
          try {
            const key = `book:${book._id}`;
            await cacheSet(key, book, CONFIG.CACHE_TTL_LONG);
          } catch (error) {
            // Ignore
          }
        });
        await Promise.all(cachePromises);
        stats.booksCached += batch.length;
        await this.delay(50);
      }
    } catch (error: any) {
      stats.errors.push(`Books: ${error.message}`);
    }
  }

  private async warmupTopLibraries(stats: WarmupStats) {
    try {
      const libraries = await Library.find()
        .sort({ rating: -1, totalKnowledge: -1 })
        .limit(100)
        .lean();

      console.log(`🏛️  预加载 ${libraries.length} 个顶级图书馆...`);

      const cachePromises = libraries.map(async (lib) => {
        try {
          const key = `library:${lib._id}`;
          await cacheSet(key, lib, CONFIG.CACHE_TTL_MEDIUM);
        } catch (error) {
          // Ignore
        }
      });

      await Promise.all(cachePromises);
      stats.librariesCached = libraries.length;
    } catch (error: any) {
      stats.errors.push(`Libraries: ${error.message}`);
    }
  }

  private async warmupTopGuilds(stats: WarmupStats) {
    try {
      const guilds = await Guild.find()
        .sort({ level: -1, experience: -1 })
        .limit(50)
        .lean();

      console.log(`⚔️  预加载 ${guilds.length} 个顶级公会...`);

      const cachePromises = guilds.map(async (guild) => {
        try {
          const key = `guild:${guild._id}`;
          await cacheSet(key, guild, CONFIG.CACHE_TTL_MEDIUM);
        } catch (error) {
          // Ignore
        }
      });

      await Promise.all(cachePromises);
      stats.guildsCached = guilds.length;
    } catch (error: any) {
      stats.errors.push(`Guilds: ${error.message}`);
    }
  }

  private async warmupLeaderboards(stats: WarmupStats) {
    try {
      console.log('🏆 预加载排行榜数据...');

      const types = ['players:overall', 'players:knowledge', 'players:competition', 'guilds', 'libraries'];
      const cachePromises = types.map(async (type) => {
        try {
          const key = `leaderboard:${type}`;
          const data = await this.getLeaderboardData(type);
          if (data) {
            await cacheSet(key, data, CONFIG.CACHE_TTL_SHORT);
          }
        } catch (error) {
          // Ignore
        }
      });

      await Promise.all(cachePromises);
      stats.leaderboardsCached = types.length;
    } catch (error: any) {
      stats.errors.push(`Leaderboards: ${error.message}`);
    }
  }

  private async getLeaderboardData(type: string): Promise<any[] | null> {
    return null;
  }

  async scheduleAutoWarmup(intervalMs: number = 3600000) {
    if (this.warmupInterval) {
      clearInterval(this.warmupInterval);
    }

    this.warmupInterval = setInterval(async () => {
      if (!this.isWarming) {
        await this.warmup();
      }
    }, intervalMs);

    console.log(`⏰ 自动缓存预热已启动，间隔 ${intervalMs / 1000} 秒`);
  }

  stopAutoWarmup() {
    if (this.warmupInterval) {
      clearInterval(this.warmupInterval);
      this.warmupInterval = null;
      console.log('🛑 自动缓存预热已停止');
    }
  }

  async invalidateCache(pattern: string): Promise<number> {
    const keys = await this.scanKeys(pattern);
    if (keys.length === 0) return 0;

    const redis = await import('../database').then(m => m.getRedisClient());
    await redis.del(keys);
    console.log(`🗑️  已清除 ${keys.length} 个缓存键`);
    return keys.length;
  }

  private async scanKeys(pattern: string): Promise<string[]> {
    const redis = await import('../database').then(m => m.getRedisClient());
    const keys: string[] = [];
    let cursor = '0';

    do {
      const [newCursor, batch] = await redis.scan(cursor, { MATCH: pattern, COUNT: 1000 });
      cursor = newCursor;
      keys.push(...batch);
    } while (cursor !== '0');

    return keys;
  }

  async getCacheStats() {
    const redis = await import('../database').then(m => m.getRedisClient());
    const info = await redis.info();

    const stats: Record<string, string> = {};
    info.split('\r\n').forEach(line => {
      if (line && !line.startsWith('#') && line.includes(':')) {
        const [key, value] = line.split(':');
        stats[key] = value;
      }
    });

    return {
      usedMemory: stats.used_memory_human || '0B',
      connectedClients: stats.connected_clients || '0',
      totalCommandsProcessed: stats.total_commands_processed || '0',
      instantaneousOps: stats.instantaneous_ops_per_sec || '0',
      keyspaceHits: stats.keyspace_hits || '0',
      keyspaceMisses: stats.keyspace_misses || '0',
      hitRate: this.calculateHitRate(stats),
      evictedKeys: stats.evicted_keys || '0',
      dbSize: await redis.dbsize(),
    };
  }

  private calculateHitRate(stats: Record<string, string>): string {
    const hits = parseInt(stats.keyspace_hits || '0');
    const misses = parseInt(stats.keyspace_misses || '0');
    const total = hits + misses;
    if (total === 0) return '0%';
    return ((hits / total) * 100).toFixed(2) + '%';
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  get isWarmupInProgress(): boolean {
    return this.isWarming;
  }
}

export const cacheWarmer = new CacheWarmer();

export default cacheWarmer;
