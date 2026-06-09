import { Schema, model, Document } from 'mongoose';
import { ELEMENT_TYPES, ElementType } from '../config';

export interface IDailyQuestion extends Document {
  id: string;
  element: ElementType;
  difficulty: number;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  experienceReward: number;
  pointsReward: number;
  reputationChange: number;
  createdAt: Date;
}

export interface IDailyVisitor extends Document {
  id: string;
  name: string;
  avatar: string;
  description: string;
  element: ElementType;
  question: string;
  options: string[];
  correctAnswer: number;
  reward: {
    experience: number;
    points: number;
    gold: number;
    reputation: number;
  };
  penalty: {
    reputation: number;
  };
  expiresAt: Date;
  createdAt: Date;
}

export interface IRareFragment extends Document {
  id: string;
  parentBookId: Schema.Types.ObjectId;
  bookTitle: string;
  element: ElementType;
  rarity: string;
  fragmentNumber: number;
  totalFragments: number;
  description: string;
  synthesisReward: {
    experience: number;
    points: number;
  };
  expiresAt: Date;
  createdAt: Date;
}

export interface IUserDailyProgress extends Document {
  userId: Schema.Types.ObjectId;
  date: Date;
  questionsAnswered: {
    questionId: string;
    isCorrect: boolean;
    answeredAt: Date;
  }[];
  visitorsHelped: {
    visitorId: string;
    isCorrect: boolean;
    answeredAt: Date;
  }[];
  fragmentsCollected: {
    fragmentId: string;
    collectedAt: Date;
  }[];
  fragmentsSynthesized: {
    fragmentId: string;
    synthesizedAt: Date;
    resultingBookId: Schema.Types.ObjectId;
  }[];
  dailyRewardClaimed: boolean;
  dailyStreak: number;
  createdAt: Date;
  updatedAt: Date;
}

const DailyQuestionSchema = new Schema<IDailyQuestion>({
  id: {
    type: String,
    required: true,
    unique: true,
  },
  element: {
    type: String,
    enum: ELEMENT_TYPES,
    required: true,
  },
  difficulty: {
    type: Number,
    required: true,
    min: 1,
    max: 10,
  },
  question: {
    type: String,
    required: true,
  },
  options: [{ type: String, required: true }],
  correctAnswer: {
    type: Number,
    required: true,
  },
  explanation: {
    type: String,
  },
  experienceReward: {
    type: Number,
    required: true,
    default: 10,
  },
  pointsReward: {
    type: Number,
    required: true,
    default: 5,
  },
  reputationChange: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

DailyQuestionSchema.index({ element: 1, difficulty: 1 });
DailyQuestionSchema.index({ createdAt: -1 });

const DailyVisitorSchema = new Schema<IDailyVisitor>({
  id: {
    type: String,
    required: true,
    unique: true,
  },
  name: {
    type: String,
    required: true,
  },
  avatar: {
    type: String,
    default: 'default_visitor.png',
  },
  description: {
    type: String,
  },
  element: {
    type: String,
    enum: ELEMENT_TYPES,
    required: true,
  },
  question: {
    type: String,
    required: true,
  },
  options: [{ type: String, required: true }],
  correctAnswer: {
    type: Number,
    required: true,
  },
  reward: {
    experience: { type: Number, default: 20 },
    points: { type: Number, default: 10 },
    gold: { type: Number, default: 50 },
    reputation: { type: Number, default: 5 },
  },
  penalty: {
    reputation: { type: Number, default: -3 },
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

DailyVisitorSchema.index({ element: 1 });
DailyVisitorSchema.index({ expiresAt: 1 });
DailyVisitorSchema.index({ createdAt: -1 });

const RareFragmentSchema = new Schema<IRareFragment>({
  id: {
    type: String,
    required: true,
    unique: true,
  },
  parentBookId: {
    type: Schema.Types.ObjectId,
    ref: 'MagicBook',
    required: true,
  },
  bookTitle: {
    type: String,
    required: true,
  },
  element: {
    type: String,
    enum: ELEMENT_TYPES,
    required: true,
  },
  rarity: {
    type: String,
    required: true,
  },
  fragmentNumber: {
    type: Number,
    required: true,
    min: 1,
  },
  totalFragments: {
    type: Number,
    required: true,
    min: 2,
    max: 10,
  },
  description: {
    type: String,
  },
  synthesisReward: {
    experience: { type: Number, default: 50 },
    points: { type: Number, default: 25 },
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

RareFragmentSchema.index({ parentBookId: 1 });
RareFragmentSchema.index({ element: 1, rarity: 1 });
RareFragmentSchema.index({ expiresAt: 1 });

const UserDailyProgressSchema = new Schema<IUserDailyProgress>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  date: {
    type: Date,
    required: true,
    default: Date.now,
  },
  questionsAnswered: [{
    questionId: { type: String, required: true },
    isCorrect: { type: Boolean, required: true },
    answeredAt: { type: Date, default: Date.now },
  }],
  visitorsHelped: [{
    visitorId: { type: String, required: true },
    isCorrect: { type: Boolean, required: true },
    answeredAt: { type: Date, default: Date.now },
  }],
  fragmentsCollected: [{
    fragmentId: { type: String, required: true },
    collectedAt: { type: Date, default: Date.now },
  }],
  fragmentsSynthesized: [{
    fragmentId: { type: String, required: true },
    synthesizedAt: { type: Date, default: Date.now },
    resultingBookId: { type: Schema.Types.ObjectId, ref: 'MagicBook' },
  }],
  dailyRewardClaimed: {
    type: Boolean,
    default: false,
  },
  dailyStreak: {
    type: Number,
    default: 0,
    min: 0,
  },
}, {
  timestamps: true,
});

UserDailyProgressSchema.index({ userId: 1, date: -1 });
UserDailyProgressSchema.index({ userId: 1, dailyStreak: -1 });
UserDailyProgressSchema.index({ date: 1 });

export const DailyQuestion = model<IDailyQuestion>('DailyQuestion', DailyQuestionSchema);
export const DailyVisitor = model<IDailyVisitor>('DailyVisitor', DailyVisitorSchema);
export const RareFragment = model<IRareFragment>('RareFragment', RareFragmentSchema);
export const UserDailyProgress = model<IUserDailyProgress>('UserDailyProgress', UserDailyProgressSchema);

export default { DailyQuestion, DailyVisitor, RareFragment, UserDailyProgress };
