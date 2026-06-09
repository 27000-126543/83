import { v4 as uuidv4 } from 'uuid';
import { TradeListing, PriceHistory, ITradeListing } from '../models/Trade';
import MagicBook, { IMagicBook } from '../models/MagicBook';
import User from '../models/User';
import { NotFoundError, BadRequestError, ForbiddenError } from '../middleware/errorHandler';
import { cacheSet, cacheGet, cacheDel, publish } from '../database';

export interface PriceSuggestion {
  averagePrice7d: number;
  suggestedMin: number;
  suggestedMax: number;
  priceHistory: { price: number; date: Date }[];
}

export const getPriceSuggestion = async (
  element: string,
  rarity: string,
  isFragment: boolean = false
): Promise<PriceSuggestion> => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const priceHistory = await PriceHistory.find({
    element,
    rarity,
    isFragment,
    timestamp: { $gte: sevenDaysAgo },
  }).sort({ timestamp: -1 });

  if (priceHistory.length === 0) {
    const basePrices: Record<string, number> = {
      common: 50,
      uncommon: 150,
      rare: 500,
      epic: 2000,
      legendary: 8000,
      mythic: 30000,
    };
    const fragmentMultiplier = isFragment ? 0.3 : 1;
    const basePrice = basePrices[rarity] || 100;
    
    return {
      averagePrice7d: basePrice * fragmentMultiplier,
      suggestedMin: Math.floor(basePrice * 0.8 * fragmentMultiplier),
      suggestedMax: Math.floor(basePrice * 1.2 * fragmentMultiplier),
      priceHistory: [],
    };
  }

  const prices = priceHistory.map(p => p.price);
  const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
  const variance = prices.reduce((a, b) => a + Math.pow(b - avgPrice, 2), 0) / prices.length;
  const stdDev = Math.sqrt(variance);

  return {
    averagePrice7d: Math.floor(avgPrice),
    suggestedMin: Math.floor(Math.max(avgPrice - stdDev, avgPrice * 0.7)),
    suggestedMax: Math.floor(avgPrice + stdDev * 0.5),
    priceHistory: priceHistory.map(p => ({
      price: p.price,
      date: p.timestamp,
    })),
  };
};

export const createTradeListing = async (
  userId: string,
  bookId: string,
  price: number
): Promise<ITradeListing> => {
  const book = await MagicBook.findById(bookId);
  
  if (!book) {
    throw NotFoundError('书籍不存在');
  }

  if (book.ownerId?.toString() !== userId) {
    throw ForbiddenError('您不是这本书的所有者');
  }

  if (book.libraryId && book.isOnShelf) {
    throw BadRequestError('请先将书籍从图书馆书架取下再进行交易');
  }

  const activeListing = await TradeListing.findOne({
    itemId: bookId,
    status: 'active',
  });

  if (activeListing) {
    throw BadRequestError('这本书已有在售的交易单');
  }

  const priceSuggestion = await getPriceSuggestion(
    book.element,
    book.rarity,
    book.isFragment
  );

  if (price < priceSuggestion.suggestedMin * 0.5) {
    throw BadRequestError(`定价过低，最低建议价格为 ${Math.floor(priceSuggestion.suggestedMin * 0.5)}`);
  }

  if (price > priceSuggestion.suggestedMax * 2) {
    throw BadRequestError(`定价过高，最高建议价格为 ${Math.floor(priceSuggestion.suggestedMax * 2)}`);
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const listing = new TradeListing({
    tradeId: uuidv4(),
    sellerId: userId,
    itemType: book.isFragment ? 'fragment' : 'book',
    itemId: book._id,
    bookTitle: book.title,
    element: book.element,
    rarity: book.rarity,
    price,
    suggestedPriceMin: priceSuggestion.suggestedMin,
    suggestedPriceMax: priceSuggestion.suggestedMax,
    averagePrice7d: priceSuggestion.averagePrice7d,
    expiresAt,
    isFragment: book.isFragment,
    fragmentCount: book.isFragment ? 1 : 0,
  });

  await listing.save();
  book.ownerId = null;
  await book.save();

  await cacheDel(`trade:listings:${book.element}:${book.rarity}`);
  await cacheDel(`user:${userId}:trades`);

  return listing;
};

export const cancelTradeListing = async (
  userId: string,
  tradeId: string
): Promise<void> => {
  const listing = await TradeListing.findOne({ tradeId, status: 'active' });
  
  if (!listing) {
    throw NotFoundError('交易单不存在或已完成');
  }

  if (listing.sellerId.toString() !== userId) {
    throw ForbiddenError('您不是这个交易单的创建者');
  }

  listing.status = 'cancelled';
  await listing.save();

  const book = await MagicBook.findById(listing.itemId);
  if (book) {
    book.ownerId = listing.sellerId;
    await book.save();
  }

  await cacheDel(`trade:listings:${listing.element}:${listing.rarity}`);
  await cacheDel(`user:${userId}:trades`);
};

export const buyItem = async (
  userId: string,
  tradeId: string
): Promise<{
  success: boolean;
  message: string;
  book?: IMagicBook;
}> => {
  const listing = await TradeListing.findOne({ tradeId, status: 'active' });
  
  if (!listing) {
    throw NotFoundError('交易单不存在或已完成');
  }

  if (listing.sellerId.toString() === userId) {
    throw BadRequestError('不能购买自己的商品');
  }

  const buyer = await User.findById(userId);
  const seller = await User.findById(listing.sellerId);
  const book = await MagicBook.findById(listing.itemId);

  if (!buyer || !seller || !book) {
    throw NotFoundError('用户或书籍不存在');
  }

  if (buyer.gold < listing.price) {
    throw BadRequestError('金币不足');
  }

  const session = await TradeListing.startSession();
  session.startTransaction();

  try {
    buyer.gold -= listing.price;
    seller.gold += Math.floor(listing.price * 0.95);

    book.ownerId = buyer._id;
    await book.save();

    listing.status = 'sold';
    listing.buyerId = buyer._id;
    listing.soldAt = new Date();
    await listing.save();

    const priceHistory = new PriceHistory({
      itemKey: `${listing.element}-${listing.rarity}-${listing.isFragment}`,
      element: listing.element,
      rarity: listing.rarity,
      isFragment: listing.isFragment,
      price: listing.price,
      tradeId: listing.tradeId,
    });
    await priceHistory.save();

    await buyer.save();
    await seller.save();

    await session.commitTransaction();

    await cacheDel(`trade:listings:${listing.element}:${listing.rarity}`);
    await cacheDel(`user:${userId}:trades`);
    await cacheDel(`user:${listing.sellerId}:trades`);
    await cacheDel(`user:${userId}:profile`);
    await cacheDel(`user:${listing.sellerId}:profile`);

    await publish('global:trade_complete', {
      type: 'trade_complete',
      message: `恭喜 ${buyer.username} 成功购买「${listing.bookTitle}」！`,
      trade: {
        tradeId: listing.tradeId,
        bookTitle: listing.bookTitle,
        price: listing.price,
        buyer: buyer.username,
        seller: seller.username,
        element: listing.element,
        rarity: listing.rarity,
      },
    });

    return {
      success: true,
      message: '购买成功！',
      book,
    };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

export const getTradeListings = async (
  page: number = 1,
  limit: number = 20,
  filters?: {
    element?: string;
    rarity?: string;
    isFragment?: boolean;
    search?: string;
    sortBy?: 'price' | 'newest' | 'oldest';
  }
): Promise<{ listings: ITradeListing[]; total: number; pages: number }> => {
  const cacheKey = `trade:listings:${page}:${limit}:${JSON.stringify(filters || {})}`;
  const cached = await cacheGet<{ listings: ITradeListing[]; total: number; pages: number }>(cacheKey);

  if (cached) {
    return cached;
  }

  const query: Record<string, unknown> = { status: 'active' };

  if (filters?.element) {
    query.element = filters.element;
  }
  if (filters?.rarity) {
    query.rarity = filters.rarity;
  }
  if (filters?.isFragment !== undefined) {
    query.isFragment = filters.isFragment;
  }
  if (filters?.search) {
    query.bookTitle = { $regex: filters.search, $options: 'i' };
  }

  let sortQuery: Record<string, 1 | -1> = { listedAt: -1 };
  if (filters?.sortBy === 'price') {
    sortQuery = { price: 1 };
  } else if (filters?.sortBy === 'oldest') {
    sortQuery = { listedAt: 1 };
  }

  const [listings, total] = await Promise.all([
    TradeListing.find(query)
      .sort(sortQuery)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('sellerId', 'username avatar level'),
    TradeListing.countDocuments(query),
  ]);

  const result = {
    listings,
    total,
    pages: Math.ceil(total / limit),
  };

  await cacheSet(cacheKey, result, 30);

  return result;
};

export const getUserTrades = async (
  userId: string,
  page: number = 1,
  limit: number = 20,
  type?: 'selling' | 'sold' | 'bought' | 'cancelled'
): Promise<{ listings: ITradeListing[]; total: number; pages: number }> => {
  const cacheKey = `user:${userId}:trades:${page}:${limit}:${type || 'all'}`;
  const cached = await cacheGet<{ listings: ITradeListing[]; total: number; pages: number }>(cacheKey);

  if (cached) {
    return cached;
  }

  let query: Record<string, unknown> = {
    $or: [{ sellerId: userId }, { buyerId: userId }],
  };

  if (type === 'selling') {
    query = { sellerId: userId, status: 'active' };
  } else if (type === 'sold') {
    query = { sellerId: userId, status: 'sold' };
  } else if (type === 'bought') {
    query = { buyerId: userId, status: 'sold' };
  } else if (type === 'cancelled') {
    query = { sellerId: userId, status: 'cancelled' };
  }

  const [listings, total] = await Promise.all([
    TradeListing.find(query)
      .sort({ listedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('sellerId', 'username avatar')
      .populate('buyerId', 'username avatar'),
    TradeListing.countDocuments(query),
  ]);

  const result = {
    listings,
    total,
    pages: Math.ceil(total / limit),
  };

  await cacheSet(cacheKey, result, 60);

  return result;
};

export const getTrendingBooks = async (limit: number = 10): Promise<{
  element: string;
  rarity: string;
  isFragment: boolean;
  tradeCount: number;
  avgPrice: number;
  priceChange: number;
}[]> => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

  const recentTrades = await PriceHistory.aggregate([
    {
      $match: {
        timestamp: { $gte: fourteenDaysAgo },
      },
    },
    {
      $group: {
        _id: {
          element: '$element',
          rarity: '$rarity',
          isFragment: '$isFragment',
          week: { $week: '$timestamp' },
        },
        avgPrice: { $avg: '$price' },
        count: { $sum: 1 },
      },
    },
    {
      $sort: { count: -1 },
    },
  ]);

  const trending: {
    element: string;
    rarity: string;
    isFragment: boolean;
    tradeCount: number;
    avgPrice: number;
    priceChange: number;
  }[] = [];

  for (const trade of recentTrades) {
    const thisWeek = trade._id.week === new Date().getDay();
    const existing = trending.find(
      t =>
        t.element === trade._id.element &&
        t.rarity === trade._id.rarity &&
        t.isFragment === trade._id.isFragment
    );

    if (existing) {
      if (thisWeek) {
        existing.priceChange = ((trade.avgPrice - existing.avgPrice) / existing.avgPrice) * 100;
      }
    } else {
      trending.push({
        element: trade._id.element,
        rarity: trade._id.rarity,
        isFragment: trade._id.isFragment,
        tradeCount: trade.count,
        avgPrice: trade.avgPrice,
        priceChange: 0,
      });
    }
  }

  return trending.slice(0, limit);
};

export default {
  getPriceSuggestion,
  createTradeListing,
  cancelTradeListing,
  buyItem,
  getTradeListings,
  getUserTrades,
  getTrendingBooks,
};
