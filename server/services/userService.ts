import User, { IUser } from '../models/User';
import { cacheSet, cacheGet, cacheDel } from '../database';
import { calculateLevelFromExperience, calculateExperienceForLevel } from './knowledgeEngine';
import { ElementType } from '../config';

export interface UpdateProfileRequest {
  username?: string;
  avatar?: string;
}

export const getUserById = async (
  userId: string,
  useCache: boolean = true
): Promise<IUser | null> => {
  const cacheKey = `user:${userId}`;

  if (useCache) {
    const cached = await cacheGet<IUser>(cacheKey);
    if (cached) return cached;
  }

  const user = await User.findById(userId);
  if (user) {
    await cacheSet(cacheKey, user, 1800);
  }

  return user;
};

export const getUserByUsername = async (
  username: string
): Promise<IUser | null> => {
  const cacheKey = `user:username:${username}`;
  const cached = await cacheGet<IUser>(cacheKey);
  if (cached) return cached;

  const user = await User.findOne({ username });
  if (user) {
    await cacheSet(cacheKey, user, 1800);
  }

  return user;
};

export const updateUserProfile = async (
  userId: string,
  updates: UpdateProfileRequest
): Promise<IUser | null> => {
  if (updates.username) {
    const existing = await User.findOne({
      username: updates.username,
      _id: { $ne: userId },
    });
    if (existing) {
      throw new Error('Username already taken');
    }
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true }
  );

  if (user) {
    await cacheDel(`user:${userId}`);
    await cacheDel(`user:username:${user.username}`);
    if (updates.username) {
      await cacheDel(`user:username:${updates.username}`);
    }
  }

  return user;
};

export const addExperience = async (
  userId: string,
  amount: number
): Promise<{ user: IUser; leveledUp: boolean; newLevel: number | null }> => {
  const user = await User.findById(userId);
  if (!user) throw new Error('User not found');

  const oldLevel = user.level;
  user.experience += amount;

  const levelInfo = calculateLevelFromExperience(user.experience);
  user.level = levelInfo.level;

  const leveledUp = user.level > oldLevel;

  await user.save();

  await cacheDel(`user:${userId}`);

  return {
    user,
    leveledUp,
    newLevel: leveledUp ? user.level : null,
  };
};

export const addPoints = async (
  userId: string,
  amount: number
): Promise<IUser | null> => {
  const user = await User.findByIdAndUpdate(
    userId,
    { $inc: { points: amount } },
    { new: true }
  );

  if (user) {
    await cacheDel(`user:${userId}`);
  }

  return user;
};

export const addGold = async (
  userId: string,
  amount: number
): Promise<IUser | null> => {
  const user = await User.findByIdAndUpdate(
    userId,
    { $inc: { gold: amount } },
    { new: true }
  );

  if (user) {
    await cacheDel(`user:${userId}`);
  }

  return user;
};

export const updateReputation = async (
  userId: string,
  amount: number
): Promise<IUser | null> => {
  const user = await User.findById(userId);
  if (!user) return null;

  user.reputation = Math.max(0, Math.min(1000, user.reputation + amount));
  await user.save();

  await cacheDel(`user:${userId}`);

  return user;
};

export const addKnowledge = async (
  userId: string,
  element: ElementType,
  amount: number
): Promise<IUser | null> => {
  const user = await User.findById(userId);
  if (!user) return null;

  const currentKnowledge = user.knowledge.get(element) || 0;
  user.knowledge.set(element, currentKnowledge + amount);

  await user.save();

  await cacheDel(`user:${userId}`);

  return user;
};

export const getTotalKnowledge = async (userId: string): Promise<number> => {
  const user = await getUserById(userId);
  if (!user) return 0;

  const elementTypes = ['fire', 'ice', 'lightning', 'earth', 'wind', 'light', 'dark', 'arcane'] as const;
  return elementTypes.reduce((sum, el) => sum + (user.knowledge.get(el) || 0), 0);
};

export const updateBattleStats = async (
  userId: string,
  result: 'win' | 'loss' | 'draw',
  correctAnswers: number,
  totalQuestions: number
): Promise<IUser | null> => {
  const user = await User.findById(userId);
  if (!user) return null;

  user.battleStats.totalCorrectAnswers += correctAnswers;
  user.battleStats.totalQuestions += totalQuestions;

  if (result === 'win') {
    user.battleStats.wins += 1;
    user.battleStats.currentStreak += 1;
    user.battleStats.maxStreak = Math.max(user.battleStats.maxStreak, user.battleStats.currentStreak);
  } else if (result === 'loss') {
    user.battleStats.losses += 1;
    user.battleStats.currentStreak = 0;
  } else {
    user.battleStats.draws += 1;
  }

  await user.save();

  await cacheDel(`user:${userId}`);

  return user;
};

export const upgradeSkill = async (
  userId: string,
  skillName: 'speedBoost' | 'interference' | 'criticalHit'
): Promise<{ user: IUser; cost: number } | null> => {
  const user = await User.findById(userId);
  if (!user) return null;

  const currentLevel = user.skills[skillName];
  if (currentLevel >= 5) {
    throw new Error('Skill already at maximum level');
  }

  const cost = currentLevel * 100;
  if (user.points < cost) {
    throw new Error('Insufficient points');
  }

  user.points -= cost;
  user.skills[skillName] = currentLevel + 1;

  await user.save();

  await cacheDel(`user:${userId}`);

  return { user, cost };
};

export const markOnline = async (
  userId: string,
  socketId: string | null,
  isOnline: boolean = true
): Promise<IUser | null> => {
  const user = await User.findByIdAndUpdate(
    userId,
    {
      $set: {
        isOnline,
        socketId,
        lastActive: new Date(),
      },
    },
    { new: true }
  );

  if (user) {
    await cacheDel(`user:${userId}`);
  }

  return user;
};

export const getOnlineUsers = async (
  page: number = 1,
  limit: number = 50
): Promise<{ users: IUser[]; total: number; pages: number }> => {
  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find({ isOnline: true })
      .sort({ lastActive: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments({ isOnline: true }),
  ]);

  const pages = Math.ceil(total / limit);

  return { users, total, pages };
};

export const searchUsers = async (
  query: string,
  page: number = 1,
  limit: number = 20
): Promise<{ users: IUser[]; total: number; pages: number }> => {
  const searchQuery = {
    $or: [
      { username: { $regex: query, $options: 'i' } },
      { email: { $regex: query, $options: 'i' } },
    ],
  };

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(searchQuery)
      .sort({ level: -1, reputation: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(searchQuery),
  ]);

  const pages = Math.ceil(total / limit);

  return { users, total, pages };
};

export const getUserProgress = async (
  userId: string
): Promise<{
  level: number;
  currentExp: number;
  nextLevelExp: number;
  expToNextLevel: number;
  knowledge: Record<string, number>;
  totalKnowledge: number;
  stats: {
    winRate: number;
    totalBattles: number;
    currentStreak: number;
    maxStreak: number;
  };
}> => {
  const user = await getUserById(userId);
  if (!user) throw new Error('User not found');

  const levelInfo = calculateLevelFromExperience(user.experience);

  const elementTypes = ['fire', 'ice', 'lightning', 'earth', 'wind', 'light', 'dark', 'arcane'] as const;
  const totalKnowledge = elementTypes.reduce(
    (sum, el) => sum + (user.knowledge.get(el) || 0),
    0
  );

  const totalBattles = user.battleStats.wins + user.battleStats.losses + user.battleStats.draws;
  const winRate = totalBattles > 0
    ? Math.round((user.battleStats.wins / totalBattles) * 100)
    : 0;

  const knowledge = {} as Record<string, number>;
  elementTypes.forEach(el => {
    knowledge[el] = user.knowledge.get(el) || 0;
  });

  return {
    level: levelInfo.level,
    currentExp: levelInfo.currentExp,
    nextLevelExp: levelInfo.nextLevelExp,
    expToNextLevel: levelInfo.nextLevelExp - levelInfo.currentExp,
    knowledge,
    totalKnowledge,
    stats: {
      winRate,
      totalBattles,
      currentStreak: user.battleStats.currentStreak,
      maxStreak: user.battleStats.maxStreak,
    },
  };
};

export default {
  getUserById,
  getUserByUsername,
  updateUserProfile,
  addExperience,
  addPoints,
  addGold,
  updateReputation,
  addKnowledge,
  getTotalKnowledge,
  updateBattleStats,
  upgradeSkill,
  markOnline,
  getOnlineUsers,
  searchUsers,
  getUserProgress,
};
