import { v4 as uuidv4 } from 'uuid';
import Battle, { IBattle, IQuestion, IPlayerState, IQuestionBank } from '../models/Competition';
import User, { IUser } from '../models/User';
import QuestionBank from '../models/QuestionBank';
import { NotFoundError, BadRequestError, ForbiddenError } from '../middleware/errorHandler';
import { cacheSet, cacheGet, cacheDel, cacheZAdd, publish, getRedisClient } from '../database';
import { config, ElementType } from '../config';

export interface MatchmakingEntry {
  userId: string;
  username: string;
  avatar: string;
  level: number;
  totalKnowledge: number;
  battleType: string;
  joinedAt: number;
  elementPreference?: ElementType[];
}

export interface SkillUseResult {
  success: boolean;
  message: string;
  cooldown: number;
  effect?: {
    type: string;
    duration: number;
    value: number;
  };
}

const activeBattles = new Map<string, IBattle>();
const matchmakingQueue: MatchmakingEntry[] = [];
const battleTimers = new Map<string, NodeJS.Timeout>();

export const findMatch = async (
  user: IUser,
  battleType: 'daily' | 'weekly' | 'ranked' | 'friendly',
  elementPreference?: ElementType[]
): Promise<{ matchId: string; status: 'matching' | 'matched' }> => {
  const existingBattle = await Battle.findOne({
    $or: [
      { 'player1.userId': user._id, status: { $in: ['waiting', 'matching', 'in_progress'] } },
      { 'player2.userId': user._id, status: { $in: ['waiting', 'matching', 'in_progress'] } },
    ],
  });

  if (existingBattle) {
    throw BadRequestError('您已有进行中的比赛');
  }

  const entry: MatchmakingEntry = {
    userId: user._id.toString(),
    username: user.username,
    avatar: user.avatar,
    level: user.level,
    totalKnowledge: Object.values(user.knowledge as unknown as Record<string, number>).reduce((a, b) => a + b, 0),
    battleType,
    joinedAt: Date.now(),
    elementPreference,
  };

  const compatibleMatch = matchmakingQueue.find(m => {
    if (m.userId === entry.userId) return false;
    if (m.battleType !== battleType) return false;
    
    const knowledgeDiff = Math.abs(m.totalKnowledge - entry.totalKnowledge);
    const maxDiff = Math.max(m.totalKnowledge, entry.totalKnowledge) * 0.3;
    
    return knowledgeDiff <= maxDiff;
  });

  if (compatibleMatch) {
    const index = matchmakingQueue.indexOf(compatibleMatch);
    matchmakingQueue.splice(index, 1);
    
    const battle = await createBattle(compatibleMatch, entry, battleType);
    activeBattles.set(battle.battleId, battle);
    
    await publish(`battle:${battle.battleId}`, {
      type: 'battle_start',
      battleId: battle.battleId,
      players: [compatibleMatch, entry],
    });

    return { matchId: battle.battleId, status: 'matched' };
  }

  matchmakingQueue.push(entry);
  
  const matchId = uuidv4();
  await cacheSet(`matchmaking:${user._id}`, { matchId, entry }, config.matchmakingTimeout / 1000);
  
  setTimeout(() => {
    const index = matchmakingQueue.findIndex(m => m.userId === user._id.toString());
    if (index !== -1) {
      matchmakingQueue.splice(index, 1);
      publish(`user:${user._id}`, { type: 'matchmaking_timeout' });
    }
  }, config.matchmakingTimeout);

  return { matchId, status: 'matching' };
};

const createBattle = async (
  player1: MatchmakingEntry,
  player2: MatchmakingEntry,
  battleType: string
): Promise<IBattle> => {
  const questions = await generateQuestions(20, player1.elementPreference || player2.elementPreference);
  
  const baseRewards = battleType === 'weekly' 
    ? { experience: 200, points: 150, gold: 500 }
    : battleType === 'ranked'
    ? { experience: 150, points: 100, gold: 300 }
    : { experience: 50, points: 30, gold: 100 };

  const battle = new Battle({
    battleId: uuidv4(),
    type: battleType as IBattle['type'],
    status: 'in_progress',
    player1: {
      userId: player1.userId,
      username: player1.username,
      avatar: player1.avatar,
      score: 0,
      correctAnswers: 0,
      wrongAnswers: 0,
      streak: 0,
      maxStreak: 0,
      answers: [],
      skillCooldowns: { speedBoost: 0, interference: 0, criticalHit: 0 },
      activeEffects: [],
      isReady: true,
      hasForfeit: false,
    },
    player2: {
      userId: player2.userId,
      username: player2.username,
      avatar: player2.avatar,
      score: 0,
      correctAnswers: 0,
      wrongAnswers: 0,
      streak: 0,
      maxStreak: 0,
      answers: [],
      skillCooldowns: { speedBoost: 0, interference: 0, criticalHit: 0 },
      activeEffects: [],
      isReady: true,
      hasForfeit: false,
    },
    questions,
    currentQuestionIndex: 0,
    questionStartTime: new Date(),
    timeRemaining: 600,
    totalTime: 600,
    timePerQuestion: 30,
    rewards: {
      winner: { ...baseRewards, items: battleType === 'weekly' ? ['limited_book_weekly'] : [] },
      participant: { experience: Math.floor(baseRewards.experience * 0.3), points: Math.floor(baseRewards.points * 0.3), gold: Math.floor(baseRewards.gold * 0.3) },
    },
    startAt: new Date(),
  });

  await battle.save();
  
  startBattleTimer(battle.battleId);
  
  return battle;
};

const generateQuestions = async (
  count: number,
  elementFilter?: ElementType[]
): Promise<IQuestion[]> => {
  const query: Record<string, unknown> = { isActive: true };
  
  if (elementFilter && elementFilter.length > 0) {
    query.element = { $in: elementFilter };
  }

  const questions = await QuestionBank.aggregate([
    { $match: query },
    { $sample: { size: count } },
  ]);

  return questions.map((q: IQuestionBank) => ({
    id: q.id,
    element: q.element,
    difficulty: q.difficulty,
    question: q.question,
    options: q.options,
    correctAnswer: q.correctAnswer,
    timeLimit: q.difficulty <= 3 ? 30 : q.difficulty <= 6 ? 25 : 20,
    points: q.knowledgePoints,
  }));
};

const startBattleTimer = (battleId: string): void => {
  const timer = setInterval(async () => {
    const battle = activeBattles.get(battleId);
    if (!battle || battle.status !== 'in_progress') {
      clearInterval(timer);
      battleTimers.delete(battleId);
      return;
    }

    battle.timeRemaining--;
    
    if (battle.timeRemaining <= 0 || battle.currentQuestionIndex >= battle.questions.length) {
      await endBattle(battleId);
      return;
    }

    await publish(`battle:${battleId}`, {
      type: 'time_update',
      timeRemaining: battle.timeRemaining,
      currentQuestionIndex: battle.currentQuestionIndex,
    });
  }, 1000);

  battleTimers.set(battleId, timer);
};

export const submitAnswer = async (
  battleId: string,
  userId: string,
  questionId: string,
  answerIndex: number
): Promise<{
  isCorrect: boolean;
  score: number;
  streak: number;
  correctAnswer: number;
  timeSpent: number;
}> => {
  const battle = activeBattles.get(battleId) || await Battle.findById(battleId);
  
  if (!battle) {
    throw NotFoundError('比赛不存在');
  }

  if (battle.status !== 'in_progress') {
    throw BadRequestError('比赛已结束');
  }

  const currentQuestion = battle.questions[battle.currentQuestionIndex];
  if (currentQuestion.id !== questionId) {
    throw BadRequestError('答题顺序错误');
  }

  const isPlayer1 = battle.player1.userId.toString() === userId;
  const isPlayer2 = battle.player2 && battle.player2.userId.toString() === userId;

  if (!isPlayer1 && !isPlayer2) {
    throw ForbiddenError('您不是这场比赛的参与者');
  }

  const playerState: IPlayerState = isPlayer1 ? battle.player1 : battle.player2!;

  const alreadyAnswered = playerState.answers.find(a => a.questionId === questionId);
  if (alreadyAnswered) {
    throw BadRequestError('您已回答过这个问题');
  }

  const questionStartTime = battle.questionStartTime?.getTime() || Date.now();
  const timeSpent = Math.floor((Date.now() - questionStartTime) / 1000);
  const isCorrect = answerIndex === currentQuestion.correctAnswer;

  let pointsEarned = 0;
  if (isCorrect) {
    playerState.streak++;
    playerState.correctAnswers++;
    
    const basePoints = currentQuestion.points;
    const streakBonus = 1 + Math.min(playerState.streak * 0.1, 1);
    const timeBonus = timeSpent < 10 ? 1.5 : timeSpent < 20 ? 1.2 : 1;
    
    const hasCriticalEffect = playerState.activeEffects.find(e => e.type === 'criticalHit' && Date.now() - e.startTime.getTime() < e.duration * 1000);
    const criticalMultiplier = hasCriticalEffect ? 2 : 1;
    
    pointsEarned = Math.floor(basePoints * streakBonus * timeBonus * criticalMultiplier);
    playerState.score += pointsEarned;
    
    if (playerState.streak > playerState.maxStreak) {
      playerState.maxStreak = playerState.streak;
    }
  } else {
    playerState.streak = 0;
    playerState.wrongAnswers++;
  }

  playerState.answers.push({
    questionId,
    playerAnswer: answerIndex,
    correctAnswer: currentQuestion.correctAnswer,
    isCorrect,
    timeSpent,
    pointsEarned,
    answeredAt: new Date(),
  });

  const player2State = battle.player2;
  const bothAnswered = player2State && player2State.answers.find(a => a.questionId === questionId);

  if (bothAnswered) {
    battle.currentQuestionIndex++;
    battle.questionStartTime = new Date();
    
    if (battle.currentQuestionIndex >= battle.questions.length) {
      await endBattle(battleId);
    }
  }

  await battle.save();
  activeBattles.set(battleId, battle);

  await publish(`battle:${battleId}`, {
    type: 'answer_submitted',
    playerId: userId,
    isCorrect,
    score: playerState.score,
    streak: playerState.streak,
    pointsEarned,
  });

  return {
    isCorrect,
    score: playerState.score,
    streak: playerState.streak,
    correctAnswer: currentQuestion.correctAnswer,
    timeSpent,
  };
};

export const useSkill = async (
  battleId: string,
  userId: string,
  skillType: 'speedBoost' | 'interference' | 'criticalHit'
): Promise<SkillUseResult> => {
  const battle = activeBattles.get(battleId) || await Battle.findById(battleId);
  
  if (!battle || battle.status !== 'in_progress') {
    throw BadRequestError('比赛未进行中');
  }

  const isPlayer1 = battle.player1.userId.toString() === userId;
  const isPlayer2 = battle.player2 && battle.player2.userId.toString() === userId;

  if (!isPlayer1 && !isPlayer2) {
    throw ForbiddenError('您不是这场比赛的参与者');
  }

  const playerState: IPlayerState = isPlayer1 ? battle.player1 : battle.player2!;
  const opponentState: IPlayerState = isPlayer1 ? battle.player2! : battle.player1;

  const now = Date.now();
  const cooldownEnd = playerState.skillCooldowns[skillType];

  if (cooldownEnd > now) {
    return {
      success: false,
      message: '技能冷却中',
      cooldown: Math.ceil((cooldownEnd - now) / 1000),
    };
  }

  const skillDuration = 10000;
  const cooldownTime = 30000;
  playerState.skillCooldowns[skillType] = now + cooldownTime;

  let result: SkillUseResult = {
    success: true,
    message: '技能使用成功',
    cooldown: cooldownTime / 1000,
  };

  switch (skillType) {
    case 'speedBoost':
      playerState.activeEffects.push({
        type: 'speedBoost',
        duration: 10,
        startTime: new Date(),
        value: 1.5,
      });
      result.effect = { type: 'speedBoost', duration: 10, value: 1.5 };
      break;

    case 'interference':
      opponentState.activeEffects.push({
        type: 'interference',
        duration: 8,
        startTime: new Date(),
        value: 0.7,
      });
      result.effect = { type: 'interference', duration: 8, value: 0.7 };
      break;

    case 'criticalHit':
      playerState.activeEffects.push({
        type: 'criticalHit',
        duration: 15,
        startTime: new Date(),
        value: 2,
      });
      result.effect = { type: 'criticalHit', duration: 15, value: 2 };
      break;
  }

  await battle.save();
  activeBattles.set(battleId, battle);

  await publish(`battle:${battleId}`, {
    type: 'skill_used',
    playerId: userId,
    skillType,
    effect: result.effect,
  });

  return result;
};

export const endBattle = async (battleId: string): Promise<void> => {
  const battle = activeBattles.get(battleId) || await Battle.findById(battleId);
  
  if (!battle) return;

  battle.status = 'completed';
  battle.endAt = new Date();

  const timer = battleTimers.get(battleId);
  if (timer) {
    clearInterval(timer);
    battleTimers.delete(battleId);
  }

  const player1Score = battle.player1.score;
  const player2Score = battle.player2?.score || 0;

  if (battle.player1.hasForfeit) {
    battle.winnerId = battle.player2?.userId || null;
  } else if (battle.player2?.hasForfeit) {
    battle.winnerId = battle.player1.userId;
  } else if (player1Score > player2Score) {
    battle.winnerId = battle.player1.userId;
  } else if (player2Score > player1Score) {
    battle.winnerId = battle.player2?.userId || null;
  } else {
    battle.isDraw = true;
  }

  await battle.save();
  activeBattles.delete(battleId);

  await Promise.all([
    updatePlayerStats(battle.player1, battle, battle.winnerId?.toString() === battle.player1.userId.toString()),
    battle.player2 && updatePlayerStats(battle.player2, battle, battle.winnerId?.toString() === battle.player2.userId.toString()),
  ]);

  await publish(`battle:${battleId}`, {
    type: 'battle_end',
    winnerId: battle.winnerId,
    isDraw: battle.isDraw,
    player1Score: battle.player1.score,
    player2Score: battle.player2?.score || 0,
    rewards: battle.rewards,
  });

  if (battle.type === 'weekly' && battle.winnerId) {
    await publish('global:announcement', {
      type: 'weekly_winner',
      message: `恭喜 ${battle.winnerId} 赢得本周学术竞赛冠军！`,
      rewards: battle.rewards.winner,
    });
  }
};

const updatePlayerStats = async (
  player: IPlayerState,
  battle: IBattle,
  isWinner: boolean
): Promise<void> => {
  const user = await User.findById(player.userId);
  if (!user) return;

  const rewards = isWinner ? battle.rewards.winner : battle.rewards.participant;
  
  user.experience += rewards.experience;
  user.points += rewards.points;
  user.gold += rewards.gold;

  user.battleStats.totalQuestions += player.answers.length;
  user.battleStats.totalCorrectAnswers += player.correctAnswers;

  if (isWinner) {
    user.battleStats.wins++;
    user.battleStats.currentStreak++;
    if (user.battleStats.currentStreak > user.battleStats.maxStreak) {
      user.battleStats.maxStreak = user.battleStats.currentStreak;
    }
  } else if (battle.isDraw) {
    user.battleStats.draws++;
  } else {
    user.battleStats.losses++;
    user.battleStats.currentStreak = 0;
  }

  const levelData = calculateLevelFromExperience(user.experience);
  if (levelData.level > user.level) {
    user.level = levelData.level;
    
    await publish(`user:${user._id}`, {
      type: 'level_up',
      newLevel: user.level,
      rewards: {
        gold: user.level * 100,
        points: user.level * 50,
      },
    });

    user.gold += user.level * 100;
    user.points += user.level * 50;
  }

  await user.save();
  await cacheDel(`user:${user._id}:profile`);
};

const calculateLevelFromExperience = (experience: number): { level: number; currentExp: number; nextLevelExp: number } => {
  let level = 1;
  let cumulative = 0;
  let nextLevelExp = Math.floor(100 * Math.pow(1.5, level - 1));

  while (experience >= cumulative + nextLevelExp) {
    cumulative += nextLevelExp;
    level++;
    nextLevelExp = Math.floor(100 * Math.pow(1.5, level - 1));
  }

  return {
    level,
    currentExp: experience - cumulative,
    nextLevelExp,
  };
};

export const forfeitBattle = async (battleId: string, userId: string): Promise<void> => {
  const battle = activeBattles.get(battleId) || await Battle.findById(battleId);
  
  if (!battle || battle.status !== 'in_progress') {
    throw BadRequestError('比赛未进行中');
  }

  const isPlayer1 = battle.player1.userId.toString() === userId;
  const isPlayer2 = battle.player2 && battle.player2.userId.toString() === userId;

  if (!isPlayer1 && !isPlayer2) {
    throw ForbiddenError('您不是这场比赛的参与者');
  }

  if (isPlayer1) {
    battle.player1.hasForfeit = true;
  } else if (battle.player2) {
    battle.player2.hasForfeit = true;
  }

  await endBattle(battleId);
};

export const getBattleState = async (battleId: string): Promise<IBattle | null> => {
  const battle = activeBattles.get(battleId) || await Battle.findById(battleId);
  return battle || null;
};

export const startWeeklyTournament = async (): Promise<void> => {
  console.log('🏆 启动每周学术竞赛...');
  
  await publish('global:announcement', {
    type: 'weekly_tournament_start',
    message: '每周学术竞赛现已开放！参与竞赛赢取限定书卷和特殊阅读屏！',
  });

  const redis = getRedisClient();
  await redis.set('weekly_tournament:active', 'true', { EX: 24 * 60 * 60 });
};

export const getPlayerBattleHistory = async (
  userId: string,
  page: number = 1,
  limit: number = 20
): Promise<{ battles: IBattle[]; total: number; pages: number }> => {
  const query = {
    $or: [
      { 'player1.userId': userId },
      { 'player2.userId': userId },
    ],
    status: 'completed',
  };

  const [battles, total] = await Promise.all([
    Battle.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Battle.countDocuments(query),
  ]);

  return {
    battles,
    total,
    pages: Math.ceil(total / limit),
  };
};

export default {
  findMatch,
  submitAnswer,
  useSkill,
  endBattle,
  forfeitBattle,
  getBattleState,
  startWeeklyTournament,
  getPlayerBattleHistory,
};
