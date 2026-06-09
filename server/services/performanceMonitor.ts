import { EventEmitter } from 'events';

export interface PerformanceMetrics {
  timestamp: number;
  cpuUsage: number;
  memoryUsage: number;
  activeConnections: number;
  activeBattles: number;
  avgResponseTime: number;
  requestsPerSecond: number;
  errorRate: number;
  cacheHitRate: number;
  dbQueryTime: number;
  dbConnections: number;
  redisConnections: number;
  onlineUsers: number;
}

export interface SlowQueryLog {
  query: string;
  duration: number;
  timestamp: number;
  collection: string;
  userId?: string;
}

export interface SocketMetrics {
  totalConnections: number;
  activeConnections: number;
  messagesPerSecond: number;
  avgLatency: number;
  disconnectsPerMinute: number;
}

class PerformanceMonitor extends EventEmitter {
  private metrics: PerformanceMetrics[] = [];
  private slowQueries: SlowQueryLog[] = [];
  private socketMetrics: SocketMetrics = {
    totalConnections: 0,
    activeConnections: 0,
    messagesPerSecond: 0,
    avgLatency: 0,
    disconnectsPerMinute: 0,
  };
  private requestCount = 0;
  private errorCount = 0;
  private lastResetTime = Date.now();
  private responseTimes: number[] = [];
  private maxMetricsHistory = 1440;
  private maxSlowQueryHistory = 1000;
  private slowQueryThreshold = 100;
  private isCollecting = true;

  constructor() {
    super();
    this.startMetricsCollection();
  }

  private startMetricsCollection() {
    setInterval(() => {
      if (!this.isCollecting) return;
      this.collectMetrics();
    }, 5000);

    setInterval(() => {
      if (!this.isCollecting) return;
      this.resetRequestCounters();
    }, 1000);
  }

  private async collectMetrics() {
    try {
      const now = Date.now();
      const elapsed = (now - this.lastResetTime) / 1000;

      const metrics: PerformanceMetrics = {
        timestamp: now,
        cpuUsage: process.cpuUsage().user / 1000000,
        memoryUsage: process.memoryUsage().heapUsed / 1024 / 1024,
        activeConnections: this.socketMetrics.activeConnections,
        activeBattles: global.activeBattleCount || 0,
        avgResponseTime: this.calculateAvgResponseTime(),
        requestsPerSecond: this.requestCount / elapsed,
        errorRate: elapsed > 0 ? this.errorCount / this.requestCount : 0,
        cacheHitRate: global.cacheHitRate || 0,
        dbQueryTime: global.avgDbQueryTime || 0,
        dbConnections: global.dbConnectionCount || 0,
        redisConnections: global.redisConnectionCount || 0,
        onlineUsers: global.onlineUserCount || 0,
      };

      this.metrics.push(metrics);
      if (this.metrics.length > this.maxMetricsHistory) {
        this.metrics.shift();
      }

      this.emit('metrics:update', metrics);

      if (this.isAnomaly(metrics)) {
        this.emit('metrics:anomaly', metrics);
      }
    } catch (error) {
      console.error('Failed to collect metrics:', error);
    }
  }

  private isAnomaly(metrics: PerformanceMetrics): boolean {
    const recent = this.metrics.slice(-10);
    if (recent.length < 10) return false;

    const avgCpu = recent.reduce((s, m) => s + m.cpuUsage, 0) / recent.length;
    const avgMemory = recent.reduce((s, m) => s + m.memoryUsage, 0) / recent.length;
    const avgResponse = recent.reduce((s, m) => s + m.avgResponseTime, 0) / recent.length;

    return (
      metrics.cpuUsage > avgCpu * 2 ||
      metrics.memoryUsage > avgMemory * 1.5 ||
      metrics.avgResponseTime > avgResponse * 3 ||
      metrics.errorRate > 0.1
    );
  }

  private calculateAvgResponseTime(): number {
    if (this.responseTimes.length === 0) return 0;
    const sorted = [...this.responseTimes].sort((a, b) => a - b);
    const percentile95 = sorted[Math.floor(sorted.length * 0.95)] || 0;
    return percentile95;
  }

  recordRequest(duration: number, isError = false) {
    this.requestCount++;
    if (isError) this.errorCount++;
    this.responseTimes.push(duration);
    if (this.responseTimes.length > 10000) {
      this.responseTimes.shift();
    }

    if (duration > this.slowQueryThreshold) {
      this.emit('request:slow', { duration, isError });
    }
  }

  recordSlowQuery(query: SlowQueryLog) {
    if (query.duration < this.slowQueryThreshold) return;

    this.slowQueries.push(query);
    if (this.slowQueries.length > this.maxSlowQueryHistory) {
      this.slowQueries.shift();
    }

    this.emit('query:slow', query);
  }

  recordSocketConnection() {
    this.socketMetrics.totalConnections++;
    this.socketMetrics.activeConnections++;
  }

  recordSocketDisconnect() {
    this.socketMetrics.activeConnections = Math.max(0, this.socketMetrics.activeConnections - 1);
    this.socketMetrics.disconnectsPerMinute++;
  }

  recordSocketMessage(latency: number) {
    this.socketMetrics.messagesPerSecond++;
    const total = this.socketMetrics.avgLatency * (this.socketMetrics.messagesPerSecond - 1) + latency;
    this.socketMetrics.avgLatency = total / this.socketMetrics.messagesPerSecond;
  }

  private resetRequestCounters() {
    this.requestCount = 0;
    this.errorCount = 0;
    this.lastResetTime = Date.now();
    this.socketMetrics.messagesPerSecond = 0;
    this.socketMetrics.disconnectsPerMinute = 0;
  }

  getCurrentMetrics(): PerformanceMetrics | null {
    return this.metrics[this.metrics.length - 1] || null;
  }

  getMetricsHistory(limit?: number): PerformanceMetrics[] {
    if (limit) {
      return this.metrics.slice(-limit);
    }
    return [...this.metrics];
  }

  getSlowQueries(limit?: number): SlowQueryLog[] {
    if (limit) {
      return this.slowQueries.slice(-limit);
    }
    return [...this.slowQueries];
  }

  getSocketMetrics(): SocketMetrics {
    return { ...this.socketMetrics };
  }

  getStats() {
    const recentMetrics = this.getMetricsHistory(60);
    const avgCpu = recentMetrics.reduce((s, m) => s + m.cpuUsage, 0) / recentMetrics.length || 0;
    const avgMemory = recentMetrics.reduce((s, m) => s + m.memoryUsage, 0) / recentMetrics.length || 0;
    const avgResponse = recentMetrics.reduce((s, m) => s + m.avgResponseTime, 0) / recentMetrics.length || 0;
    const avgRps = recentMetrics.reduce((s, m) => s + m.requestsPerSecond, 0) / recentMetrics.length || 0;
    const avgErrorRate = recentMetrics.reduce((s, m) => s + m.errorRate, 0) / recentMetrics.length || 0;
    const uptime = process.uptime();

    return {
      avgCpu,
      avgMemory,
      avgResponse,
      avgRps,
      avgErrorRate,
      uptime,
      totalRequests: this.metrics.length * 5 * avgRps,
      totalSlowQueries: this.slowQueries.length,
      peakOnlineUsers: Math.max(...this.metrics.map(m => m.onlineUsers), 0),
      peakActiveBattles: Math.max(...this.metrics.map(m => m.activeBattles), 0),
      socketMetrics: this.socketMetrics,
    };
  }

  generateReport() {
    const stats = this.getStats();
    const metrics = this.getMetricsHistory(60);

    return {
      summary: {
        uptime: this.formatUptime(stats.uptime),
        avgCpu: stats.avgCpu.toFixed(2) + '%',
        avgMemory: stats.avgMemory.toFixed(2) + ' MB',
        avgResponseTime: stats.avgResponse.toFixed(2) + ' ms',
        requestsPerSecond: stats.avgRps.toFixed(2),
        errorRate: (stats.avgErrorRate * 100).toFixed(2) + '%',
        cacheHitRate: (global.cacheHitRate || 0).toFixed(2) + '%',
      },
      peak: {
        onlineUsers: stats.peakOnlineUsers,
        activeBattles: stats.peakActiveBattles,
        responseTime: Math.max(...metrics.map(m => m.avgResponseTime), 0).toFixed(2) + ' ms',
      },
      slowQueries: {
        count: stats.totalSlowQueries,
        threshold: this.slowQueryThreshold + ' ms',
      },
      socket: {
        totalConnections: stats.socketMetrics.totalConnections,
        activeConnections: stats.socketMetrics.activeConnections,
        avgLatency: stats.socketMetrics.avgLatency.toFixed(2) + ' ms',
      },
      recommendations: this.generateRecommendations(stats),
    };
  }

  private generateRecommendations(stats: any): string[] {
    const recommendations: string[] = [];

    if (stats.avgCpu > 80) {
      recommendations.push('CPU使用率过高，建议增加服务器资源或优化代码');
    }
    if (stats.avgMemory > 1024) {
      recommendations.push('内存使用量较高，建议检查内存泄漏');
    }
    if (stats.avgResponse > 500) {
      recommendations.push('响应时间过长，建议优化数据库查询或增加缓存');
    }
    if (stats.avgErrorRate > 0.05) {
      recommendations.push('错误率偏高，建议检查并修复错误');
    }
    if ((global.cacheHitRate || 0) < 0.7) {
      recommendations.push('缓存命中率较低，建议优化缓存策略');
    }
    if (stats.totalSlowQueries > 100) {
      recommendations.push('慢查询数量较多，建议添加数据库索引');
    }

    if (recommendations.length === 0) {
      recommendations.push('系统运行良好，继续保持！');
    }

    return recommendations;
  }

  private formatUptime(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    const parts: string[] = [];
    if (days > 0) parts.push(`${days}天`);
    if (hours > 0) parts.push(`${hours}小时`);
    if (minutes > 0) parts.push(`${minutes}分钟`);
    parts.push(`${secs}秒`);

    return parts.join(' ');
  }

  setSlowQueryThreshold(threshold: number) {
    this.slowQueryThreshold = threshold;
  }

  setMaxHistoryLength(metrics: number, slowQueries: number) {
    this.maxMetricsHistory = metrics;
    this.maxSlowQueryHistory = slowQueries;
  }

  start() {
    this.isCollecting = true;
  }

  stop() {
    this.isCollecting = false;
  }

  reset() {
    this.metrics = [];
    this.slowQueries = [];
    this.requestCount = 0;
    this.errorCount = 0;
    this.responseTimes = [];
    this.socketMetrics = {
      totalConnections: 0,
      activeConnections: 0,
      messagesPerSecond: 0,
      avgLatency: 0,
      disconnectsPerMinute: 0,
    };
  }
}

export const performanceMonitor = new PerformanceMonitor();

export default performanceMonitor;
