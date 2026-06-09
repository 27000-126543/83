import { Schema, model, Document } from 'mongoose';

export interface IBorrowRecord extends Document {
  bookId: Schema.Types.ObjectId;
  borrowerId: Schema.Types.ObjectId;
  libraryId: Schema.Types.ObjectId;
  approvedBy: Schema.Types.ObjectId | null;
  borrowedAt: Date;
  dueDate: Date;
  returnedAt: Date | null;
  status: 'pending' | 'approved' | 'active' | 'returned' | 'overdue' | 'lost';
  renewCount: number;
  maxRenews: number;
  readingProgress: number;
  knowledgeGained: number;
  lateFee: number;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const BorrowRecordSchema = new Schema<IBorrowRecord>({
  bookId: {
    type: Schema.Types.ObjectId,
    ref: 'MagicBook',
    required: true,
  },
  borrowerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  libraryId: {
    type: Schema.Types.ObjectId,
    ref: 'Library',
    required: true,
  },
  approvedBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  borrowedAt: {
    type: Date,
    default: Date.now,
  },
  dueDate: {
    type: Date,
    required: true,
  },
  returnedAt: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'active', 'returned', 'overdue', 'lost'],
    default: 'pending',
  },
  renewCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  maxRenews: {
    type: Number,
    default: 2,
    min: 0,
  },
  readingProgress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100,
  },
  knowledgeGained: {
    type: Number,
    default: 0,
    min: 0,
  },
  lateFee: {
    type: Number,
    default: 0,
    min: 0,
  },
  notes: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

BorrowRecordSchema.index({ borrowerId: 1, status: 1 });
BorrowRecordSchema.index({ bookId: 1, status: 1 });
BorrowRecordSchema.index({ libraryId: 1, status: 1 });
BorrowRecordSchema.index({ dueDate: 1, status: 1 });
BorrowRecordSchema.index({ borrowedAt: -1 });

export default model<IBorrowRecord>('BorrowRecord', BorrowRecordSchema);
