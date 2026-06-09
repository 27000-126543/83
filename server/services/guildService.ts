import { v4 as uuidv4 } from 'uuid';
import Guild, { IGuild, IDiscussionRoom } from '../models/Guild';
import User, { IUser } from '../models/User';
import MagicBook from '../models/MagicBook';
import { NotFoundError, BadRequestError, ForbiddenError, ConflictError } from '../middleware/errorHandler';
import { cacheSet, cacheGet, cacheDel, publish } from '../database';

export interface CreateGuildData {
  name: string;
  tag: string;
  description?: string;
  avatar?: string;
  banner?: string;
  joinPolicy?: 'open' | 'invite_only' | 'approval_required';
  minimumLevel?: number;
}

export interface ContributionResult {
  success: boolean;
  message: string;
  newTotal?: {
    gold: number;
    books: number;
    knowledge: number;
  };
}

const GUILD_UPGRADES = [
  { level: 1, goldRequired: 0, booksRequired: 0, knowledgeRequired: 0, memberLimit: 10, knowledgeBonus: 1, criticalChanceBonus: 0 },
  { level: 2, goldRequired: 10000, booksRequired: 20, knowledgeRequired: 5000, memberLimit: 15, knowledgeBonus: 1.1, criticalChanceBonus: 0.02 },
  { level: 3, goldRequired: 50000, booksRequired: 50, knowledgeRequired: 20000, memberLimit: 20, knowledgeBonus: 1.2, criticalChanceBonus: 0.05 },
  { level: 4, goldRequired: 200000, booksRequired: 100, knowledgeRequired: 80000, memberLimit: 30, knowledgeBonus: 1.35, criticalChanceBonus: 0.08 },
  { level: 5, goldRequired: 500000, booksRequired: 200, knowledgeRequired: 250000, memberLimit: 50, knowledgeBonus: 1.5, criticalChanceBonus: 0.12 },
];

export const createGuild = async (
  userId: string,
  data: CreateGuildData
): Promise<IGuild> => {
  const user = await User.findById(userId);
  
  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (user.guildId) {
    throw BadRequestError('您已属于某个公会');
  }

  if (user.level < 10) {
    throw BadRequestError('等级不足，需要10级才能创建公会');
  }

  if (user.gold < 1000) {
    throw BadRequestError('金币不足，创建公会需要1000金币');
  }

  const existingName = await Guild.findOne({ name: data.name });
  if (existingName) {
    throw ConflictError('公会名称已存在');
  }

  const existingTag = await Guild.findOne({ tag: data.tag.toUpperCase() });
  if (existingTag) {
    throw ConflictError('公会标签已存在');
  }

  const guild = new Guild({
    ...data,
    tag: data.tag.toUpperCase(),
    level: 1,
    gold: 0,
    members: [{
      userId: user._id,
      role: 'leader',
      joinedAt: new Date(),
      contributedGold: 0,
      contributedBooks: 0,
      contributedKnowledge: 0,
      weeklyContribution: 0,
    }],
    maxMembers: 10,
    upgrades: GUILD_UPGRADES.map(u => ({ ...u, isUnlocked: u.level === 1 })),
    knowledgeBonusMultiplier: 1,
    criticalChanceBonus: 0,
  });

  user.gold -= 1000;
  user.guildId = guild._id;
  await user.save();
  await guild.save();

  await cacheDel(`user:${userId}:profile`);
  await cacheDel('guild:list');

  return guild;
};

export const getGuildById = async (guildId: string): Promise<IGuild> => {
  const cacheKey = `guild:${guildId}`;
  const cached = await cacheGet<IGuild>(cacheKey);

  if (cached) {
    return cached;
  }

  const guild = await Guild.findById(guildId)
    .populate('members.userId', 'username avatar level isOnline');

  if (!guild) {
    throw NotFoundError('公会不存在');
  }

  await cacheSet(cacheKey, guild.toObject(), 120);

  return guild;
};

export const contributeGold = async (
  guildId: string,
  userId: string,
  amount: number
): Promise<ContributionResult> => {
  const guild = await getGuildById(guildId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (user.guildId?.toString() !== guildId) {
    throw ForbiddenError('您不是该公会成员');
  }

  if (user.gold < amount) {
    throw BadRequestError('金币不足');
  }

  if (amount < 100) {
    throw BadRequestError('每次贡献至少100金币');
  }

  user.gold -= amount;
  guild.gold += amount;
  guild.totalContributedGold += amount;

  const member = guild.members.find(m => m.userId.toString() === userId);
  if (member) {
    member.contributedGold += amount;
    member.weeklyContribution += amount;
  }

  await user.save();
  await guild.save();

  await cacheDel(`guild:${guildId}`);
  await cacheDel(`user:${userId}:profile`);

  return {
    success: true,
    message: `成功贡献 ${amount} 金币`,
    newTotal: {
      gold: guild.gold,
      books: guild.totalContributedBooks,
      knowledge: guild.totalContributedKnowledge,
    },
  };
};

export const contributeBook = async (
  guildId: string,
  userId: string,
  bookId: string
): Promise<ContributionResult> => {
  const guild = await getGuildById(guildId);
  const user = await User.findById(userId);
  const book = await MagicBook.findById(bookId);

  if (!user || !book) {
    throw NotFoundError('用户或书籍不存在');
  }

  if (user.guildId?.toString() !== guildId) {
    throw ForbiddenError('您不是该公会成员');
  }

  if (book.ownerId?.toString() !== userId) {
    throw ForbiddenError('您不是这本书的所有者');
  }

  if (book.libraryId) {
    throw BadRequestError('请先将书籍从图书馆取出再贡献');
  }

  guild.jointLibrary.books.push(book._id);
  guild.jointLibrary.totalBooks++;
  guild.totalContributedBooks++;

  const knowledgeValue = book.knowledgeValue;
  guild.jointLibrary.totalKnowledge += knowledgeValue;
  guild.totalContributedKnowledge += knowledgeValue;

  const member = guild.members.find(m => m.userId.toString() === userId);
  if (member) {
    member.contributedBooks++;
    member.contributedKnowledge += knowledgeValue;
    member.weeklyContribution += knowledgeValue;
  }

  book.ownerId = null;
  book.libraryId = null;
  await book.save();
  await guild.save();

  await cacheDel(`guild:${guildId}`);
  await cacheDel(`user:${userId}:profile`);

  return {
    success: true,
    message: `成功贡献《${book.title}》`,
    newTotal: {
      gold: guild.gold,
      books: guild.totalContributedBooks,
      knowledge: guild.totalContributedKnowledge,
    },
  };
};

export const upgradeGuild = async (
  guildId: string,
  userId: string
): Promise<{ success: boolean; message: string; newLevel: number }> => {
  const guild = await getGuildById(guildId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  const member = guild.members.find(m => m.userId.toString() === userId);
  if (!member || member.role !== 'leader') {
    throw ForbiddenError('只有公会会长可以升级公会');
  }

  const nextLevel = guild.level + 1;
  const upgrade = GUILD_UPGRADES.find(u => u.level === nextLevel);

  if (!upgrade) {
    throw BadRequestError('已达到最高等级');
  }

  if (guild.gold < upgrade.goldRequired) {
    throw BadRequestError(`金币不足，需要 ${upgrade.goldRequired} 金币`);
  }

  if (guild.totalContributedBooks < upgrade.booksRequired) {
    throw BadRequestError(`藏书不足，需要 ${upgrade.booksRequired} 本书籍`);
  }

  if (guild.totalContributedKnowledge < upgrade.knowledgeRequired) {
    throw BadRequestError(`知识不足，需要 ${upgrade.knowledgeRequired} 知识`);
  }

  guild.level = nextLevel;
  guild.gold -= upgrade.goldRequired;
  guild.maxMembers = upgrade.memberLimit;
  guild.knowledgeBonusMultiplier = upgrade.knowledgeBonus;
  guild.criticalChanceBonus = upgrade.criticalChanceBonus;

  const upgradeIndex = guild.upgrades.findIndex(u => u.level === nextLevel);
  if (upgradeIndex !== -1) {
    guild.upgrades[upgradeIndex].isUnlocked = true;
  }

  await guild.save();
  await cacheDel(`guild:${guildId}`);

  for (const m of guild.members) {
    await cacheDel(`user:${m.userId}:profile`);
  }

  await publish('global:guild_upgrade', {
    type: 'guild_upgrade',
    message: `恭喜公会「${guild.name}」升级到 ${nextLevel} 级！`,
    guild: {
      id: guild._id,
      name: guild.name,
      tag: guild.tag,
      level: nextLevel,
    },
  });

  return {
    success: true,
    message: `公会成功升级到 ${nextLevel} 级！`,
    newLevel: nextLevel,
  };
};

export const createDiscussionRoom = async (
  guildId: string,
  userId: string,
  data: { name: string; description?: string; topic?: string; scheduledAt?: Date; duration?: number }
): Promise<IDiscussionRoom> => {
  const guild = await getGuildById(guildId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (user.guildId?.toString() !== guildId) {
    throw ForbiddenError('您不是该公会成员');
  }

  const room: IDiscussionRoom = {
    roomId: uuidv4(),
    name: data.name,
    description: data.description || '',
    topic: data.topic || '综合讨论',
    createdBy: user._id,
    createdAt: new Date(),
    isActive: true,
    participantCount: 0,
    maxParticipants: 50,
    knowledgeShareRate: 1 + (guild.level * 0.1),
    scheduledAt: data.scheduledAt || null,
    duration: data.duration || 60,
  };

  guild.discussionRooms.push(room);
  await guild.save();
  await cacheDel(`guild:${guildId}`);

  return room;
};

export const joinGuild = async (guildId: string, userId: string): Promise<void> => {
  const guild = await getGuildById(guildId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (user.guildId) {
    throw BadRequestError('您已属于某个公会');
  }

  if (guild.joinPolicy === 'invite_only') {
    throw ForbiddenError('该公会仅接受邀请加入');
  }

  if (user.level < (guild.minimumLevel || 1)) {
    throw BadRequestError(`等级不足，需要 ${guild.minimumLevel} 级`);
  }

  if (guild.members.length >= guild.maxMembers) {
    throw BadRequestError('公会成员已满');
  }

  if (guild.members.find(m => m.userId.toString() === userId)) {
    throw BadRequestError('您已是该公会成员');
  }

  if (guild.joinPolicy === 'approval_required') {
    throw BadRequestError('该公会需要审批，请发送加入申请');
  }

  guild.members.push({
    userId: user._id,
    role: 'member',
    joinedAt: new Date(),
    contributedGold: 0,
    contributedBooks: 0,
    contributedKnowledge: 0,
    weeklyContribution: 0,
  });

  user.guildId = guild._id;
  await user.save();
  await guild.save();

  await cacheDel(`guild:${guildId}`);
  await cacheDel(`user:${userId}:profile`);
  await cacheDel('guild:list');
};

export const leaveGuild = async (guildId: string, userId: string): Promise<void> => {
  const guild = await getGuildById(guildId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  const member = guild.members.find(m => m.userId.toString() === userId);
  if (!member) {
    throw BadRequestError('您不是该公会成员');
  }

  if (member.role === 'leader' && guild.members.length > 1) {
    throw BadRequestError('请先转让会长职位或解散公会');
  }

  const memberIndex = guild.members.findIndex(m => m.userId.toString() === userId);
  guild.members.splice(memberIndex, 1);

  user.guildId = null;
  await user.save();
  await guild.save();

  await cacheDel(`guild:${guildId}`);
  await cacheDel(`user:${userId}:profile`);
  await cacheDel('guild:list');
};

export const listGuilds = async (
  page: number = 1,
  limit: number = 20,
  filters?: {
    search?: string;
    sortBy?: 'level' | 'members' | 'knowledge';
  }
): Promise<{ guilds: IGuild[]; total: number; pages: number }> => {
  const cacheKey = `guild:list:${page}:${limit}:${JSON.stringify(filters || {})}`;
  const cached = await cacheGet<{ guilds: IGuild[]; total: number; pages: number }>(cacheKey);

  if (cached) {
    return cached;
  }

  const query: Record<string, unknown> = {};

  if (filters?.search) {
    query.$or = [
      { name: { $regex: filters.search, $options: 'i' } },
      { tag: { $regex: filters.search, $options: 'i' } },
    ];
  }

  let sortQuery: Record<string, 1 | -1> = { level: -1, totalContributedKnowledge: -1 };
  if (filters?.sortBy === 'members') {
    sortQuery = { 'members.0': -1 };
  } else if (filters?.sortBy === 'knowledge') {
    sortQuery = { totalContributedKnowledge: -1 };
  }

  const [guilds, total] = await Promise.all([
    Guild.find(query)
      .sort(sortQuery)
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name tag avatar level description memberCount maxMembers knowledgeBonusMultiplier criticalChanceBonus totalContributedKnowledge'),
    Guild.countDocuments(query),
  ]);

  const result = {
    guilds,
    total,
    pages: Math.ceil(total / limit),
  };

  await cacheSet(cacheKey, result, 60);

  return result;
};

export const getGuildMembers = async (guildId: string): Promise<unknown[]> => {
  const guild = await getGuildById(guildId);
  
  const members = await Promise.all(
    guild.members.map(async (m) => {
      const user = await User.findById(m.userId).select('username avatar level isOnline');
      return {
        ...m,
        user,
      };
    })
  );

  return members.sort((a, b) => {
    const roleOrder = { leader: 0, officer: 1, member: 2 };
    return roleOrder[a.role as keyof typeof roleOrder] - roleOrder[b.role as keyof typeof roleOrder];
  });
};

export default {
  createGuild,
  getGuildById,
  contributeGold,
  contributeBook,
  upgradeGuild,
  createDiscussionRoom,
  joinGuild,
  leaveGuild,
  listGuilds,
  getGuildMembers,
};
