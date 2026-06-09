import { Schema, model, Document } from 'mongoose';

export interface IGuildMember {
  userId: Schema.Types.ObjectId;
  role: 'leader' | 'officer' | 'member';
  joinedAt: Date;
  contributedGold: number;
  contributedBooks: number;
  contributedKnowledge: number;
  weeklyContribution: number;
}

export interface IGuildUpgrade {
  level: number;
  goldRequired: number;
  booksRequired: number;
  knowledgeRequired: number;
  memberLimit: number;
  knowledgeBonus: number;
  criticalChanceBonus: number;
  isUnlocked: boolean;
}

export interface IJointLibrary {
  name: string;
  description: string;
  level: number;
  totalBooks: number;
  totalKnowledge: number;
  knowledgeAcceleration: number;
  shelfSlots: number;
  unlockedSlots: number;
  books: Schema.Types.ObjectId[];
  elementFocus: string[];
}

export interface IDiscussionRoom {
  roomId: string;
  name: string;
  description: string;
  topic: string;
  createdBy: Schema.Types.ObjectId;
  createdAt: Date;
  isActive: boolean;
  participantCount: number;
  maxParticipants: number;
  knowledgeShareRate: number;
  scheduledAt: Date | null;
  duration: number;
}

export interface IGuild extends Document {
  name: string;
  description: string;
  tag: string;
  avatar: string;
  banner: string;
  level: number;
  gold: number;
  totalContributedGold: number;
  totalContributedBooks: number;
  totalContributedKnowledge: number;
  members: IGuildMember[];
  maxMembers: number;
  upgrades: IGuildUpgrade[];
  jointLibrary: IJointLibrary;
  discussionRooms: IDiscussionRoom[];
  knowledgeBonusMultiplier: number;
  criticalChanceBonus: number;
  joinPolicy: 'open' | 'invite_only' | 'approval_required';
  minimumLevel: number;
  weeklyContributionRequirement: number;
  ranking: number;
  weeklyActivityScore: number;
  createdAt: Date;
  updatedAt: Date;
}

const GuildSchema = new Schema<IGuild>({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30,
  },
  description: {
    type: String,
    maxlength: 1000,
  },
  tag: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    minlength: 2,
    maxlength: 6,
  },
  avatar: {
    type: String,
    default: 'default_guild_avatar.png',
  },
  banner: {
    type: String,
    default: 'default_guild_banner.png',
  },
  level: {
    type: Number,
    default: 1,
    min: 1,
    max: 20,
  },
  gold: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalContributedGold: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalContributedBooks: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalContributedKnowledge: {
    type: Number,
    default: 0,
    min: 0,
  },
  members: [{
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: {
      type: String,
      enum: ['leader', 'officer', 'member'],
      default: 'member',
    },
    joinedAt: { type: Date, default: Date.now },
    contributedGold: { type: Number, default: 0 },
    contributedBooks: { type: Number, default: 0 },
    contributedKnowledge: { type: Number, default: 0 },
    weeklyContribution: { type: Number, default: 0 },
  }],
  maxMembers: {
    type: Number,
    default: 10,
    min: 1,
    max: 200,
  },
  upgrades: [{
    level: { type: Number, required: true },
    goldRequired: { type: Number, required: true },
    booksRequired: { type: Number, required: true },
    knowledgeRequired: { type: Number, required: true },
    memberLimit: { type: Number, required: true },
    knowledgeBonus: { type: Number, required: true },
    criticalChanceBonus: { type: Number, required: true },
    isUnlocked: { type: Boolean, default: false },
  }],
  jointLibrary: {
    name: { type: String, default: '联合大图书馆' },
    description: { type: String, default: '公会成员共同的知识宝库' },
    level: { type: Number, default: 1 },
    totalBooks: { type: Number, default: 0 },
    totalKnowledge: { type: Number, default: 0 },
    knowledgeAcceleration: { type: Number, default: 1 },
    shelfSlots: { type: Number, default: 10 },
    unlockedSlots: { type: Number, default: 5 },
    books: [{ type: Schema.Types.ObjectId, ref: 'MagicBook' }],
    elementFocus: [{ type: String }],
  },
  discussionRooms: [{
    roomId: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    topic: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdAt: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
    participantCount: { type: Number, default: 0 },
    maxParticipants: { type: Number, default: 50 },
    knowledgeShareRate: { type: Number, default: 1 },
    scheduledAt: { type: Date, default: null },
    duration: { type: Number, default: 60 },
  }],
  knowledgeBonusMultiplier: {
    type: Number,
    default: 1,
  },
  criticalChanceBonus: {
    type: Number,
    default: 0,
  },
  joinPolicy: {
    type: String,
    enum: ['open', 'invite_only', 'approval_required'],
    default: 'approval_required',
  },
  minimumLevel: {
    type: Number,
    default: 1,
    min: 1,
  },
  weeklyContributionRequirement: {
    type: Number,
    default: 0,
    min: 0,
  },
  ranking: {
    type: Number,
    default: 0,
  },
  weeklyActivityScore: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
});

GuildSchema.index({ name: 1 });
GuildSchema.index({ tag: 1 });
GuildSchema.index({ level: -1, totalContributedKnowledge: -1 });
GuildSchema.index({ 'members.userId': 1 });
GuildSchema.index({ joinPolicy: 1, minimumLevel: 1 });
GuildSchema.index({ ranking: 1 });

export default model<IGuild>('Guild', GuildSchema);
