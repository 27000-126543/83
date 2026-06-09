import { Schema, model, Document } from 'mongoose';
import { ELEMENT_TYPES, ElementType } from '../config';

export interface IQuestionBank extends Document {
  id: string;
  element: ElementType;
  category: string;
  difficulty: number;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  knowledgePoints: number;
  usageCount: number;
  correctRate: number;
  isActive: boolean;
  tags: string[];
  createdBy: Schema.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionBankSchema = new Schema<IQuestionBank>({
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
  category: {
    type: String,
    required: true,
    default: 'general',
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
    trim: true,
  },
  options: [{
    type: String,
    required: true,
    trim: true,
  }],
  correctAnswer: {
    type: Number,
    required: true,
    min: 0,
  },
  explanation: {
    type: String,
  },
  knowledgePoints: {
    type: Number,
    required: true,
    default: 10,
  },
  usageCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  correctRate: {
    type: Number,
    default: 0.5,
    min: 0,
    max: 1,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  tags: [{ type: String }],
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
}, {
  timestamps: true,
});

QuestionBankSchema.index({ element: 1, difficulty: 1, isActive: 1 });
QuestionBankSchema.index({ category: 1, difficulty: 1 });
QuestionBankSchema.index({ usageCount: -1 });
QuestionBankSchema.index({ correctRate: 1 });
QuestionBankSchema.index({ isActive: 1, createdAt: -1 });

export default model<IQuestionBank>('QuestionBank', QuestionBankSchema);
