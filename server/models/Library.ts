import { Schema, model, Document } from 'mongoose';
import { LIBRARY_STYLES, ROLE_TYPES, LibraryStyle, RoleType } from '../config';

export interface IShelf extends Document {
  libraryId: Schema.Types.ObjectId;
  name: string;
  position: number;
  capacity: number;
  currentBooks: number;
  elementFocus: string | null;
  styleBonus: number;
  knowledgeAcceleration: number;
  bookIds: Schema.Types.ObjectId[];
}

export interface ILibraryMember {
  userId: Schema.Types.ObjectId;
  role: RoleType;
  joinedAt: Date;
  contributedBooks: number;
  contributedKnowledge: number;
}

export interface IPendingBook {
  bookId: Schema.Types.ObjectId;
  submittedBy: Schema.Types.ObjectId;
  submittedAt: Date;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: Schema.Types.ObjectId | null;
  reviewedAt: Date | null;
  reviewNote: string | null;
}

export interface IPendingBorrow {
  bookId: Schema.Types.ObjectId;
  userId: Schema.Types.ObjectId;
  requestedAt: Date;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy: Schema.Types.ObjectId | null;
  reviewedAt: Date | null;
}

export interface ILibrary extends Document {
  name: string;
  description: string;
  style: LibraryStyle;
  curatorId: Schema.Types.ObjectId;
  avatar: string;
  banner: string;
  level: number;
  rating: number;
  ratingCount: number;
  totalBooks: number;
  totalKnowledge: number;
  knowledgeAccumulationSpeed: number;
  readingEfficiency: number;
  maxMembers: number;
  members: ILibraryMember[];
  shelves: Schema.Types.ObjectId[];
  pendingBooks: IPendingBook[];
  pendingBorrows: IPendingBorrow[];
  elementDistribution: Record<string, number>;
  rarityDistribution: Record<string, number>;
  weeklyVisitors: number;
  totalBorrows: number;
  weeklyBorrows: number;
  isPublic: boolean;
  joinPolicy: 'open' | 'invite_only' | 'approval_required';
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  
  calculateKnowledgeSpeed(): number;
  calculateReadingEfficiency(): number;
  addMember(userId: Schema.Types.ObjectId, role: RoleType): void;
  removeMember(userId: Schema.Types.ObjectId): boolean;
  hasPermission(userId: Schema.Types.ObjectId, permission: string): boolean;
}

const ShelfSchema = new Schema<IShelf>({
  libraryId: {
    type: Schema.Types.ObjectId,
    ref: 'Library',
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  position: {
    type: Number,
    required: true,
  },
  capacity: {
    type: Number,
    default: 20,
    min: 5,
    max: 100,
  },
  currentBooks: {
    type: Number,
    default: 0,
  },
  elementFocus: {
    type: String,
    default: null,
  },
  styleBonus: {
    type: Number,
    default: 1,
  },
  knowledgeAcceleration: {
    type: Number,
    default: 1,
  },
  bookIds: [{
    type: Schema.Types.ObjectId,
    ref: 'MagicBook',
  }],
}, {
  timestamps: true,
});

ShelfSchema.index({ libraryId: 1, position: 1 });

export const Shelf = model<IShelf>('Shelf', ShelfSchema);

const LibrarySchema = new Schema<ILibrary>({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 50,
  },
  description: {
    type: String,
    maxlength: 1000,
  },
  style: {
    type: String,
    enum: LIBRARY_STYLES,
    required: true,
  },
  curatorId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  avatar: {
    type: String,
    default: 'default_library_avatar.png',
  },
  banner: {
    type: String,
    default: 'default_library_banner.png',
  },
  level: {
    type: Number,
    default: 1,
    min: 1,
  },
  rating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5,
  },
  ratingCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalBooks: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalKnowledge: {
    type: Number,
    default: 0,
    min: 0,
  },
  knowledgeAccumulationSpeed: {
    type: Number,
    default: 1,
  },
  readingEfficiency: {
    type: Number,
    default: 1,
  },
  maxMembers: {
    type: Number,
    default: 10,
    min: 1,
  },
  members: [{
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ROLE_TYPES, required: true },
    joinedAt: { type: Date, default: Date.now },
    contributedBooks: { type: Number, default: 0 },
    contributedKnowledge: { type: Number, default: 0 },
  }],
  shelves: [{ type: Schema.Types.ObjectId, ref: 'Shelf' }],
  pendingBooks: [{
    bookId: { type: Schema.Types.ObjectId, ref: 'MagicBook', required: true },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    submittedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, default: null },
  }],
  pendingBorrows: [{
    bookId: { type: Schema.Types.ObjectId, ref: 'MagicBook', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    requestedAt: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
  }],
  elementDistribution: {
    type: Map,
    of: Number,
    default: {
      fire: 0, ice: 0, lightning: 0, earth: 0,
      wind: 0, light: 0, dark: 0, arcane: 0,
    },
  },
  rarityDistribution: {
    type: Map,
    of: Number,
    default: {
      common: 0, uncommon: 0, rare: 0,
      epic: 0, legendary: 0, mythic: 0,
    },
  },
  weeklyVisitors: {
    type: Number,
    default: 0,
  },
  totalBorrows: {
    type: Number,
    default: 0,
  },
  weeklyBorrows: {
    type: Number,
    default: 0,
  },
  isPublic: {
    type: Boolean,
    default: true,
  },
  joinPolicy: {
    type: String,
    enum: ['open', 'invite_only', 'approval_required'],
    default: 'open',
  },
  tags: [{ type: String }],
}, {
  timestamps: true,
});

LibrarySchema.index({ name: 1 });
LibrarySchema.index({ curatorId: 1 });
LibrarySchema.index({ style: 1 });
LibrarySchema.index({ isPublic: 1, rating: -1 });
LibrarySchema.index({ totalKnowledge: -1 });
LibrarySchema.index({ level: -1 });
LibrarySchema.index({ 'members.userId': 1 });

export default model<ILibrary>('Library', LibrarySchema);
