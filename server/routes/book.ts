import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import bookService from '../services/bookService';
import { ElementType, RarityType } from '../config';

const router = Router();

router.post('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const book = await bookService.createBook(req.user._id.toString(), req.body);
    res.status(201).json({
      success: true,
      data: book,
      message: '书籍创建成功',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:bookId', async (req, res, next) => {
  try {
    const book = await bookService.getBookById(req.params.bookId);
    if (!book) {
      res.status(404).json({ message: '书籍不存在' });
      return;
    }
    res.json({
      success: true,
      data: book,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/user/:userId', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const element = req.query.element as ElementType | undefined;
    const rarity = req.query.rarity as RarityType | undefined;
    const isFragment = req.query.isFragment ? req.query.isFragment === 'true' : undefined;
    const isOnShelf = req.query.isOnShelf ? req.query.isOnShelf === 'true' : undefined;

    const result = await bookService.getUserBooks(
      req.params.userId,
      { element, rarity, isFragment, isOnShelf },
      page,
      limit
    );
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/library/:libraryId', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const element = req.query.element as ElementType | undefined;
    const rarity = req.query.rarity as RarityType | undefined;
    const isFragment = req.query.isFragment ? req.query.isFragment === 'true' : undefined;
    const isAvailableForBorrow = req.query.isAvailableForBorrow ? req.query.isAvailableForBorrow === 'true' : undefined;

    const result = await bookService.getLibraryBooks(
      req.params.libraryId,
      { element, rarity, isFragment, isAvailableForBorrow },
      page,
      limit
    );
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const query = req.query.q as string;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const element = req.query.element as ElementType | undefined;
    const rarity = req.query.rarity as RarityType | undefined;
    const isFragment = req.query.isFragment ? req.query.isFragment === 'true' : undefined;

    if (!query) {
      res.status(400).json({ message: '请提供搜索关键词' });
      return;
    }

    const result = await bookService.searchBooks(
      query,
      { element, rarity, isFragment },
      page,
      limit
    );
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.put('/:bookId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const book = await bookService.updateBook(
      req.params.bookId,
      req.body,
      req.user._id.toString()
    );
    if (!book) {
      res.status(404).json({ message: '书籍不存在或无权限' });
      return;
    }
    res.json({
      success: true,
      data: book,
      message: '书籍更新成功',
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:bookId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await bookService.deleteBook(
      req.params.bookId,
      req.user._id.toString()
    );
    if (!result) {
      res.status(404).json({ message: '书籍不存在或无权限' });
      return;
    }
    res.json({
      success: true,
      message: '书籍删除成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/synthesize/:parentBookId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const book = await bookService.synthesizeFragment(
      req.user._id.toString(),
      req.params.parentBookId
    );
    if (!book) {
      res.status(400).json({ message: '残页不足或书籍不存在' });
      return;
    }
    res.json({
      success: true,
      data: book,
      message: '书籍合成成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:bookId/read', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await bookService.markBookAsRead(
      req.params.bookId,
      req.user._id.toString()
    );
    if (!result) {
      res.status(404).json({ message: '书籍不存在或无权限' });
      return;
    }
    res.json({
      success: true,
      data: result,
      message: '阅读完成',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/stats/:userId', async (req, res, next) => {
  try {
    const stats = await bookService.getBookStats(req.params.userId);
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
