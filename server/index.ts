import { server } from './app';
import { config } from './config';
import { connectMongoDB, connectRedis, disconnectMongoDB, disconnectRedis } from './database';
import { scheduleDailyEvents, scheduleWeeklyCompetitions, scheduleWeeklyReports, scheduleLeaderboardUpdates } from './scheduler';
import { cacheWarmer } from './services/cacheWarmer';
import { performanceMonitor } from './services/performanceMonitor';

const gracefulShutdown = async (signal: string): Promise<void> => {
  console.log(`\n收到 ${signal} 信号，正在优雅关闭...`);
  
  try {
    server.close(() => {
      console.log('HTTP服务器已关闭');
    });

    await disconnectMongoDB();
    await disconnectRedis();
    
    console.log('所有连接已关闭，应用程序退出');
    process.exit(0);
  } catch (error) {
    console.error('关闭过程中发生错误:', error);
    process.exit(1);
  }
};

const startServer = async (): Promise<void> => {
  try {
    await connectMongoDB();
    await connectRedis();

    scheduleDailyEvents();
    scheduleWeeklyCompetitions();
    scheduleWeeklyReports();
    scheduleLeaderboardUpdates();

    server.listen(config.port, async () => {
      console.log(`
🚀 魔法图书馆系统已启动！
📡 服务器运行在: http://localhost:${config.port}
🔌 WebSocket: ws://localhost:${config.port}
🌍 环境: ${config.nodeEnv}
📅 启动时间: ${new Date().toLocaleString('zh-CN')}
      `);

      if (config.enableCache && config.nodeEnv !== 'test') {
        console.log('🔥 正在进行缓存预热...');
        try {
          await cacheWarmer.warmup({
            enableLeaderboardCache: false,
          });
          cacheWarmer.scheduleAutoWarmup(3600000);
          console.log('✅ 缓存预热完成');
        } catch (error) {
          console.warn('⚠️  缓存预热失败，不影响系统运行:', error);
        }
      }

      setInterval(() => {
        const metrics = performanceMonitor.getCurrentMetrics();
        if (metrics) {
          global.activeBattleCount = global.activeBattleCount || 0;
          global.cacheHitRate = global.cacheHitRate || 0;
        }
      }, 5000);
    });

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    
    process.on('uncaughtException', (error) => {
      console.error('未捕获的异常:', error);
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('未处理的Promise拒绝:', { reason, promise });
    });

  } catch (error) {
    console.error('服务器启动失败:', error);
    process.exit(1);
  }
};

startServer();
