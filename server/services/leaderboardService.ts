import { LeaderboardEntry, GuildLeaderboardEntry, LibraryLeaderboardEntry } from '../models/Leaderboard';
import User from '../models/User';
import Library from '../models/Library';
import Guild from '../models/Guild';
import { cacheSet, cacheGet, cacheDel, cacheZAdd, cacheZRange } from '../database';

export type LeaderboardType = 'overall' | 'knowledge' | 'competition' | 'library';

export const updateAllLeaderboards = async (): Promise<void> => {
  await Promise.all([
    updatePlayerLeaderboard(),
    updateGuildLeaderboard(),
    updateLibraryLeaderboard(),
  ]);
};

export const updatePlayerLeaderboard = async (): Promise<void> => {
  const users = await User.find({})
    .populate('libraryId', 'name')
    .populate('guildId', 'tag')
    .lean();

  const bulkOps = users.map((user, index) => {
    const totalBattles = user.battleStats.wins + user.battleStats.losses + user.battleStats.draws;
    const winRate = totalBattles > 0
      ? Math.round((user.battleStats.wins / totalBattles) * 100)
      : 0;

    const elementTypes = ['fire', 'ice', 'lightning', 'earth', 'wind', 'light', 'dark', 'arcane'] as const;
    const totalKnowledge = elementTypes.reduce(
      (sum, el) => sum + ((user.knowledge as Record<string, number>)[el] || 0),
      0
    );

    const libraryScore = totalKnowledge * 0.4 + user.points * 0.3 + user.reputation * 0.3;

    return {
      updateOne: {
        filter: { userId: user._id },
        update: {
          $set: {
            userId: user._id,
            username: user.username,
            avatar: user.avatar,
            libraryId: user.libraryId ? (user.libraryId as any)._id : null,
            libraryName: user.libraryId ? (user.libraryId as any).name : null,
            guildId: user.guildId ? (user.guildId as any)._id : null,
            guildTag: user.guildId ? (user.guildId as any).tag : null,
            rank: index + 1,
            previousRank: null,
            libraryScore,
            totalKnowledge,
            competitionPoints: user.points,
            level: user.level,
            reputation: user.reputation,
            battleStats: {
              wins: user.battleStats.wins,
              losses: user.battleStats.losses,
              winRate,
              currentStreak: user.battleStats.currentStreak,
            },
            lastUpdated: new Date(),
          },
        },
        upsert: true,
      },
    };
  });

  if (bulkOps.length > 0) {
    await LeaderboardEntry.bulkWrite(bulkOps);
  }

  await cacheDel('leaderboard:players');
  await cacheDel('leaderboard:players:knowledge');
  await cacheDel('leaderboard:players:competition');
};

export const updateGuildLeaderboard = async (): Promise<void> => {
  const guilds = await Guild.find({})
    .populate('members.userId', 'isOnline lastActive')
    .lean();

  const bulkOps = guilds.map((guild, index) => {
    const members = guild.members as any[];
    const activeMembers = members.filter(
      m => m.userId && m.userId.isOnline &&
        new Date(m.userId.lastActive) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    ).length;

    return {
      updateOne: {
        filter: { guildId: guild._id },
        update: {
          $set: {
            guildId: guild._id,
            guildName: guild.name,
            tag: guild.tag,
            avatar: guild.avatar,
            rank: index + 1,
            previousRank: null,
            level: guild.level,
            totalKnowledge: guild.totalKnowledge,
            members: guild.members.length,
            activeMembers,
            weeklyContribution: guild.weeklyContribution,
            knowledgeBonus: guild.knowledgeBonus,
            criticalChanceBonus: guild.criticalChanceBonus,
            lastUpdated: new Date(),
          },
        },
        upsert: true,
      },
    };
  });

  if (bulkOps.length > 0) {
    await GuildLeaderboardEntry.bulkWrite(bulkOps);
  }

  await cacheDel('leaderboard:guilds');
};

export const updateLibraryLeaderboard = async (): Promise<void> => {
  const libraries = await Library.find({})
    .populate('curatorId', 'username')
    .lean();

  const bulkOps = libraries.map((library, index) => ({
    updateOne: {
      filter: { libraryId: library._id },
      update: {
        $set: {
          libraryId: library._id,
          libraryName: library.name,
          avatar: library.avatar,
          style: library.style,
          curatorId: library.curatorId,
          curatorName: (library.curatorId as any)?.username || 'Unknown',
          rank: index + 1,
          previousRank: null,
          level: library.level,
          rating: library.rating,
          totalBooks: library.totalBooks,
          totalKnowledge: library.totalKnowledge,
          knowledgeAccumulationSpeed: library.knowledgeAccumulationSpeed,
          readingEfficiency: library.readingEfficiency,
          weeklyVisitors: library.weeklyVisitors,
          lastUpdated: new Date(),
        },
      },
      upsert: true,
    },
  }));

  if (bulkOps.length > 0) {
    await LibraryLeaderboardEntry.bulkWrite(bulkOps);
  }

  await cacheDel('leaderboard:libraries');
};

export const getPlayerLeaderboard = async (
  type: LeaderboardType = 'overall',
  page: number = 1,
  limit: number = 50
): Promise<{ entries: any[]; total: number; pages: number }> => {
  const cacheKey = `leaderboard:players:${type}:${page}:${limit}`;
  const cached = await cacheGet<{ entries: any[]; total: number; pages: number }>(cacheKey);
  if (cached) return cached;

  let sort: Record<string, number>;
  switch (type) {
    case 'knowledge':
      sort = { totalKnowledge: -1, libraryScore: -1 };
      break;
    case 'competition':
      sort = { competitionPoints: -1, libraryScore: -1 };
      break;
    default:
      sort = { libraryScore: -1, totalKnowledge: -1, competitionPoints: -1 };
  }

  const skip = (page - 1) * limit;
  const [entries, total] = await Promise.all([
    LeaderboardEntry.find({})
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    LeaderboardEntry.countDocuments({}),
  ]);

  const pages = Math.ceil(total / limit);
  const result = { entries, total, pages };

  await cacheSet(cacheKey, result, 600);

  return result;
};

export const getGuildLeaderboard = async (
  page: number = 1,
  limit: number = 50
): Promise<{ entries: any[]; total: number; pages: number }> => {
  const cacheKey = `leaderboard:guilds:${page}:${limit}`;
  const cached = await cacheGet<{ entries: any[]; total: number; pages: number }>(cacheKey);
  if (cached) return cached;

  const skip = (page - 1) * limit;
  const [entries, total] = await Promise.all([
    GuildLeaderboardEntry.find({})
      .sort({ totalKnowledge: -1, level: -1, weeklyContribution: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    GuildLeaderboardEntry.countDocuments({}),
  ]);

  const pages = Math.ceil(total / limit);
  const result = { entries, total, pages };

  await cacheSet(cacheKey, result, 600);

  return result;
};

export const getLibraryLeaderboard = async (
  page: number = 1,
  limit: number = 50
): Promise<{ entries: any[]; total: number; pages: number }> => {
  const cacheKey = `leaderboard:libraries:${page}:${limit}`;
  const cached = await cacheGet<{ entries: any[]; total: number; pages: number }>(cacheKey);
  if (cached) return cached;

  const skip = (page - 1) * limit;
  const [entries, total] = await Promise.all([
    LibraryLeaderboardEntry.find({})
      .sort({ totalKnowledge: -1, rating: -1, weeklyVisitors: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    LibraryLeaderboardEntry.countDocuments({}),
  ]);

  const pages = Math.ceil(total / limit);
  const result = { entries, total, pages };

  await cacheSet(cacheKey, result, 600);

  return result;
};

export const getUserRank = async (userId: string): Promise<{
  overallRank: number;
  knowledgeRank: number;
  competitionRank: number;
  totalPlayers: number;
} | null> => {
  const cacheKey = `leaderboard:user:${userId}`;
  const cached = await cacheGet<ReturnType<typeof getUserRank>>(cacheKey);
  if (cached) return cached;

  const entry = await LeaderboardEntry.findOne({ userId });
  if (!entry) return null;

  const [higherOverall, higherKnowledge, higherCompetition, total] = await Promise.all([
    LeaderboardEntry.countDocuments({ libraryScore: { $gt: entry.libraryScore } }),
    LeaderboardEntry.countDocuments({ totalKnowledge: { $gt: entry.totalKnowledge } }),
    LeaderboardEntry.countDocuments({ competitionPoints: { $gt: entry.competitionPoints } }),
    LeaderboardEntry.countDocuments({}),
  ]);

  const result = {
    overallRank: higherOverall + 1,
    knowledgeRank: higherKnowledge + 1,
    competitionRank: higherCompetition + 1,
    totalPlayers: total,
  };

  await cacheSet(cacheKey, result, 300);

  return result;
};

export const getGuildRank = async (guildId: string): Promise<{
  rank: number;
  totalGuilds: number;
} | null> => {
  const cacheKey = `leaderboard:guild:${guildId}`;
  const cached = await cacheGet<ReturnType<typeof getGuildRank>>(cacheKey);
  if (cached) return cached;

  const entry = await GuildLeaderboardEntry.findOne({ guildId });
  if (!entry) return null;

  const [higher, total] = await Promise.all([
    GuildLeaderboardEntry.countDocuments({ totalKnowledge: { $gt: entry.totalKnowledge } }),
    GuildLeaderboardEntry.countDocuments({}),
  ]);

  const result = {
    rank: higher + 1,
    totalGuilds: total,
  };

  await cacheSet(cacheKey, result, 300);

  return result;
};

export const getLibraryRank = async (libraryId: string): Promise<{
  rank: number;
  totalLibraries: number;
} | null> => {
  const cacheKey = `leaderboard:library:${libraryId}`;
  const cached = await cacheGet<ReturnType<typeof getLibraryRank>>(cacheKey);
  if (cached) return cached;

  const entry = await LibraryLeaderboardEntry.findOne({ libraryId });
  if (!entry) return null;

  const [higher, total] = await Promise.all([
    LibraryLeaderboardEntry.countDocuments({ totalKnowledge: { $gt: entry.totalKnowledge } }),
    LibraryLeaderboardEntry.countDocuments({}),
  ]);

  const result = {
    rank: higher + 1,
    totalLibraries: total,
  };

  await cacheSet(cacheKey, result, 300);

  return result;
};

export const getTopPlayers = async (
  limit: number = 10,
  type: LeaderboardType = 'overall'
): Promise<any[]> => {
  const cacheKey = `leaderboard:top:${type}:${limit}`;
  const cached = await cacheGet<any[]>(cacheKey);
  if (cached) return cached;

  let sort: Record<string, number>;
  switch (type) {
    case 'knowledge':
      sort = { totalKnowledge: -1 };
      break;
    case 'competition':
      sort = { competitionPoints: -1 };
      break;
    default:
      sort = { libraryScore: -1 };
  }

  const entries = await LeaderboardEntry.find({})
    .sort(sort)
    .limit(limit)
    .lean();

  await cacheSet(cacheKey, entries, 600);

  return entries;
};

export default {
  updateAllLeaderboards,
  updatePlayerLeaderboard,
  updateGuildLeaderboard,
  updateLibraryLeaderboard,
  getPlayerLeaderboard,
  getGuildLeaderboard,
  getLibraryLeaderboard,
  getUserRank,
  getGuildRank,
  getLibraryRank,
  getTopPlayers,
};
