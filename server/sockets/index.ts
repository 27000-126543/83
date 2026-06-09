import { Server as SocketIOServer, Socket } from 'socket.io';
import { IUser } from '../models/User';
import battleService from '../services/battleService';
import userService from '../services/userService';
import { publish, getRedisClient, cacheGet, cacheSet } from '../database';

interface CustomSocket extends Socket {
  data: {
    user?: IUser;
  };
}

const socketUserMap = new Map<string, string>();
const activeBattles = new Set<string>();

export default (io: SocketIOServer, socket: CustomSocket) => {
  const user = socket.data.user;
  if (!user) {
    socket.disconnect(true);
    return;
  }

  const userId = user._id.toString();
  socketUserMap.set(socket.id, userId);

  socket.join(`user:${userId}`);
  socket.join('global:announcements');

  if (user.guildId) {
    socket.join(`guild:${user.guildId.toString()}`);
  }

  console.log(`⚡ User connected: ${user.username} (${socket.id})`);

  userService.markOnline(userId, socket.id, true).catch(console.error);

  io.emit('user:online', {
    userId,
    username: user.username,
    avatar: user.avatar,
  });

  socket.on('matchmaking:join', async (data: {
    battleType: 'daily' | 'weekly' | 'ranked' | 'friendly';
    elementPreference?: string[];
  }) => {
    try {
      const result = await battleService.findMatch(
        user,
        data.battleType,
        data.elementPreference as any
      );

      if (result.status === 'matched') {
        io.to(`user:${userId}`).emit('matchmaking:matched', {
          battleId: result.matchId,
        });

        const battle = await battleService.getBattleById(result.matchId);
        if (battle) {
          const opponentId = battle.player1.userId.toString() === userId
            ? battle.player2.userId.toString()
            : battle.player1.userId.toString();

          io.to(`user:${opponentId}`).emit('matchmaking:matched', {
            battleId: result.matchId,
          });
        }
      } else {
        io.to(`user:${userId}`).emit('matchmaking:waiting', {
          matchId: result.matchId,
        });
      }
    } catch (error: any) {
      io.to(`user:${userId}`).emit('error', {
        message: error.message || '匹配失败',
      });
    }
  });

  socket.on('matchmaking:cancel', async () => {
    try {
      await battleService.cancelMatch(userId);
      io.to(`user:${userId}`).emit('matchmaking:cancelled');
    } catch (error: any) {
      io.to(`user:${userId}`).emit('error', {
        message: error.message || '取消匹配失败',
      });
    }
  });

  socket.on('battle:join', async (data: { battleId: string }) => {
    try {
      const battle = await battleService.getBattleById(data.battleId);
      if (!battle) {
        io.to(`user:${userId}`).emit('error', {
          message: '对战不存在',
        });
        return;
      }

      const isPlayer = battle.player1.userId.toString() === userId ||
                      battle.player2.userId.toString() === userId;

      if (!isPlayer) {
        socket.join(`battle:${data.battleId}:spectators`);
      } else {
        socket.join(`battle:${data.battleId}`);
        activeBattles.add(data.battleId);

        startBattleTimer(data.battleId, battle.duration || 300);
      }

      io.to(`user:${userId}`).emit('battle:joined', {
        battleId: data.battleId,
        battle,
        isPlayer,
      });
    } catch (error: any) {
      io.to(`user:${userId}`).emit('error', {
        message: error.message || '加入对战失败',
      });
    }
  });

  socket.on('battle:answer', async (data: {
    battleId: string;
    questionId: string;
    answer: string;
    timeTaken: number;
  }) => {
    try {
      const result = await battleService.submitAnswer(
        data.battleId,
        userId,
        data.questionId,
        data.answer,
        data.timeTaken
      );

      io.to(`battle:${data.battleId}`).emit('battle:answer:result', {
        battleId: data.battleId,
        userId,
        questionId: data.questionId,
        isCorrect: result.isCorrect,
        score: result.scoreEarned,
        newScore: result.newScore,
        combo: result.combo,
        timeLeft: result.timeLeft,
      });

      io.to(`battle:${data.battleId}:spectators`).emit('battle:update', {
        battleId: data.battleId,
        player1Score: result.player1Score,
        player2Score: result.player2Score,
        currentQuestion: result.nextQuestion,
      });

      if (result.battleEnded) {
        endBattle(data.battleId, result.winner, result.finalScores);
      }
    } catch (error: any) {
      io.to(`user:${userId}`).emit('error', {
        message: error.message || '提交答案失败',
      });
    }
  });

  socket.on('battle:skill', async (data: {
    battleId: string;
    skillType: 'speedBoost' | 'interference' | 'criticalHit';
  }) => {
    try {
      const result = await battleService.useSkill(
        data.battleId,
        userId,
        data.skillType
      );

      io.to(`battle:${data.battleId}`).emit('battle:skill:used', {
        battleId: data.battleId,
        userId,
        skillType: data.skillType,
        effect: result.effect,
        targetUserId: result.targetUserId,
      });

      if (result.targetUserId) {
        io.to(`user:${result.targetUserId}`).emit('battle:debuff', {
          skillType: data.skillType,
          effect: result.effect,
        });
      }
    } catch (error: any) {
      io.to(`user:${userId}`).emit('error', {
        message: error.message || '使用技能失败',
      });
    }
  });

  socket.on('battle:forfeit', async (data: { battleId: string }) => {
    try {
      const result = await battleService.forfeitBattle(data.battleId, userId);

      io.to(`battle:${data.battleId}`).emit('battle:forfeited', {
        battleId: data.battleId,
        forfeiterId: userId,
        winner: result.winner,
      });

      endBattle(data.battleId, result.winner, result.finalScores);
    } catch (error: any) {
      io.to(`user:${userId}`).emit('error', {
        message: error.message || '投降失败',
      });
    }
  });

  socket.on('battle:leave', (data: { battleId: string }) => {
    socket.leave(`battle:${data.battleId}`);
    socket.leave(`battle:${data.battleId}:spectators`);
    io.to(`user:${userId}`).emit('battle:left', { battleId: data.battleId });
  });

  socket.on('trade:announce', (data: {
    tradeId: string;
    bookTitle: string;
    price: number;
    sellerName: string;
  }) => {
    io.emit('global:trade', {
      type: 'new_listing',
      ...data,
      timestamp: new Date().toISOString(),
    });
  });

  socket.on('trade:completed', (data: {
    tradeId: string;
    bookTitle: string;
    price: number;
    buyerName: string;
    sellerName: string;
  }) => {
    io.emit('global:trade', {
      type: 'completed',
      ...data,
      timestamp: new Date().toISOString(),
    });

    publish('trade:completed', data);
  });

  socket.on('chat:send', (data: {
    channel: 'global' | 'guild' | 'battle';
    targetId?: string;
    message: string;
  }) => {
    if (!data.message.trim()) return;

    const chatData = {
      ...data,
      userId,
      username: user.username,
      avatar: user.avatar,
      timestamp: new Date().toISOString(),
    };

    switch (data.channel) {
      case 'global':
        io.emit('chat:global', chatData);
        break;
      case 'guild':
        if (user.guildId) {
          io.to(`guild:${user.guildId.toString()}`).emit('chat:guild', chatData);
        }
        break;
      case 'battle':
        if (data.targetId) {
          io.to(`battle:${data.targetId}`).emit('chat:battle', chatData);
        }
        break;
    }
  });

  socket.on('notification:read', async (data: { notificationId: string }) => {
    io.to(`user:${userId}`).emit('notification:markedRead', {
      notificationId: data.notificationId,
    });
  });

  socket.on('user:activity', () => {
    userService.markOnline(userId, socket.id, true).catch(console.error);
  });

  socket.on('disconnect', async () => {
    console.log(`⚡ User disconnected: ${user.username} (${socket.id})`);

    socketUserMap.delete(socket.id);

    try {
      await userService.markOnline(userId, null, false);
    } catch (error) {
      console.error('Error marking user offline:', error);
    }

    io.emit('user:offline', {
      userId,
      username: user.username,
    });

    const activeBattle = await battleService.getActiveBattle(userId);
    if (activeBattle && activeBattle.status === 'in_progress') {
      try {
        const result = await battleService.forfeitBattle(activeBattle.battleId, userId);
        io.to(`battle:${activeBattle.battleId}`).emit('battle:forfeited', {
          battleId: activeBattle.battleId,
          forfeiterId: userId,
          reason: 'disconnected',
          winner: result.winner,
        });
      } catch (error) {
        console.error('Error forfeiting battle on disconnect:', error);
      }
    }

    try {
      await battleService.cancelMatch(userId);
    } catch (error) {
    }
  });
};

const startBattleTimer = (battleId: string, duration: number) => {
  if (activeBattles.has(battleId)) return;

  let timeLeft = duration;

  const timer = setInterval(async () => {
    timeLeft--;

    if (timeLeft <= 0) {
      clearInterval(timer);
      activeBattles.delete(battleId);

      try {
        const battle = await battleService.getBattleById(battleId);
        if (battle && battle.status === 'in_progress') {
          const p1Score = battle.player1.score;
          const p2Score = battle.player2.score;
          const winner = p1Score > p2Score
            ? battle.player1.userId
            : p2Score > p1Score
              ? battle.player2.userId
              : null;

          endBattle(battleId, winner, {
            player1: p1Score,
            player2: p2Score,
          });
        }
      } catch (error) {
        console.error('Error ending battle on timeout:', error);
      }
      return;
    }

    if (timeLeft % 10 === 0 || timeLeft <= 30) {
      io.to(`battle:${battleId}`).emit('battle:timer', {
        battleId,
        timeLeft,
      });
    }
  }, 1000);
};

const endBattle = async (
  battleId: string,
  winner: any,
  finalScores: { player1: number; player2: number }
) => {
  activeBattles.delete(battleId);

  const battle = await battleService.getBattleById(battleId);
  if (!battle) return;

  const resultData = {
    battleId,
    winner: winner?.toString() || null,
    finalScores,
    rewards: {
      experience: winner ? 100 : 50,
      points: winner ? 50 : 20,
      reputation: winner ? 10 : 0,
    },
  };

  io.to(`battle:${battleId}`).emit('battle:ended', resultData);
  io.to(`battle:${battleId}:spectators`).emit('battle:ended', resultData);

  io.to(`user:${battle.player1.userId.toString()}`).emit('battle:rewards', {
    ...resultData,
    isWinner: winner?.toString() === battle.player1.userId.toString(),
  });

  io.to(`user:${battle.player2.userId.toString()}`).emit('battle:rewards', {
    ...resultData,
    isWinner: winner?.toString() === battle.player2.userId.toString(),
  });

  if (winner) {
    const winnerUser = await userService.getUserById(winner.toString());
    if (winnerUser) {
      io.emit('global:announcement', {
        type: 'battle_win',
        message: `🎉 恭喜 ${winnerUser.username} 在学术竞赛中获胜！`,
        timestamp: new Date().toISOString(),
      });
    }
  }
};

export const sendGlobalAnnouncement = (io: SocketIOServer, message: string, type: string = 'info') => {
  io.emit('global:announcement', {
    type,
    message,
    timestamp: new Date().toISOString(),
  });
};

export const sendTradeAnnouncement = (io: SocketIOServer, data: any) => {
  io.emit('global:trade', {
    type: 'completed',
    ...data,
    timestamp: new Date().toISOString(),
  });
};

export const getOnlineUserCount = (): number => {
  return socketUserMap.size;
};
