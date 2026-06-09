import { Router, Request, Response } from 'express';
import { authMiddleware, requireAdmin } from '../middleware/auth';
import { performanceMonitor } from '../services/performanceMonitor';
import { cacheWarmer } from '../services/cacheWarmer';
import { realTimeSync } from '../services/realTimeSync';

const router = Router();

router.use(authMiddleware);
router.use(requireAdmin);

router.get('/metrics/current', (_req: Request, res: Response, next) => {
  try {
    const metrics = performanceMonitor.getCurrentMetrics();
    res.json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/metrics/history', (req: Request, res: Response, next) => {
  try {
    const limit = parseInt(req.query.limit as string) || 60;
    const metrics = performanceMonitor.getMetricsHistory(limit);
    res.json({
      success: true,
      data: metrics,
      count: metrics.length,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/metrics/socket', (_req: Request, res: Response, next) => {
  try {
    const metrics = performanceMonitor.getSocketMetrics();
    res.json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/slow-queries', (req: Request, res: Response, next) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const queries = performanceMonitor.getSlowQueries(limit);
    res.json({
      success: true,
      data: queries,
      count: queries.length,
      threshold: 100,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/stats', (_req: Request, res: Response, next) => {
  try {
    const stats = performanceMonitor.getStats();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/report', (_req: Request, res: Response, next) => {
  try {
    const report = performanceMonitor.generateReport();
    res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/cache/stats', (_req: Request, res: Response, next) => {
  try {
    cacheWarmer.getCacheStats().then(stats => {
      res.json({
        success: true,
        data: stats,
      });
    }).catch(next);
  } catch (error) {
    next(error);
  }
});

router.post('/cache/warmup', (req: Request, res: Response, next) => {
  try {
    const config = req.body;
    cacheWarmer.warmup(config).then(stats => {
      res.json({
        success: true,
        message: 'Cache warmup completed',
        data: stats,
      });
    }).catch(next);
  } catch (error) {
    next(error);
  }
});

router.delete('/cache/invalidate', (req: Request, res: Response, next) => {
  try {
    const pattern = req.body.pattern || '*';
    cacheWarmer.invalidateCache(pattern).then(count => {
      res.json({
        success: true,
        message: `Invalidated ${count} cache keys`,
        count,
      });
    }).catch(next);
  } catch (error) {
    next(error);
  }
});

router.get('/sync/stats', (_req: Request, res: Response, next) => {
  try {
    const stats = realTimeSync.getStats();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/sync/diagnostics', (_req: Request, res: Response, next) => {
  try {
    const diagnostics = realTimeSync.getDiagnostics();
    res.json({
      success: true,
      data: diagnostics,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/sync/online-users', (_req: Request, res: Response, next) => {
  try {
    const users = realTimeSync.getOnlineUsers();
    res.json({
      success: true,
      data: users,
      count: users.length,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/sync/rooms', (_req: Request, res: Response, next) => {
  try {
    const rooms = realTimeSync.getActiveRooms();
    res.json({
      success: true,
      data: rooms,
      count: rooms.length,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/monitor/start', (_req: Request, res: Response, next) => {
  try {
    performanceMonitor.start();
    res.json({
      success: true,
      message: 'Performance monitoring started',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/monitor/stop', (_req: Request, res: Response, next) => {
  try {
    performanceMonitor.stop();
    res.json({
      success: true,
      message: 'Performance monitoring stopped',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/monitor/reset', (_req: Request, res: Response, next) => {
  try {
    performanceMonitor.reset();
    realTimeSync.resetStats();
    res.json({
      success: true,
      message: 'Performance stats reset',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/overview', async (_req: Request, res: Response, next) => {
  try {
    const [currentMetrics, cacheStats, syncStats, perfReport] = await Promise.all([
      performanceMonitor.getCurrentMetrics(),
      cacheWarmer.getCacheStats(),
      realTimeSync.getStats(),
      performanceMonitor.generateReport(),
    ]);

    res.json({
      success: true,
      data: {
        server: {
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          cpu: process.cpuUsage(),
        },
        metrics: currentMetrics,
        cache: cacheStats,
        sync: syncStats,
        report: perfReport,
        onlineUsers: realTimeSync.getOnlineUsers().length,
        activeRooms: realTimeSync.getActiveRooms().length,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
