import { Schema, model, Document } from 'mongoose';

export interface ITradeListing extends Document {
  tradeId: string;
  sellerId: Schema.Types.ObjectId;
  itemType: 'book' | 'fragment';
  itemId: Schema.Types.ObjectId;
  bookTitle: string;
  element: string;
  rarity: string;
  price: number;
  suggestedPriceMin: number;
  suggestedPriceMax: number;
  averagePrice7d: number;
  status: 'active' | 'sold' | 'cancelled' | 'expired';
  listedAt: Date;
  expiresAt: Date;
  soldAt: Date | null;
  buyerId: Schema.Types.ObjectId | null;
  isFragment: boolean;
  fragmentCount: number;
  views: number;
  favorites: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPriceHistory extends Document {
  itemKey: string;
  element: string;
  rarity: string;
  isFragment: boolean;
  price: number;
  tradeId: string;
  timestamp: Date;
}

const TradeListingSchema = new Schema<ITradeListing>({
  tradeId: {
    type: String,
    required: true,
    unique: true,
  },
  sellerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  itemType: {
    type: String,
    enum: ['book', 'fragment'],
    required: true,
  },
  itemId: {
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
    required: true,
  },
  rarity: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
    min: 1,
  },
  suggestedPriceMin: {
    type: Number,
    required: true,
  },
  suggestedPriceMax: {
    type: Number,
    required: true,
  },
  averagePrice7d: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    enum: ['active', 'sold', 'cancelled', 'expired'],
    default: 'active',
  },
  listedAt: {
    type: Date,
    default: Date.now,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  soldAt: {
    type: Date,
    default: null,
  },
  buyerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  isFragment: {
    type: Boolean,
    default: false,
  },
  fragmentCount: {
    type: Number,
    default: 1,
  },
  views: {
    type: Number,
    default: 0,
  },
  favorites: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
});

TradeListingSchema.index({ tradeId: 1 });
TradeListingSchema.index({ sellerId: 1, status: 1 });
TradeListingSchema.index({ buyerId: 1, status: 1 });
TradeListingSchema.index({ status: 1, element: 1, rarity: 1 });
TradeListingSchema.index({ price: 1, status: 1 });
TradeListingSchema.index({ listedAt: -1, status: 1 });
TradeListingSchema.index({ expiresAt: 1, status: 1 });

const PriceHistorySchema = new Schema<IPriceHistory>({
  itemKey: {
    type: String,
    required: true,
  },
  element: {
    type: String,
    required: true,
  },
  rarity: {
    type: String,
    required: true,
  },
  isFragment: {
    type: Boolean,
    default: false,
  },
  price: {
    type: Number,
    required: true,
  },
  tradeId: {
    type: String,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

PriceHistorySchema.index({ itemKey: 1, timestamp: -1 });
PriceHistorySchema.index({ element: 1, rarity: 1, isFragment: 1, timestamp: -1 });
PriceHistorySchema.index({ timestamp: -1 });

export const TradeListing = model<ITradeListing>('TradeListing', TradeListingSchema);
export const PriceHistory = model<IPriceHistory>('PriceHistory', PriceHistorySchema);

export default { TradeListing, PriceHistory };
