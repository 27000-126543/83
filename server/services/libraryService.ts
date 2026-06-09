import Library, { ILibrary, IShelf, Shelf, IPendingBook, IPendingBorrow } from '../models/Library';
import User, { IUser } from '../models/User';
import MagicBook, { IMagicBook } from '../models/MagicBook';
import BorrowRecord from '../models/BorrowRecord';
import { NotFoundError, BadRequestError, ForbiddenError, ConflictError } from '../middleware/errorHandler';
import { calculateLibraryKnowledge, optimizeShelfArrangement } from './knowledgeEngine';
import { cacheSet, cacheGet, cacheDel } from '../database';
import { RoleType, LibraryStyle } from '../config';

export interface CreateLibraryData {
  name: string;
  description?: string;
  style: LibraryStyle;
  avatar?: string;
  banner?: string;
  isPublic?: boolean;
  joinPolicy?: 'open' | 'invite_only' | 'approval_required';
}

export interface LibraryStats {
  totalBooks: number;
  totalKnowledge: number;
  knowledgeAccumulationSpeed: number;
  readingEfficiency: number;
  elementDistribution: Record<string, number>;
  rarityDistribution: Record<string, number>;
  weeklyVisitors: number;
  totalBorrows: number;
  memberCount: number;
}

const hasLibraryPermission = (
  user: IUser,
  library: ILibrary,
  requiredRoles: RoleType[]
): boolean => {
  if (user._id.toString() === library.curatorId.toString()) {
    return true;
  }

  const member = library.members.find(
    m => m.userId.toString() === user._id.toString()
  );

  if (!member) return false;

  return requiredRoles.includes(member.role);
};

export const createLibrary = async (
  userId: string,
  data: CreateLibraryData
): Promise<ILibrary> => {
  const user = await User.findById(userId);
  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (user.libraryId) {
    throw BadRequestError('您已创建或加入了一个图书馆');
  }

  const existingLibrary = await Library.findOne({ name: data.name });
  if (existingLibrary) {
    throw ConflictError('图书馆名称已存在');
  }

  const library = new Library({
    ...data,
    curatorId: userId,
    members: [{
      userId,
      role: 'curator' as RoleType,
      joinedAt: new Date(),
      contributedBooks: 0,
      contributedKnowledge: 0,
    }],
  });

  for (let i = 0; i < 5; i++) {
    const shelf = new Shelf({
      libraryId: library._id,
      name: `书架 ${i + 1}`,
      position: i,
      capacity: 20,
    });
    await shelf.save();
    library.shelves.push(shelf._id);
  }

  await library.save();

  user.libraryId = library._id;
  user.roleInLibrary = 'curator';
  await user.save();

  await cacheDel(`user:${userId}:profile`);
  await cacheDel(`library:list`);

  return library;
};

export const getLibraryById = async (libraryId: string): Promise<ILibrary> => {
  const cacheKey = `library:${libraryId}`;
  const cached = await cacheGet<ILibrary>(cacheKey);
  
  if (cached) {
    return cached;
  }

  const library = await Library.findById(libraryId)
    .populate('shelves')
    .populate('members.userId', 'username avatar level');

  if (!library) {
    throw NotFoundError('图书馆不存在');
  }

  await cacheSet(cacheKey, library.toObject(), 120);

  return library;
};

export const getLibraryStats = async (libraryId: string): Promise<LibraryStats> => {
  const library = await getLibraryById(libraryId);
  const books = await MagicBook.find({ libraryId, isOnShelf: true });
  const shelves = await Shelf.find({ libraryId });

  const calc = calculateLibraryKnowledge(books, shelves, library.style);

  return {
    totalBooks: library.totalBooks,
    totalKnowledge: calc.totalKnowledge,
    knowledgeAccumulationSpeed: calc.knowledgeAccumulationSpeed,
    readingEfficiency: calc.readingEfficiency,
    elementDistribution: calc.elementScores as unknown as Record<string, number>,
    rarityDistribution: calc.rarityScores as unknown as Record<string, number>,
    weeklyVisitors: library.weeklyVisitors,
    totalBorrows: library.totalBorrows,
    memberCount: library.members.length,
  };
};

export const getLibraryBooks = async (
  libraryId: string,
  page: number = 1,
  limit: number = 20,
  filters?: {
    element?: string;
    rarity?: string;
    search?: string;
  }
): Promise<{ books: IMagicBook[]; total: number; pages: number }> => {
  const query: Record<string, unknown> = { libraryId, isOnShelf: true };

  if (filters?.element) {
    query.element = filters.element;
  }
  if (filters?.rarity) {
    query.rarity = filters.rarity;
  }
  if (filters?.search) {
    query.$text = { $search: filters.search };
  }

  const [books, total] = await Promise.all([
    MagicBook.find(query)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ knowledgeValue: -1 }),
    MagicBook.countDocuments(query),
  ]);

  return {
    books,
    total,
    pages: Math.ceil(total / limit),
  };
};

export const submitBookForApproval = async (
  libraryId: string,
  bookId: string,
  userId: string
): Promise<IPendingBook> => {
  const library = await getLibraryById(libraryId);
  const book = await MagicBook.findById(bookId);

  if (!book) {
    throw NotFoundError('书籍不存在');
  }

  if (book.ownerId?.toString() !== userId) {
    throw ForbiddenError('您不是这本书的所有者');
  }

  if (book.libraryId) {
    throw BadRequestError('这本书已属于某个图书馆');
  }

  const existingPending = library.pendingBooks.find(
    pb => pb.bookId.toString() === bookId && pb.status === 'pending'
  );

  if (existingPending) {
    throw BadRequestError('这本书正在审批中');
  }

  const pendingBook: IPendingBook = {
    bookId: book._id,
    submittedBy: book.ownerId,
    submittedAt: new Date(),
    status: 'pending',
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: null,
  };

  library.pendingBooks.push(pendingBook);
  await library.save();
  await cacheDel(`library:${libraryId}`);

  return pendingBook;
};

export const reviewBook = async (
  libraryId: string,
  pendingBookId: string,
  userId: string,
  approved: boolean,
  reviewNote?: string
): Promise<void> => {
  const library = await getLibraryById(libraryId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (!hasLibraryPermission(user, library, ['curator', 'librarian'])) {
    throw ForbiddenError('您没有审批权限');
  }

  const pendingIndex = library.pendingBooks.findIndex(
    pb => pb._id?.toString() === pendingBookId && pb.status === 'pending'
  );

  if (pendingIndex === -1) {
    throw NotFoundError('待审批记录不存在');
  }

  const pendingBook = library.pendingBooks[pendingIndex];
  pendingBook.status = approved ? 'approved' : 'rejected';
  pendingBook.reviewedBy = user._id;
  pendingBook.reviewedAt = new Date();
  pendingBook.reviewNote = reviewNote || null;

  if (approved) {
    const book = await MagicBook.findById(pendingBook.bookId);
    if (book) {
      book.libraryId = library._id;
      book.isAvailableForBorrow = true;
      await book.save();

      library.totalBooks++;
      
      const member = library.members.find(
        m => m.userId.toString() === pendingBook.submittedBy.toString()
      );
      if (member) {
        member.contributedBooks++;
      }
    }
  }

  library.pendingBooks[pendingIndex] = pendingBook;
  await library.save();
  await cacheDel(`library:${libraryId}`);
};

export const requestBorrow = async (
  libraryId: string,
  bookId: string,
  userId: string
): Promise<IPendingBorrow> => {
  const library = await getLibraryById(libraryId);
  const book = await MagicBook.findById(bookId);
  const user = await User.findById(userId);

  if (!book) {
    throw NotFoundError('书籍不存在');
  }

  if (!book.isAvailableForBorrow || !book.isOnShelf) {
    throw BadRequestError('这本书不可借阅');
  }

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  const activeBorrows = await BorrowRecord.countDocuments({
    borrowerId: userId,
    status: { $in: ['active', 'pending', 'approved'] },
  });

  if (activeBorrows >= 5) {
    throw BadRequestError('您已达到最大借阅数量限制');
  }

  const existingPending = library.pendingBorrows.find(
    pb => pb.bookId.toString() === bookId && 
          pb.userId.toString() === userId && 
          pb.status === 'pending'
  );

  if (existingPending) {
    throw BadRequestError('您已申请借阅这本书');
  }

  const pendingBorrow: IPendingBorrow = {
    bookId: book._id,
    userId: user._id,
    requestedAt: new Date(),
    status: 'pending',
    reviewedBy: null,
    reviewedAt: null,
  };

  library.pendingBorrows.push(pendingBorrow);
  await library.save();
  await cacheDel(`library:${libraryId}`);

  return pendingBorrow;
};

export const reviewBorrow = async (
  libraryId: string,
  pendingBorrowId: string,
  userId: string,
  approved: boolean
): Promise<void> => {
  const library = await getLibraryById(libraryId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (!hasLibraryPermission(user, library, ['curator', 'librarian'])) {
    throw ForbiddenError('您没有审批权限');
  }

  const pendingIndex = library.pendingBorrows.findIndex(
    pb => pb._id?.toString() === pendingBorrowId && pb.status === 'pending'
  );

  if (pendingIndex === -1) {
    throw NotFoundError('待审批借阅记录不存在');
  }

  const pendingBorrow = library.pendingBorrows[pendingIndex];
  pendingBorrow.status = approved ? 'approved' : 'rejected';
  pendingBorrow.reviewedBy = user._id;
  pendingBorrow.reviewedAt = new Date();

  if (approved) {
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 14);

    const borrowRecord = new BorrowRecord({
      bookId: pendingBorrow.bookId,
      borrowerId: pendingBorrow.userId,
      libraryId,
      approvedBy: user._id,
      dueDate,
      status: 'active',
    });

    await borrowRecord.save();

    const book = await MagicBook.findById(pendingBorrow.bookId);
    if (book) {
      book.isAvailableForBorrow = false;
      book.borrowCount++;
      await book.save();
    }

    library.totalBorrows++;
    library.weeklyBorrows++;
  }

  library.pendingBorrows[pendingIndex] = pendingBorrow;
  await library.save();
  await cacheDel(`library:${libraryId}`);
};

export const returnBook = async (borrowRecordId: string, userId: string): Promise<void> => {
  const borrowRecord = await BorrowRecord.findById(borrowRecordId);

  if (!borrowRecord) {
    throw NotFoundError('借阅记录不存在');
  }

  if (borrowRecord.borrowerId.toString() !== userId) {
    throw ForbiddenError('您不是这本书的借阅者');
  }

  if (borrowRecord.status !== 'active') {
    throw BadRequestError('这本书已经归还或已丢失');
  }

  borrowRecord.status = 'returned';
  borrowRecord.returnedAt = new Date();
  await borrowRecord.save();

  const book = await MagicBook.findById(borrowRecord.bookId);
  if (book) {
    book.isAvailableForBorrow = true;
    await book.save();
  }
};

export const optimizeLibraryShelves = async (libraryId: string) => {
  const library = await getLibraryById(libraryId);
  const books = await MagicBook.find({ libraryId, isOnShelf: true });
  const shelves = await Shelf.find({ libraryId });

  return optimizeShelfArrangement(books, shelves);
};

export const createShelf = async (
  libraryId: string,
  userId: string,
  name: string,
  elementFocus?: string
): Promise<IShelf> => {
  const library = await getLibraryById(libraryId);
  const user = await User.findById(userId);

  if (!user || !hasLibraryPermission(user, library, ['curator'])) {
    throw ForbiddenError('您没有创建书架的权限');
  }

  const shelfCount = await Shelf.countDocuments({ libraryId });
  
  if (shelfCount >= 20 + library.level * 5) {
    throw BadRequestError('已达到最大书架数量');
  }

  const shelf = new Shelf({
    libraryId,
    name,
    position: shelfCount,
    elementFocus: elementFocus || null,
    styleBonus: library.style === 'mystical' ? 1.15 : 1.1,
  });

  await shelf.save();
  library.shelves.push(shelf._id);
  await library.save();
  await cacheDel(`library:${libraryId}`);

  return shelf;
};

export const updateLibrarySettings = async (
  libraryId: string,
  userId: string,
  updates: Partial<Pick<ILibrary, 'name' | 'description' | 'avatar' | 'banner' | 'isPublic' | 'joinPolicy'>>
): Promise<ILibrary> => {
  const library = await getLibraryById(libraryId);
  const user = await User.findById(userId);

  if (!user || library.curatorId.toString() !== userId) {
    throw ForbiddenError('只有馆长可以修改图书馆设置');
  }

  if (updates.name && updates.name !== library.name) {
    const existing = await Library.findOne({ name: updates.name });
    if (existing) {
      throw ConflictError('图书馆名称已存在');
    }
  }

  Object.assign(library, updates);
  await library.save();
  await cacheDel(`library:${libraryId}`);
  await cacheDel(`library:list`);

  return library;
};

export const joinLibrary = async (libraryId: string, userId: string): Promise<void> => {
  const library = await getLibraryById(libraryId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (user.libraryId) {
    throw BadRequestError('您已属于某个图书馆');
  }

  if (!library.isPublic) {
    throw ForbiddenError('该图书馆不公开');
  }

  if (library.members.length >= library.maxMembers) {
    throw BadRequestError('图书馆成员已满');
  }

  const existingMember = library.members.find(
    m => m.userId.toString() === userId
  );

  if (existingMember) {
    throw BadRequestError('您已是该图书馆成员');
  }

  if (library.joinPolicy === 'approval_required') {
    throw BadRequestError('该图书馆需要审批，请发送加入申请');
  }

  if (library.joinPolicy === 'invite_only') {
    throw ForbiddenError('该图书馆仅接受邀请加入');
  }

  library.members.push({
    userId: user._id,
    role: 'member',
    joinedAt: new Date(),
    contributedBooks: 0,
    contributedKnowledge: 0,
  });

  await library.save();

  user.libraryId = library._id;
  user.roleInLibrary = 'member';
  await user.save();

  await cacheDel(`library:${libraryId}`);
  await cacheDel(`user:${userId}:profile`);
};

export const leaveLibrary = async (libraryId: string, userId: string): Promise<void> => {
  const library = await getLibraryById(libraryId);
  const user = await User.findById(userId);

  if (!user) {
    throw NotFoundError('用户不存在');
  }

  if (library.curatorId.toString() === userId) {
    throw BadRequestError('馆长不能离开图书馆，请先转让馆长职位或解散图书馆');
  }

  const memberIndex = library.members.findIndex(
    m => m.userId.toString() === userId
  );

  if (memberIndex === -1) {
    throw BadRequestError('您不是该图书馆成员');
  }

  library.members.splice(memberIndex, 1);
  await library.save();

  user.libraryId = null;
  user.roleInLibrary = null;
  await user.save();

  await cacheDel(`library:${libraryId}`);
  await cacheDel(`user:${userId}:profile`);
};

export const listLibraries = async (
  page: number = 1,
  limit: number = 20,
  filters?: {
    style?: string;
    search?: string;
    sortBy?: 'rating' | 'knowledge' | 'books' | 'members';
  }
): Promise<{ libraries: ILibrary[]; total: number; pages: number }> => {
  const cacheKey = `library:list:${page}:${limit}:${JSON.stringify(filters || {})}`;
  const cached = await cacheGet<{ libraries: ILibrary[]; total: number; pages: number }>(cacheKey);

  if (cached) {
    return cached;
  }

  const query: Record<string, unknown> = { isPublic: true };

  if (filters?.style) {
    query.style = filters.style;
  }

  if (filters?.search) {
    query.$text = { $search: filters.search };
  }

  let sortQuery: Record<string, 1 | -1> = { rating: -1, totalKnowledge: -1 };
  
  if (filters?.sortBy) {
    switch (filters.sortBy) {
      case 'knowledge':
        sortQuery = { totalKnowledge: -1 };
        break;
      case 'books':
        sortQuery = { totalBooks: -1 };
        break;
      case 'members':
        sortQuery = { 'members.0': -1 };
        break;
    }
  }

  const [libraries, total] = await Promise.all([
    Library.find(query)
      .sort(sortQuery)
      .skip((page - 1) * limit)
      .limit(limit)
      .select('name description style avatar level rating totalBooks totalKnowledge members curatorId'),
    Library.countDocuments(query),
  ]);

  const result = {
    libraries,
    total,
    pages: Math.ceil(total / limit),
  };

  await cacheSet(cacheKey, result, 60);

  return result;
};

export default {
  createLibrary,
  getLibraryById,
  getLibraryStats,
  getLibraryBooks,
  submitBookForApproval,
  reviewBook,
  requestBorrow,
  reviewBorrow,
  returnBook,
  optimizeLibraryShelves,
  createShelf,
  updateLibrarySettings,
  joinLibrary,
  leaveLibrary,
  listLibraries,
};
