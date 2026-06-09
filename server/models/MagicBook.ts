import { Schema, model, Document } from 'mongoose';
import { ELEMENT_TYPES, RARITY_TYPES, ElementType, RarityType } from '../config';

export interface IMagicBook extends Document {
  title: string;
  author: string;
  description: string;
  element: ElementType;
  rarity: RarityType;
  knowledgeValue: number;
  readingTime: number;
  pages: number;
  coverImage: string;
  isFragment: boolean;
  fragmentParts: number;
  fragmentsCollected: number;
  parentBookId: Schema.Types.ObjectId | null;
  ownerId: Schema.Types.ObjectId | null;
  libraryId: Schema.Types.ObjectId | null;
  isOnShelf: boolean;
  shelfId: Schema.Types.ObjectId | null;
  shelfPosition: number | null;
  isAvailableForBorrow: boolean;
  borrowCount: number;
  readCount: number;
  acquiredAt: Date;
  isLimitedEdition: boolean;
  limitedEditionSeason: string | null;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  
  getEffectiveValue(): number;
  canBeSynthesized(): boolean;
}

const MagicBookSchema = new Schema<IMagicBook>({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  author: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    maxlength: 1000,
  },
  element: {
    type: String,
    enum: ELEMENT_TYPES,
    required: true,
  },
  rarity: {
    type: String,
    enum: RARITY_TYPES,
    required: true,
  },
  knowledgeValue: {
    type: Number,
    required: true,
    min: 1,
  },
  readingTime: {
    type: Number,
    required: true,
    min: 1,
  },
  pages: {
    type: Number,
    required: true,
    min: 1,
  },
  coverImage: {
    type: String,
    default: 'default_book_cover.png',
  },
  isFragment: {
    type: Boolean,
    default: false,
  },
  fragmentParts: {
    type: Number,
    default: 3,
    min: 2,
    max: 10,
  },
  fragmentsCollected: {
    type: Number,
    default: 0,
    min: 0,
  },
  parentBookId: {
    type: Schema.Types.ObjectId,
    ref: 'MagicBook',
    default: null,
  },
  ownerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  libraryId: {
    type: Schema.Types.ObjectId,
    ref: 'Library',
    default: null,
  },
  isOnShelf: {
    type: Boolean,
    default: false,
  },
  shelfId: {
    type: Schema.Types.ObjectId,
    ref: 'Shelf',
    default: null,
  },
  shelfPosition: {
    type: Number,
    default: null,
  },
  isAvailableForBorrow: {
    type: Boolean,
    default: true,
  },
  borrowCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  readCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  acquiredAt: {
    type: Date,
    default: Date.now,
  },
  isLimitedEdition: {
    type: Boolean,
    default: false,
  },
  limitedEditionSeason: {
    type: String,
    default: null,
  },
  tags: [{ type: String }],
}, {
  timestamps: true,
});

MagicBookSchema.index({ ownerId: 1, libraryId: 1 });
MagicBookSchema.index({ element: 1, rarity: 1 });
MagicBookSchema.index({ isOnShelf: 1, libraryId: 1 });
MagicBookSchema.index({ isFragment: 1, parentBookId: 1 });
MagicBookSchema.index({ isAvailableForBorrow: 1 });
MagicBookSchema.index({ isLimitedEdition: 1, limitedEditionSeason: 1 });
MagicBookSchema.index({ knowledgeValue: -1 });

export default model<IMagicBook>('MagicBook', MagicBookSchema);
