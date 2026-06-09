import { Schema, model, Document } from 'mongoose';
import { ROLE_TYPES, RoleType } from '../config';

export interface IUser extends Document {
  username: string;
  email: string;
  password: string;
  avatar: string;
  level: number;
  experience: number;
  reputation: number;
  points: number;
  gold: number;
  knowledge: Record<string, number>;
  libraryId: Schema.Types.ObjectId | null;
  guildId: Schema.Types.ObjectId | null;
  roleInLibrary: RoleType | null;
  battleStats: {
    wins: number;
    losses: number;
    draws: number;
    currentStreak: number;
    maxStreak: number;
    totalCorrectAnswers: number;
    totalQuestions: number;
  };
  skills: {
    speedBoost: number;
    interference: number;
    criticalHit: number;
  };
  achievements: string[];
  lastDailyReward: Date;
  lastActive: Date;
  isOnline: boolean;
  socketId: string | null;
  createdAt: Date;
  updatedAt: Date;
  
  comparePassword(candidatePassword: string): Promise<boolean>;
  addExperience(amount: number): void;
  getKnowledgeTotal(): number;
}

const UserSchema = new Schema<IUser>({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 20,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: true,
    minlength: 6,
  },
  avatar: {
    type: String,
    default: 'default_avatar.png',
  },
  level: {
    type: Number,
    default: 1,
    min: 1,
  },
  experience: {
    type: Number,
    default: 0,
    min: 0,
  },
  reputation: {
    type: Number,
    default: 100,
    min: 0,
    max: 1000,
  },
  points: {
    type: Number,
    default: 0,
    min: 0,
  },
  gold: {
    type: Number,
    default: 1000,
    min: 0,
  },
  knowledge: {
    type: Map,
    of: Number,
    default: {
      fire: 0,
      ice: 0,
      lightning: 0,
      earth: 0,
      wind: 0,
      light: 0,
      dark: 0,
      arcane: 0,
    },
  },
  libraryId: {
    type: Schema.Types.ObjectId,
    ref: 'Library',
    default: null,
  },
  guildId: {
    type: Schema.Types.ObjectId,
    ref: 'Guild',
    default: null,
  },
  roleInLibrary: {
    type: String,
    enum: ROLE_TYPES,
    default: null,
  },
  battleStats: {
    wins: { type: Number, default: 0, min: 0 },
    losses: { type: Number, default: 0, min: 0 },
    draws: { type: Number, default: 0, min: 0 },
    currentStreak: { type: Number, default: 0, min: 0 },
    maxStreak: { type: Number, default: 0, min: 0 },
    totalCorrectAnswers: { type: Number, default: 0, min: 0 },
    totalQuestions: { type: Number, default: 0, min: 0 },
  },
  skills: {
    speedBoost: { type: Number, default: 1, min: 1, max: 5 },
    interference: { type: Number, default: 1, min: 1, max: 5 },
    criticalHit: { type: Number, default: 1, min: 1, max: 5 },
  },
  achievements: [{ type: String }],
  lastDailyReward: { type: Date, default: null },
  lastActive: { type: Date, default: Date.now },
  isOnline: { type: Boolean, default: false },
  socketId: { type: String, default: null },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

UserSchema.index({ username: 1 });
UserSchema.index({ email: 1 });
UserSchema.index({ libraryId: 1 });
UserSchema.index({ guildId: 1 });
UserSchema.index({ isOnline: 1 });
UserSchema.index({ 'battleStats.wins': -1 });
UserSchema.index({ reputation: -1 });

export default model<IUser>('User', UserSchema);
