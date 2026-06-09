export {};

declare global {
  var activeBattleCount: number;
  var cacheHitRate: number;
  var avgDbQueryTime: number;
  var dbConnectionCount: number;
  var redisConnectionCount: number;
  var onlineUserCount: number;
  
  namespace NodeJS {
    interface Global {
      activeBattleCount: number;
      cacheHitRate: number;
      avgDbQueryTime: number;
      dbConnectionCount: number;
      redisConnectionCount: number;
      onlineUserCount: number;
    }
  }
}
