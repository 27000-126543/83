import { Schema, model, Document } from 'mongoose';

export interface ILeaderboardEntry extends Document {
  userId: Schema.Types.ObjectId;
  username: string;
  avatar: string;
  libraryId: Schema.Types.ObjectId | null;
  libraryName: string | null;
  guildId: Schema.Types.ObjectId | null;
  guildTag: string | null;
  rank: number;
  previousRank: number;
  libraryScore: number;
  totalKnowledge: number;
  competitionPoints: number;
  level: number;
  reputation: number;
  battleStats: {
    wins: number;
    losses: number;
    winRate: number;
    currentStreak: number;
  };
  lastUpdated: Date;
}

export interface IGuildLeaderboardEntry extends Document {
  guildId: Schema.Types.ObjectId;
  guildName: string;
  tag: string;
  avatar: string;
  rank: number;
  previousRank: number;
  level: number;
  totalKnowledge: number;
  members: number;
  activeMembers: number;
  weeklyContribution: number;
  knowledgeBonus: number;
  criticalChanceBonus: number;
  lastUpdated: Date;
}

export interface ILibraryLeaderboardEntry extends Document {
  libraryId: Schema.Types.ObjectId;
  libraryName: string;
  avatar: string;
  style: string;
  curatorId: Schema.Types.ObjectId;
  curatorName: string;
  rank: number;
  previousRank: number;
  level: number;
  rating: number;
  totalBooks: number;
  totalKnowledge: number;
  knowledgeAccumulationSpeed: number;
  readingEfficiency: number;
  weeklyVisitors: number;
  lastUpdated: Date;
}

const LeaderboardEntrySchema = new Schema<ILeaderboardEntry>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  username: {
    type: String,
    required: true,
  },
  avatar: {
    type: String,
    required: true,
  },
  libraryId: {
    type: Schema.Types.ObjectId,
    ref: 'Library',
    default: null,
  },
  libraryName: {
    type: String,
    default: null,
  },
  guildId: {
    type: Schema.Types.ObjectId,
    ref: 'Guild',
    default: null,
  },
  guildTag: {
    type: String,
    default: null,
  },
  rank: {
    type: Number,
    required: true,
    min: 1,
  },
  previousRank: {
    type: Number,
    default: null,
  },
  libraryScore: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalKnowledge: {
    type: Number,
    default: 0,
    min: 0,
  },
  competitionPoints: {
    type: Number,
    default: 0,
    min: 0,
  },
  level: {
    type: Number,
    default: 1,
    min: 1,
  },
  reputation: {
    type: Number,
    default: 100,
    min: 0,
  },
  battleStats: {
    wins: { type: Number, default: 0 },
    losses: { type: Number, default: 0 },
    winRate: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
});

LeaderboardEntrySchema.index({ rank: 1 });
LeaderboardEntrySchema.index({ libraryScore: -1, totalKnowledge: -1, competitionPoints: -1 });
LeaderboardEntrySchema.index({ totalKnowledge: -1 });
LeaderboardEntrySchema.index({ competitionPoints: -1 });
LeaderboardEntrySchema.index({ userId: 1 });
LeaderboardEntrySchema.index({ lastUpdated: -1 });

const GuildLeaderboardEntrySchema = new Schema<IGuildLeaderboardEntry>({
  guildId: {
    type: Schema.Types.ObjectId,
    ref: 'Guild',
    required: true,
    unique: true,
  },
  guildName: {
    type: String,
    required: true,
  },
  tag: {
    type: String,
    required: true,
  },
  avatar: {
    type: String,
    required: true,
  },
  rank: {
    type: Number,
    required: true,
    min: 1,
  },
  previousRank: {
    type: Number,
    default: null,
  },
  level: {
    type: Number,
    default: 1,
  },
  totalKnowledge: {
    type: Number,
    default: 0,
    min: 0,
  },
  members: {
    type: Number,
    default: 0,
  },
  activeMembers: {
    type: Number,
    default: 0,
  },
  weeklyContribution: {
    type: Number,
    default: 0,
  },
  knowledgeBonus: {
    type: Number,
    default: 1,
  },
  criticalChanceBonus: {
    type: Number,
    default: 0,
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
});

GuildLeaderboardEntrySchema.index({ rank: 1 });
GuildLeaderboardEntrySchema.index({ totalKnowledge: -1, level: -1 });
GuildLeaderboardEntrySchema.index({ weeklyContribution: -1 });

const LibraryLeaderboardEntrySchema = new Schema<ILibraryLeaderboardEntry>({
  libraryId: {
    type: Schema.Types.ObjectId,
    ref: 'Library',
    required: true,
    unique: true,
  },
  libraryName: {
    type: String,
    required: true,
  },
  avatar: {
    type: String,
    required: true,
  },
  style: {
    type: String,
    required: true,
  },
  curatorId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  curatorName: {
    type: String,
    required: true,
  },
  rank: {
    type: Number,
    required: true,
    min: 1,
  },
  previousRank: {
    type: Number,
    default: null,
  },
  level: {
    type: Number,
    default: 1,
  },
  rating: {
    type: Number,
    default: 0,
  },
  totalBooks: {
    type: Number,
    default: 0,
  },
  totalKnowledge: {
    type: Number,
    default: 0,
  },
  knowledgeAccumulationSpeed: {
    type: Number,
    default: 1,
  },
  readingEfficiency: {
    type: Number,
    default: 1,
  },
  weeklyVisitors: {
    type: Number,
    default: 0,
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
});

LibraryLeaderboardEntrySchema.index({ rank: 1 });
LibraryLeaderboardEntrySchema.index({ totalKnowledge: -1, rating: -1, level: -1 });
LibraryLeaderboardEntrySchema.index({ weeklyVisitors: -1 });
LibraryLeaderboardEntrySchema.index({ knowledgeAccumulationSpeed: -1 });

export const LeaderboardEntry = model<ILeaderboardEntry>('LeaderboardEntry', LeaderboardEntrySchema);
export const GuildLeaderboardEntry = model<IGuildLeaderboardEntry>('GuildLeaderboardEntry', GuildLeaderboardEntrySchema);
export const LibraryLeaderboardEntry = model<ILibraryLeaderboardEntry>('LibraryLeaderboardEntry', LibraryLeaderboardEntrySchema);

export default { LeaderboardEntry, GuildLeaderboardEntry, LibraryLeaderboardEntry };
