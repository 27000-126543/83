import MagicBook, { IMagicBook } from '../models/MagicBook';
import { cacheSet, cacheGet, cacheDel } from '../database';
import { ElementType, RarityType, RARITY_MULTIPLIERS } from '../config';
import { calculateBookKnowledgeValue } from './knowledgeEngine';

export interface CreateBookRequest {
  title: string;
  author: string;
  description?: string;
  element: ElementType;
  rarity: RarityType;
  pages: number;
  knowledgeValue?: number;
  readingTime?: number;
  isFragment?: boolean;
  fragmentParts?: number;
  parentBookId?: string;
  isLimitedEdition?: boolean;
  limitedEditionSeason?: string;
  tags?: string[];
}

export const createBook = async (
  ownerId: string,
  request: CreateBookRequest
): Promise<IMagicBook> => {
  const knowledgeValue = request.knowledgeValue || Math.floor(
    request.pages * RARITY_MULTIPLIERS[request.rarity] * 0.5
  );
  const readingTime = request.readingTime || Math.floor(request.pages * 0.3);

  const book = new MagicBook({
    ...request,
    ownerId,
    knowledgeValue,
    readingTime,
    isFragment: request.isFragment || false,
    fragmentParts: request.fragmentParts || 3,
    fragmentsCollected: request.isFragment ? 1 : 0,
    isLimitedEdition: request.isLimitedEdition || false,
    tags: request.tags || [],
  });

  await book.save();

  await cacheDel(`user:books:${ownerId}`);
  await cacheDel(`book:${book._id}`);

  return book;
};

export const getBookById = async (bookId: string): Promise<IMagicBook | null> => {
  const cacheKey = `book:${bookId}`;
  const cached = await cacheGet<IMagicBook>(cacheKey);
  if (cached) return cached;

  const book = await MagicBook.findById(bookId);
  if (book) {
    await cacheSet(cacheKey, book, 1800);
  }

  return book;
};

export const getUserBooks = async (
  userId: string,
  filters?: {
    element?: ElementType;
    rarity?: RarityType;
    isFragment?: boolean;
    isOnShelf?: boolean;
  },
  page: number = 1,
  limit: number = 20
): Promise<{ books: IMagicBook[]; total: number; pages: number }> => {
  const cacheKey = `user:books:${userId}:${JSON.stringify(filters)}:${page}:${limit}`;
  const cached = await cacheGet<{ books: IMagicBook[]; total: number; pages: number }>(cacheKey);
  if (cached) return cached;

  const query: Record<string, unknown> = { ownerId: userId };
  if (filters) {
    if (filters.element) query.element = filters.element;
    if (filters.rarity) query.rarity = filters.rarity;
    if (filters.isFragment !== undefined) query.isFragment = filters.isFragment;
    if (filters.isOnShelf !== undefined) query.isOnShelf = filters.isOnShelf;
  }

  const skip = (page - 1) * limit;
  const [books, total] = await Promise.all([
    MagicBook.find(query)
      .sort({ knowledgeValue: -1, rarity: -1 })
      .skip(skip)
      .limit(limit),
    MagicBook.countDocuments(query),
  ]);

  const pages = Math.ceil(total / limit);
  const result = { books, total, pages };

  await cacheSet(cacheKey, result, 600);

  return result;
};

export const getLibraryBooks = async (
  libraryId: string,
  filters?: {
    element?: ElementType;
    rarity?: RarityType;
    isFragment?: boolean;
    isAvailableForBorrow?: boolean;
  },
  page: number = 1,
  limit: number = 20
): Promise<{ books: IMagicBook[]; total: number; pages: number }> => {
  const cacheKey = `library:books:${libraryId}:${JSON.stringify(filters)}:${page}:${limit}`;
  const cached = await cacheGet<{ books: IMagicBook[]; total: number; pages: number }>(cacheKey);
  if (cached) return cached;

  const query: Record<string, unknown> = { libraryId, isOnShelf: true };
  if (filters) {
    if (filters.element) query.element = filters.element;
    if (filters.rarity) query.rarity = filters.rarity;
    if (filters.isFragment !== undefined) query.isFragment = filters.isFragment;
    if (filters.isAvailableForBorrow !== undefined) {
      query.isAvailableForBorrow = filters.isAvailableForBorrow;
    }
  }

  const skip = (page - 1) * limit;
  const [books, total] = await Promise.all([
    MagicBook.find(query)
      .sort({ knowledgeValue: -1, rarity: -1 })
      .skip(skip)
      .limit(limit),
    MagicBook.countDocuments(query),
  ]);

  const pages = Math.ceil(total / limit);
  const result = { books, total, pages };

  await cacheSet(cacheKey, result, 600);

  return result;
};

export const updateBook = async (
  bookId: string,
  updates: Partial<IMagicBook>,
  userId: string
): Promise<IMagicBook | null> => {
  const book = await MagicBook.findOne({ _id: bookId, ownerId: userId });
  if (!book) return null;

  Object.assign(book, updates);
  await book.save();

  await cacheDel(`book:${bookId}`);
  await cacheDel(`user:books:${userId}`);
  if (book.libraryId) {
    await cacheDel(`library:books:${book.libraryId}`);
  }

  return book;
};

export const deleteBook = async (
  bookId: string,
  userId: string
): Promise<boolean> => {
  const book = await MagicBook.findOne({ _id: bookId, ownerId: userId });
  if (!book) return false;

  await MagicBook.deleteOne({ _id: bookId });

  await cacheDel(`book:${bookId}`);
  await cacheDel(`user:books:${userId}`);
  if (book.libraryId) {
    await cacheDel(`library:books:${book.libraryId}`);
  }

  return true;
};

export const synthesizeFragment = async (
  userId: string,
  parentBookId: string
): Promise<IMagicBook | null> => {
  const fragments = await MagicBook.find({
    ownerId: userId,
    isFragment: true,
    parentBookId,
  });

  if (fragments.length === 0) return null;

  const parentBook = await MagicBook.findById(parentBookId);
  if (!parentBook) return null;

  const totalCollected = fragments.reduce((sum, f) => sum + f.fragmentsCollected, 0);

  if (totalCollected < parentBook.fragmentParts) {
    return null;
  }

  await MagicBook.deleteMany({
    ownerId: userId,
    isFragment: true,
    parentBookId,
  });

  const completeBook = new MagicBook({
    title: parentBook.title,
    author: parentBook.author,
    description: parentBook.description,
    element: parentBook.element,
    rarity: parentBook.rarity,
    knowledgeValue: parentBook.knowledgeValue,
    readingTime: parentBook.readingTime,
    pages: parentBook.pages,
    coverImage: parentBook.coverImage,
    isFragment: false,
    ownerId: userId,
    tags: parentBook.tags,
  });

  await completeBook.save();

  await cacheDel(`user:books:${userId}`);

  return completeBook;
};

export const markBookAsRead = async (
  bookId: string,
  userId: string
): Promise<{ knowledgeGained: number; book: IMagicBook } | null> => {
  const book = await MagicBook.findOne({ _id: bookId, ownerId: userId });
  if (!book) return null;

  book.readCount += 1;
  await book.save();

  const knowledgeGained = calculateBookKnowledgeValue(book);

  await cacheDel(`book:${bookId}`);
  await cacheDel(`user:books:${userId}`);

  return { knowledgeGained, book };
};

export const searchBooks = async (
  query: string,
  filters?: {
    element?: ElementType;
    rarity?: RarityType;
    isFragment?: boolean;
  },
  page: number = 1,
  limit: number = 20
): Promise<{ books: IMagicBook[]; total: number; pages: number }> => {
  const searchQuery: Record<string, unknown> = {
    $or: [
      { title: { $regex: query, $options: 'i' } },
      { author: { $regex: query, $options: 'i' } },
      { description: { $regex: query, $options: 'i' } },
      { tags: { $in: [new RegExp(query, 'i')] } },
    ],
  };

  if (filters) {
    if (filters.element) searchQuery.element = filters.element;
    if (filters.rarity) searchQuery.rarity = filters.rarity;
    if (filters.isFragment !== undefined) searchQuery.isFragment = filters.isFragment;
  }

  const skip = (page - 1) * limit;
  const [books, total] = await Promise.all([
    MagicBook.find(searchQuery)
      .sort({ knowledgeValue: -1, rarity: -1 })
      .skip(skip)
      .limit(limit),
    MagicBook.countDocuments(searchQuery),
  ]);

  const pages = Math.ceil(total / limit);

  return { books, total, pages };
};

export const getBookStats = async (
  userId: string
): Promise<{
  totalBooks: number;
  totalFragments: number;
  elementDistribution: Record<ElementType, number>;
  rarityDistribution: Record<RarityType, number>;
  totalKnowledgeValue: number;
  totalReadCount: number;
  totalBorrowCount: number;
}> => {
  const cacheKey = `user:bookstats:${userId}`;
  const cached = await cacheGet<ReturnType<typeof getBookStats>>(cacheKey);
  if (cached) return cached;

  const books = await MagicBook.find({ ownerId: userId });

  const elementTypes = ['fire', 'ice', 'lightning', 'earth', 'wind', 'light', 'dark', 'arcane'] as const;
  const rarityTypes = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const;

  const elementDistribution = {} as Record<ElementType, number>;
  const rarityDistribution = {} as Record<RarityType, number>;

  elementTypes.forEach(el => { elementDistribution[el] = 0; });
  rarityTypes.forEach(r => { rarityDistribution[r] = 0; });

  let totalKnowledgeValue = 0;
  let totalReadCount = 0;
  let totalBorrowCount = 0;
  let totalFragments = 0;

  books.forEach(book => {
    elementDistribution[book.element] += 1;
    rarityDistribution[book.rarity] += 1;
    totalKnowledgeValue += calculateBookKnowledgeValue(book);
    totalReadCount += book.readCount;
    totalBorrowCount += book.borrowCount;
    if (book.isFragment) totalFragments += 1;
  });

  const result = {
    totalBooks: books.length,
    totalFragments,
    elementDistribution,
    rarityDistribution,
    totalKnowledgeValue,
    totalReadCount,
    totalBorrowCount,
  };

  await cacheSet(cacheKey, result, 1800);

  return result;
};

export default {
  createBook,
  getBookById,
  getUserBooks,
  getLibraryBooks,
  updateBook,
  deleteBook,
  synthesizeFragment,
  markBookAsRead,
  searchBooks,
  getBookStats,
};
