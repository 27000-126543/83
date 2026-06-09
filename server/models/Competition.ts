import { Schema, model, Document } from 'mongoose';
import { ElementType, ELEMENT_TYPES } from '../config';

export interface IQuestion {
  id: string;
  element: ElementType;
  difficulty: number;
  question: string;
  options: string[];
  correctAnswer: number;
  timeLimit: number;
  points: number;
}

export interface IBattleAnswer {
  questionId: string;
  playerAnswer: number | null;
  correctAnswer: number;
  isCorrect: boolean;
  timeSpent: number;
  pointsEarned: number;
  answeredAt: Date;
}

export interface IPlayerState {
  userId: Schema.Types.ObjectId;
  username: string;
  avatar: string;
  score: number;
  correctAnswers: number;
  wrongAnswers: number;
  streak: number;
  maxStreak: number;
  answers: IBattleAnswer[];
  skillCooldowns: {
    speedBoost: number;
    interference: number;
    criticalHit: number;
  };
  activeEffects: {
    type: string;
    duration: number;
    startTime: Date;
    value: number;
  }[];
  isReady: boolean;
  hasForfeit: boolean;
}

export interface IBattle extends Document {
  battleId: string;
  type: 'daily' | 'weekly' | 'ranked' | 'friendly';
  status: 'waiting' | 'matching' | 'in_progress' | 'completed' | 'cancelled';
  player1: IPlayerState;
  player2: IPlayerState | null;
  questions: IQuestion[];
  currentQuestionIndex: number;
  questionStartTime: Date | null;
  timeRemaining: number;
  totalTime: number;
  timePerQuestion: number;
  elementFilter: ElementType[] | null;
  startAt: Date | null;
  endAt: Date | null;
  winnerId: Schema.Types.ObjectId | null;
  isDraw: boolean;
  rewards: {
    winner: {
      experience: number;
      points: number;
      gold: number;
      items: string[];
    };
    participant: {
      experience: number;
      points: number;
      gold: number;
    };
  };
  seasonId: string | null;
  round: number;
  createdAt: Date;
  updatedAt: Date;
}

const BattleSchema = new Schema<IBattle>({
  battleId: {
    type: String,
    required: true,
    unique: true,
  },
  type: {
    type: String,
    enum: ['daily', 'weekly', 'ranked', 'friendly'],
    required: true,
  },
  status: {
    type: String,
    enum: ['waiting', 'matching', 'in_progress', 'completed', 'cancelled'],
    default: 'waiting',
  },
  player1: {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    username: { type: String, required: true },
    avatar: { type: String, required: true },
    score: { type: Number, default: 0 },
    correctAnswers: { type: Number, default: 0 },
    wrongAnswers: { type: Number, default: 0 },
    streak: { type: Number, default: 0 },
    maxStreak: { type: Number, default: 0 },
    answers: [{
      questionId: { type: String, required: true },
      playerAnswer: { type: Number, default: null },
      correctAnswer: { type: Number, required: true },
      isCorrect: { type: Boolean, default: false },
      timeSpent: { type: Number, default: 0 },
      pointsEarned: { type: Number, default: 0 },
      answeredAt: { type: Date, default: Date.now },
    }],
    skillCooldowns: {
      speedBoost: { type: Number, default: 0 },
      interference: { type: Number, default: 0 },
      criticalHit: { type: Number, default: 0 },
    },
    activeEffects: [{
      type: { type: String, required: true },
      duration: { type: Number, required: true },
      startTime: { type: Date, default: Date.now },
      value: { type: Number, default: 1 },
    }],
    isReady: { type: Boolean, default: false },
    hasForfeit: { type: Boolean, default: false },
  },
  player2: {
    type: {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      username: { type: String, required: true },
      avatar: { type: String, required: true },
      score: { type: Number, default: 0 },
      correctAnswers: { type: Number, default: 0 },
      wrongAnswers: { type: Number, default: 0 },
      streak: { type: Number, default: 0 },
      maxStreak: { type: Number, default: 0 },
      answers: [{
        questionId: { type: String, required: true },
        playerAnswer: { type: Number, default: null },
        correctAnswer: { type: Number, required: true },
        isCorrect: { type: Boolean, default: false },
        timeSpent: { type: Number, default: 0 },
        pointsEarned: { type: Number, default: 0 },
        answeredAt: { type: Date, default: Date.now },
      }],
      skillCooldowns: {
        speedBoost: { type: Number, default: 0 },
        interference: { type: Number, default: 0 },
        criticalHit: { type: Number, default: 0 },
      },
      activeEffects: [{
        type: { type: String, required: true },
        duration: { type: Number, required: true },
        startTime: { type: Date, default: Date.now },
        value: { type: Number, default: 1 },
      }],
      isReady: { type: Boolean, default: false },
      hasForfeit: { type: Boolean, default: false },
    },
    default: null,
  },
  questions: [{
    id: { type: String, required: true },
    element: { type: String, enum: ELEMENT_TYPES, required: true },
    difficulty: { type: Number, required: true, min: 1, max: 10 },
    question: { type: String, required: true },
    options: [{ type: String, required: true }],
    correctAnswer: { type: Number, required: true },
    timeLimit: { type: Number, required: true, min: 5, max: 60 },
    points: { type: Number, required: true },
  }],
  currentQuestionIndex: {
    type: Number,
    default: 0,
  },
  questionStartTime: {
    type: Date,
    default: null,
  },
  timeRemaining: {
    type: Number,
    default: 0,
  },
  totalTime: {
    type: Number,
    default: 600,
  },
  timePerQuestion: {
    type: Number,
    default: 30,
  },
  elementFilter: [{
    type: String,
    enum: ELEMENT_TYPES,
  }],
  startAt: {
    type: Date,
    default: null,
  },
  endAt: {
    type: Date,
    default: null,
  },
  winnerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  isDraw: {
    type: Boolean,
    default: false,
  },
  rewards: {
    winner: {
      experience: { type: Number, default: 0 },
      points: { type: Number, default: 0 },
      gold: { type: Number, default: 0 },
      items: [{ type: String }],
    },
    participant: {
      experience: { type: Number, default: 0 },
      points: { type: Number, default: 0 },
      gold: { type: Number, default: 0 },
    },
  },
  seasonId: {
    type: String,
    default: null,
  },
  round: {
    type: Number,
    default: 1,
  },
}, {
  timestamps: true,
});

BattleSchema.index({ battleId: 1 });
BattleSchema.index({ status: 1, type: 1 });
BattleSchema.index({ 'player1.userId': 1, status: 1 });
BattleSchema.index({ 'player2.userId': 1, status: 1 });
BattleSchema.index({ createdAt: -1 });
BattleSchema.index({ seasonId: 1, round: 1 });

export default model<IBattle>('Battle', BattleSchema);
