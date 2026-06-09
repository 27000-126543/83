import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth';
import libraryService from '../services/libraryService';
import { LibraryStyle, RoleType } from '../config';

const router = Router();

router.post('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { name, description, style } = req.body;
    if (!['classical', 'mystical'].includes(style)) {
      res.status(400).json({ message: '风格只能是 classical 或 mystical' });
      return;
    }
    const library = await libraryService.createLibrary(
      req.user._id.toString(),
      name,
      description,
      style as LibraryStyle
    );
    res.status(201).json({
      success: true,
      data: library,
      message: '图书馆创建成功',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:libraryId', async (req, res, next) => {
  try {
    const library = await libraryService.getLibraryById(req.params.libraryId);
    if (!library) {
      res.status(404).json({ message: '图书馆不存在' });
      return;
    }
    res.json({
      success: true,
      data: library,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/user/:userId', async (req, res, next) => {
  try {
    const library = await libraryService.getUserLibrary(req.params.userId);
    res.json({
      success: true,
      data: library,
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const style = req.query.style as string | undefined;
    const result = await libraryService.listLibraries(page, limit, style as LibraryStyle);
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.put('/:libraryId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const library = await libraryService.updateLibrary(
      req.params.libraryId,
      req.user._id.toString(),
      req.body
    );
    if (!library) {
      res.status(404).json({ message: '图书馆不存在或无权限' });
      return;
    }
    res.json({
      success: true,
      data: library,
      message: '图书馆更新成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/members', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { userId, role } = req.body;
    if (!['curator', 'librarian', 'member'].includes(role)) {
      res.status(400).json({ message: '无效的角色' });
      return;
    }
    const result = await libraryService.addMember(
      req.params.libraryId,
      req.user._id.toString(),
      userId,
      role as RoleType
    );
    res.json({
      success: true,
      data: result,
      message: '成员添加成功',
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:libraryId/members/:userId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await libraryService.removeMember(
      req.params.libraryId,
      req.user._id.toString(),
      req.params.userId
    );
    res.json({
      success: true,
      data: result,
      message: '成员移除成功',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:libraryId/members', async (req, res, next) => {
  try {
    const members = await libraryService.getMembers(req.params.libraryId);
    res.json({
      success: true,
      data: members,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/shelves', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const shelf = await libraryService.addShelf(
      req.params.libraryId,
      req.user._id.toString(),
      req.body
    );
    res.status(201).json({
      success: true,
      data: shelf,
      message: '书架添加成功',
    });
  } catch (error) {
    next(error);
  }
});

router.put('/:libraryId/shelves/:shelfId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const shelf = await libraryService.updateShelf(
      req.params.libraryId,
      req.params.shelfId,
      req.user._id.toString(),
      req.body
    );
    res.json({
      success: true,
      data: shelf,
      message: '书架更新成功',
    });
  } catch (error) {
    next(error);
  }
});

router.delete('/:libraryId/shelves/:shelfId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await libraryService.deleteShelf(
      req.params.libraryId,
      req.params.shelfId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '书架删除成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/books/submit', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { bookId } = req.body;
    const result = await libraryService.submitBookForApproval(
      req.params.libraryId,
      req.user._id.toString(),
      bookId
    );
    res.json({
      success: true,
      data: result,
      message: '书籍提交审批成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/books/:bookId/approve', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { shelfId, position } = req.body;
    const result = await libraryService.approveBook(
      req.params.libraryId,
      req.params.bookId,
      req.user._id.toString(),
      shelfId,
      position
    );
    res.json({
      success: true,
      data: result,
      message: '书籍上架成功',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/books/:bookId/reject', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { reason } = req.body;
    const result = await libraryService.rejectBook(
      req.params.libraryId,
      req.params.bookId,
      req.user._id.toString(),
      reason
    );
    res.json({
      success: true,
      data: result,
      message: '书籍已拒绝',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:libraryId/pending-books', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await libraryService.getPendingBooks(
      req.params.libraryId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/borrow/request', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { bookId, durationDays } = req.body;
    const result = await libraryService.requestBorrow(
      req.params.libraryId,
      req.user._id.toString(),
      bookId,
      durationDays
    );
    res.json({
      success: true,
      data: result,
      message: '借阅请求已提交',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/borrow/:recordId/approve', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await libraryService.approveBorrow(
      req.params.libraryId,
      req.params.recordId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '借阅已批准',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/borrow/:recordId/return', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await libraryService.returnBook(
      req.params.recordId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '书籍已归还',
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/optimize', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const result = await libraryService.optimizeShelfArrangement(
      req.params.libraryId,
      req.user._id.toString()
    );
    res.json({
      success: true,
      data: result,
      message: '书架优化建议已生成',
    });
  } catch (error) {
    next(error);
  }
});

router.get('/:libraryId/knowledge', async (req, res, next) => {
  try {
    const knowledge = await libraryService.calculateLibraryKnowledge(req.params.libraryId);
    res.json({
      success: true,
      data: knowledge,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/:libraryId/books/:bookId/read', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    if (!req.user) {
      res.status(401).json({ message: '未认证' });
      return;
    }
    const { timeSpent } = req.body;
    const result = await libraryService.readBook(
      req.params.libraryId,
      req.params.bookId,
      req.user._id.toString(),
      timeSpent
    );
    res.json({
      success: true,
      data: result,
      message: '阅读完成',
    });
  } catch (error) {
    next(error);
  }
});

export default router;
