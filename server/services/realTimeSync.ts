import { EventEmitter } from 'events';
import { Server, Socket } from 'socket.io';
import { performanceMonitor } from './performanceMonitor';

export interface SyncMessage {
  type: string;
  data: any;
  timestamp: number;
  priority: 'high' | 'medium' | 'low';
  target?: string;
  room?: string;
}

export interface SyncStats {
  totalMessages: number;
  messagesPerSecond: number;
  avgLatency: number;
  droppedMessages: number;
  queueSize: number;
  activeConnections: number;
}

export interface Subscription {
  event: string;
  callback: (data: any) => void;
  priority?: number;
}

class RealTimeSync extends EventEmitter {
  private io: Server | null = null;
  private messageQueue: SyncMessage[] = [];
  private highPriorityQueue: SyncMessage[] = [];
  private isProcessing = false;
  private maxQueueSize = 10000;
  private batchSize = 50;
  private processInterval = 100;
  private stats: SyncStats = {
    totalMessages: 0,
    messagesPerSecond: 0,
    avgLatency: 0,
    droppedMessages: 0,
    queueSize: 0,
    activeConnections: 0,
  };
  private lastStatsReset = Date.now();
  private subscriptions: Map<string, Set<Subscription>> = new Map();
  private userSockets: Map<string, Set<string>> = new Map();
  private socketUsers: Map<string, string> = new Map();
  private rooms: Map<string, Set<string>> = new Map();

  constructor() {
    super();
    this.startQueueProcessor();
    this.startStatsUpdater();
  }

  init(io: Server) {
    this.io = io;
    this.setupSocketHandlers();
    console.log('🚀 Real-time sync service initialized');
  }

  private setupSocketHandlers() {
    if (!this.io) return;

    this.io.on('connection', (socket: Socket) => {
      const userId = (socket.handshake.query.userId as string) || 'anonymous';
      this.handleConnection(socket, userId);

      socket.on('subscribe', (event: string) => {
        this.handleSubscribe(socket, event);
      });

      socket.on('unsubscribe', (event: string) => {
        this.handleUnsubscribe(socket, event);
      });

      socket.on('join:room', (room: string) => {
        this.handleJoinRoom(socket, room);
      });

      socket.on('leave:room', (room: string) => {
        this.handleLeaveRoom(socket, room);
      });

      socket.on('disconnect', () => {
        this.handleDisconnect(socket, userId);
      });

      socket.on('sync:request', (data: { type: string; id?: string }) => {
        this.handleSyncRequest(socket, data);
      });
    });
  }

  private handleConnection(socket: Socket, userId: string) {
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(socket.id);
    this.socketUsers.set(socket.id, userId);

    this.stats.activeConnections = this.io?.engine.clientsCount || 0;
    performanceMonitor.recordSocketConnection();

    socket.emit('connected', {
      socketId: socket.id,
      userId,
      timestamp: Date.now(),
    });

    this.emit('user:online', { userId, socketId: socket.id });
  }

  private handleDisconnect(socket: Socket, userId: string) {
    const userSockets = this.userSockets.get(userId);
    if (userSockets) {
      userSockets.delete(socket.id);
      if (userSockets.size === 0) {
        this.userSockets.delete(userId);
        this.emit('user:offline', { userId });
      }
    }
    this.socketUsers.delete(socket.id);

    this.rooms.forEach((sockets, room) => {
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        this.rooms.delete(room);
      }
    });

    this.stats.activeConnections = this.io?.engine.clientsCount || 0;
    performanceMonitor.recordSocketDisconnect();
  }

  private handleSubscribe(socket: Socket, event: string) {
    socket.join(`sub:${event}`);
    this.emit('subscribe', { socketId: socket.id, event });
  }

  private handleUnsubscribe(socket: Socket, event: string) {
    socket.leave(`sub:${event}`);
    this.emit('unsubscribe', { socketId: socket.id, event });
  }

  private handleJoinRoom(socket: Socket, room: string) {
    socket.join(room);
    if (!this.rooms.has(room)) {
      this.rooms.set(room, new Set());
    }
    this.rooms.get(room)!.add(socket.id);
    this.emit('room:join', { socketId: socket.id, room });
  }

  private handleLeaveRoom(socket: Socket, room: string) {
    socket.leave(room);
    const roomSockets = this.rooms.get(room);
    if (roomSockets) {
      roomSockets.delete(socket.id);
      if (roomSockets.size === 0) {
        this.rooms.delete(room);
      }
    }
    this.emit('room:leave', { socketId: socket.id, room });
  }

  private async handleSyncRequest(socket: Socket, data: { type: string; id?: string }) {
    const startTime = Date.now();
    try {
      this.emit('sync:request', { socketId: socket.id, ...data });

      let responseData = null;
      switch (data.type) {
        case 'user':
          responseData = await this.syncUserData(data.id);
          break;
        case 'library':
          responseData = await this.syncLibraryData(data.id);
          break;
        case 'battle':
          responseData = await this.syncBattleData(data.id);
          break;
        default:
          responseData = { error: 'Unknown sync type' };
      }

      socket.emit('sync:response', {
        type: data.type,
        id: data.id,
        data: responseData,
        timestamp: Date.now(),
      });

      const latency = Date.now() - startTime;
      performanceMonitor.recordSocketMessage(latency);
    } catch (error: any) {
      socket.emit('sync:error', {
        type: data.type,
        id: data.id,
        error: error.message,
      });
    }
  }

  private async syncUserData(userId?: string): Promise<any> {
    return userId ? { userId, synced: true } : null;
  }

  private async syncLibraryData(libraryId?: string): Promise<any> {
    return libraryId ? { libraryId, synced: true } : null;
  }

  private async syncBattleData(battleId?: string): Promise<any> {
    return battleId ? { battleId, synced: true } : null;
  }

  broadcast(type: string, data: any, priority: 'high' | 'medium' | 'low' = 'medium') {
    const message: SyncMessage = {
      type,
      data,
      timestamp: Date.now(),
      priority,
    };

    this.queueMessage(message);
  }

  broadcastToRoom(room: string, type: string, data: any, priority: 'high' | 'medium' | 'low' = 'medium') {
    const message: SyncMessage = {
      type,
      data,
      timestamp: Date.now(),
      priority,
      room,
    };

    this.queueMessage(message);
  }

  sendToUser(userId: string, type: string, data: any, priority: 'high' | 'medium' | 'low' = 'medium') {
    const message: SyncMessage = {
      type,
      data,
      timestamp: Date.now(),
      priority,
      target: userId,
    };

    this.queueMessage(message);
  }

  private queueMessage(message: SyncMessage) {
    const queue = message.priority === 'high' ? this.highPriorityQueue : this.messageQueue;

    if (queue.length >= this.maxQueueSize) {
      queue.shift();
      this.stats.droppedMessages++;
      console.warn('⚠️  Message queue full, dropping oldest message');
    }

    queue.push(message);
    this.stats.queueSize = this.messageQueue.length + this.highPriorityQueue.length;
  }

  private startQueueProcessor() {
    setInterval(() => {
      if (!this.isProcessing) {
        this.processQueue();
      }
    }, this.processInterval);
  }

  private async processQueue() {
    if (!this.io) return;

    this.isProcessing = true;

    try {
      let processed = 0;

      while (this.highPriorityQueue.length > 0 && processed < this.batchSize) {
        const message = this.highPriorityQueue.shift();
        if (message) {
          await this.sendMessage(message);
          processed++;
        }
      }

      while (this.messageQueue.length > 0 && processed < this.batchSize) {
        const message = this.messageQueue.shift();
        if (message) {
          await this.sendMessage(message);
          processed++;
        }
      }

      this.stats.queueSize = this.messageQueue.length + this.highPriorityQueue.length;
      this.stats.totalMessages += processed;
    } catch (error) {
      console.error('Error processing message queue:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  private async sendMessage(message: SyncMessage) {
    if (!this.io) return;

    const latency = Date.now() - message.timestamp;

    try {
      if (message.target) {
        const sockets = this.userSockets.get(message.target);
        if (sockets) {
          sockets.forEach(socketId => {
            this.io?.to(socketId).emit(message.type, message.data);
          });
        }
      } else if (message.room) {
        this.io.to(message.room).emit(message.type, message.data);
      } else {
        this.io.emit(message.type, message.data);
      }

      this.stats.avgLatency = (this.stats.avgLatency * this.stats.totalMessages + latency) / (this.stats.totalMessages + 1);
    } catch (error) {
      console.error('Error sending message:', error);
    }
  }

  private startStatsUpdater() {
    setInterval(() => {
      const elapsed = (Date.now() - this.lastStatsReset) / 1000;
      this.stats.messagesPerSecond = this.stats.totalMessages / elapsed;

      if (elapsed > 60) {
        this.stats.totalMessages = 0;
        this.lastStatsReset = Date.now();
      }
    }, 1000);
  }

  getStats(): SyncStats {
    return { ...this.stats };
  }

  getOnlineUsers(): string[] {
    return Array.from(this.userSockets.keys());
  }

  isUserOnline(userId: string): boolean {
    return this.userSockets.has(userId);
  }

  getRoomMembers(room: string): string[] {
    const socketIds = this.rooms.get(room);
    if (!socketIds) return [];

    const users: string[] = [];
    socketIds.forEach(socketId => {
      const userId = this.socketUsers.get(socketId);
      if (userId) users.push(userId);
    });
    return users;
  }

  getActiveRooms(): string[] {
    return Array.from(this.rooms.keys());
  }

  subscribe(event: string, callback: (data: any) => void, priority = 0) {
    if (!this.subscriptions.has(event)) {
      this.subscriptions.set(event, new Set());
    }
    this.subscriptions.get(event)!.add({ event, callback, priority });
  }

  unsubscribe(event: string, callback: (data: any) => void) {
    const subs = this.subscriptions.get(event);
    if (subs) {
      subs.forEach(sub => {
        if (sub.callback === callback) {
          subs.delete(sub);
        }
      });
    }
  }

  publish(event: string, data: any) {
    const subs = this.subscriptions.get(event);
    if (subs) {
      const sorted = Array.from(subs).sort((a, b) => (b.priority || 0) - (a.priority || 0));
      sorted.forEach(sub => {
        try {
          sub.callback(data);
        } catch (error) {
          console.error(`Error in subscription callback for ${event}:`, error);
        }
      });
    }
    this.emit(event, data);
  }

  setMaxQueueSize(size: number) {
    this.maxQueueSize = size;
  }

  setBatchSize(size: number) {
    this.batchSize = size;
  }

  setProcessInterval(ms: number) {
    this.processInterval = ms;
  }

  resetStats() {
    this.stats = {
      totalMessages: 0,
      messagesPerSecond: 0,
      avgLatency: 0,
      droppedMessages: 0,
      queueSize: 0,
      activeConnections: this.stats.activeConnections,
    };
    this.lastStatsReset = Date.now();
  }

  getDiagnostics() {
    return {
      stats: this.getStats(),
      onlineUsers: this.getOnlineUsers().length,
      activeRooms: this.getActiveRooms().length,
      queue: {
        highPriority: this.highPriorityQueue.length,
        normal: this.messageQueue.length,
        total: this.highPriorityQueue.length + this.messageQueue.length,
      },
      subscriptions: {
        count: this.subscriptions.size,
        events: Array.from(this.subscriptions.keys()),
      },
    };
  }
}

export const realTimeSync = new RealTimeSync();

export default realTimeSync;
